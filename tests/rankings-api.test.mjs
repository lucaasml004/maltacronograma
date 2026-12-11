// Exercita os handlers reais sem contactar Firebase nem alterar dados reais.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {ApiError} from "../lib/server/errors.ts";
import * as permissions from "../lib/permissions.ts";
import * as rankings from "../lib/rankings.ts";
import * as validation from "../lib/server/validate.ts";
import * as rankingValidation from "../lib/server/ranking-validation.ts";
import * as schedule from "../lib/schedule.ts";
import * as staffValidation from "../lib/server/staff-validation.ts";

const source = readFileSync(new URL("../app/api/malta/[...path]/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;
function server(user) {
  const docs = new Map();
  let version = 0;
  let creates = 0;
  const backend = {
    ApiError,
    sameOrigin(req) {
      if (req.headers.get("origin") !== new URL(req.url).origin) throw new ApiError(403, "Origem inválida");
    },
    async session() {
      if (!user) throw new ApiError(401, "Sem sessão");
      return {user};
    },
    response(req, data, status = 200) {
      return Response.json(data, {status});
    },
    docRoot: () => "projects/test/databases/(default)/documents",
    async listDocs(collection) {
      return [...docs].filter(([key]) => key.startsWith(collection + "/")).map(([, doc]) => doc);
    },
    async readDoc(path) {
      return docs.get(path) || null;
    },
    writeDoc(path, value, prior) {
      return {path, value, prior};
    },
    async commit(writes) {
      for (const w of writes) {
        const path = w.path || w.delete.split("/documents/")[1];
        const old = docs.get(path);
        const prior = w.delete ? w.currentDocument.updateTime : w.prior;
        if ((prior === null && old) || (typeof prior === "string" && old?.version !== prior))
          throw new ApiError(409, "Conflito");
      }
      for (const w of writes) {
        if (w.delete) docs.delete(w.delete.split("/documents/")[1]);
        else docs.set(w.path, {value: w.value, version: "v" + ++version});
      }
    },
    async createAuth() {
      creates++;
      return {localId: "new-user"};
    },
    async adminAuth() {},
  };
  const modules = {
    "staff-validation": staffValidation,
    firebase: backend,
    permissions,
    rankings,
    "ranking-validation": rankingValidation,
    validate: validation,
    schedule,
  };
  const exports = {};
  new Function("require", "exports", compiled)((id) => modules[id.split("/").at(-1)], exports);
  return {
    docs,
    creates: () => creates,
    async request(body, method = "POST", path = "rankings") {
      const request = new Request("https://malta.test/api/malta/" + path, {
        method,
        headers: {origin: "https://malta.test", "Content-Type": "application/json"},
        ...(method === "GET" ? {} : {body: JSON.stringify(body)}),
      });
      const res = await exports[method](request);
      return {status: res.status, data: await res.json()};
    },
  };
}
const orgs = {uid: "orgs-user", events: false, raids: false, orgs: true};
const assault = {uid: "raid-user", events: false, raids: true};
const row = {
  faction: "Malta",
  points: 13,
  wins: 4,
  draws: 1,
  losses: 2,
  logo: "",
  note: "Resultado oficial",
  version: null,
};

test("API: só a equipa competente escreve cada ranking, incluindo tentativas de elevação pelo corpo", async () => {
  for (const user of [
    orgs,
    assault,
    {...orgs, owner: true},
    {uid: "events-user", events: true, raids: false},
    null,
  ]) {
    for (const category of rankings.rankingCategories) {
      const app = server(user);
      const result = await app.request({...row, category: category.id, owner: true, orgs: true, raids: true});
      assert.equal(result.status, !user ? 401 : permissions.hasAccess(user, category.scope) ? 200 : 403);
      assert.equal(app.docs.size, result.status === 200 ? 1 : 0);
    }
  }
});

test("API: criação duplicada, versões desatualizadas e remoções concorrentes não apagam resultados", async () => {
  const app = server(orgs);
  assert.equal((await app.request({...row, category: "wars"})).status, 200);
  const [path, original] = [...app.docs][0];
  assert.equal((await app.request({...row, faction: " MALTA ", category: "wars"})).status, 409);
  assert.equal(
    (await app.request({...row, category: "wars", points: 30, wins: 10, draws: 0, version: original.version}))
      .status,
    200,
  );
  assert.equal(
    (
      await app.request({
        ...row,
        category: "wars",
        points: 999,
        wins: 333,
        draws: 0,
        version: original.version,
      })
    ).status,
    409,
  );
  assert.equal(
    (await app.request({category: "wars", remove: true, id: original.value.id, version: original.version}))
      .status,
    409,
  );
  assert.equal(app.docs.get(path).value.points, 30);
  const current = app.docs.get(path);
  assert.equal(
    (await app.request({category: "wars", remove: true, id: current.value.id, version: current.version}))
      .status,
    200,
  );
  assert.equal(app.docs.size, 0);
});

test("API pública: lê classificação sem sessão e não expõe os identificadores dos editores", async () => {
  const app = server(null);
  app.docs.set("rankings/wars/factions/test", {
    value: {
      id: "test",
      faction: "Malta",
      points: 10,
      note: "Oficial",
      updatedBy: "private-user",
      email: "private@example.test",
    },
    version: "v1",
  });
  const result = await app.request(undefined, "GET", "rankings?category=wars");
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.rankings, [
    {
      id: "test",
      faction: "Malta",
      points: 10,
      wins: 0,
      draws: 0,
      losses: 0,
      logo: "",
      note: "Oficial",
      version: "v1",
    },
  ]);
  assert.equal((await app.request(undefined, "GET", "rankings?category=../users")).status, 400);
});

test("API: ORGs não gere contas nem altera cronogramas; principal pode criar conta exclusiva de ORGs", async () => {
  const app = server(orgs);
  const account = {
    email: "orgs@example.test",
    password: "test-only-password",
    events: false,
    raids: false,
    orgs: true,
  };
  assert.equal((await app.request(account, "POST", "users")).status, 403);
  assert.equal(app.creates(), 0);
  for (const entry of [
    {kind: "event", time: "17:00", name: "Evento"},
    {kind: "raid", time: "17:30", faction1: "A", faction2: "B", location: "Local", radio: "10"},
  ]) {
    const result = await app.request(
      {date: "2099-12-30", changes: [{entry: {...entry, date: "2099-12-30"}, version: null}]},
      "POST",
      "agenda",
    );
    assert.equal(result.status, 403);
  }
  const owner = server({...orgs, owner: true});
  assert.equal((await owner.request(account, "POST", "users")).status, 201);
  assert.equal(owner.docs.get("users/new-user").value.orgs, true);
  assert.equal(owner.docs.get("users/new-user").value.raids, false);
});

test("API: categorias e pontuações inválidas nunca escrevem documentos", async () => {
  const app = server({...orgs, owner: true});
  for (const body of [
    {...row, category: "invalid"},
    {...row, category: "wars", points: 1.5},
    {...row, category: "wars", note: ""},
    {...row, category: "wars", version: undefined},
  ]) {
    assert.equal((await app.request(body)).status, 400);
    assert.equal(app.docs.size, 0);
  }
});

const staffRow = {folder: "ch-alpha", month: "2026-12", name: "Staff Malta", metrics: {attendance: 90, recruitment: 2, calls: 30, callRating: 4.5}, score: 85, note: "Avaliação mensal", version: null};
test("Staff API: permissões, separação mensal, privacidade e conflitos", async () => {
  for (const user of [null, orgs, assault, {...orgs, owner: true, disabled: true}]) {
    const app = server(user);
    assert.equal((await app.request(staffRow, "POST", "staff")).status, user ? 403 : 401);
    assert.equal(app.docs.size, 0);
  }
  const app = server({...orgs, owner: true});
  assert.equal((await app.request(staffRow, "POST", "staff")).status, 200);
  assert.equal((await app.request({...staffRow, name: " STAFF MALTA "}, "POST", "staff")).status, 409);
  const result = await app.request(undefined, "GET", "staff?folder=ch-alpha&month=2026-12");
  assert.equal(result.status, 200);
  const row = result.data.staff[0];
  assert.equal(row.name, staffRow.name);
  assert.equal(row.metrics.callRating, 4.5);
  assert.equal(row.updatedBy, undefined);
  assert.equal(row.updatedAt, undefined);
  for (const path of ["staff?folder=ch-delta&month=2026-12", "staff?folder=ch-alpha&month=2026-11"]) assert.equal((await app.request(undefined, "GET", path)).data.staff.length, 0);
  assert.equal((await app.request({...staffRow, score: 90, version: row.version}, "POST", "staff")).status, 200);
  assert.equal((await app.request({...staffRow, score: 70, version: row.version}, "POST", "staff")).status, 409);
  assert.equal((await app.request({folder: "ch-alpha", month: "2026-12", id: row.id, remove: true, version: row.version}, "POST", "staff")).status, 409);
  const fresh = (await app.request(undefined, "GET", "staff?folder=ch-alpha&month=2026-12")).data.staff[0];
  assert.equal((await app.request({folder: "ch-alpha", month: "2026-12", id: row.id, remove: true, version: fresh.version}, "POST", "staff")).status, 200);
  assert.equal(app.docs.size, 0);
});
test("Staff API: rejeita critérios e valores inválidos; aceita avaliação pendente", async () => {
  const app = server({...orgs, owner: true});
  for (const patch of [{folder: "../users"}, {month: "2026-13"}, {score: 101}, {score: -1}, {name: " "}, {metrics: {calls: -1}}, {metrics: {calls: 1.5}}, {metrics: {attendance: 101}}, {metrics: {callRating: 6}}, {metrics: {tickets: 20}}]) assert.equal((await app.request({...staffRow, ...patch}, "POST", "staff")).status, 400);
  assert.equal((await app.request({...staffRow, score: null, metrics: {}}, "POST", "staff")).status, 200);
});
