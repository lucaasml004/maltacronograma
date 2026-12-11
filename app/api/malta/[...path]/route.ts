import {
  ApiError,
  adminAuth,
  authRequest,
  commit,
  createAuth,
  docRoot,
  listDocs,
  localSetup,
  profileFor,
  readDoc,
  response,
  sameOrigin,
  session,
  setting,
  setupAvailable,
  writeDoc,
} from "../../../../lib/server/firebase";
import {largeTimes as big, type AgendaEntry} from "../../../../lib/schedule";
import {hasAccess} from "../../../../lib/permissions";
import {normalizedFaction} from "../../../../lib/rankings";
import {
  accountPermissions,
  rankingCategory,
  rankingValues,
  rankingVersion,
} from "../../../../lib/server/ranking-validation";
import {
  dateValue,
  emailValue,
  key,
  passwordValue,
  text,
  validateEntry,
} from "../../../../lib/server/validate";
import {staffContext, staffValues} from "../../../../lib/server/staff-validation";
export const dynamic = "force-dynamic";
async function catalogRecord(kind: string, name: string) {
  const normalized = name.trim().toLocaleLowerCase("pt-PT");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(kind + ":" + normalized));
  const id = Array.from(new Uint8Array(digest))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  return {id, kind, name, enabled: true};
}
const attempts = new Map<string, {count: number; until: number}>();
// shortcut: contador em memória por isolate e IP do cabeçalho da Cloudflare; fora da Cloudflare usar o binding Rate Limiting.
const attemptId = (req: Request, email: string) =>
  (req.headers.get("cf-connecting-ip") || "local") + ":" + email;
function rateLimit(req: Request, email: string) {
  const id = attemptId(req, email);
  const old = attempts.get(id);
  if (old && old.until > Date.now() && old.count >= 12)
    throw new ApiError(429, "Demasiadas tentativas. Aguarda alguns minutos.");
  if (attempts.size > 1000) for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
  attempts.set(id, {
    count: old && old.until > Date.now() ? old.count + 1 : 1,
    until: old && old.until > Date.now() ? old.until : Date.now() + 900000,
  });
}
type StoredEntry = AgendaEntry & {updatedBy?: string; updatedAt?: string};
type Body = Record<string, unknown>;
type Change = {entry?: unknown; version?: unknown; remove?: unknown};
const dayCache = new Map<string, {until: number; entries: AgendaEntry[]; version: string}>();
const rankingCache = new Map<string, {until: number; rows: unknown[]}>();
// Visitantes partilham a cache do isolate (poupa leituras ao Firestore); quem tem sessão lê sempre fresco.
const signedIn = (req: Request) =>
  /(?:^|;\s*)malta_(?:id|refresh)=[^;]/.test(req.headers.get("cookie") || "");
const PUBLIC_TTL = 30000;
function remember<T>(cache: Map<string, T & {until: number}>, k: string, value: T) {
  const now = Date.now();
  for (const [key, v] of cache) if (v.until < now) cache.delete(key);
  if (cache.size > 50) cache.clear();
  const item = {...value, until: now + PUBLIC_TTL};
  cache.set(k, item);
  return item;
}
const imageUrl = (e: AgendaEntry) =>
  "/api/malta/image?date=" + e.date + "&id=" + e.id + "&v=" + encodeURIComponent(e.version || "");
// Resposta pública: sem updatedBy/updatedAt (não expor quem editou).
function publicEntry(e: StoredEntry): AgendaEntry {
  const copy = {...e};
  delete copy.updatedBy;
  delete copy.updatedAt;
  return copy;
}
async function loadDay(date: string, fresh = false) {
  const hit = dayCache.get(date);
  if (!fresh && hit && hit.until > Date.now()) return hit;
  // As imagens vão por URL próprio (cache longa no browser); o JSON da agenda fica leve.
  const entries = (await listDocs<StoredEntry>("days/" + date + "/entries")).map((d) => {
    const e = publicEntry({...d.value, version: d.version});
    return e.image ? {...e, image: imageUrl(e)} : e;
  });
  const version =
    entries.length +
    ":" +
    (entries
      .map((e) => e.version || "")
      .sort()
      .pop() || "");
  return remember(dayCache, date, {entries, version});
}
const LIMIT = 5000000;
// Lê o corpo com limite real de bytes (Content-Length pode faltar, ex.: chunked).
async function readBody(req: Request, max: number): Promise<Body> {
  if (Number(req.headers.get("content-length") || 0) > max)
    throw new ApiError(413, "O pedido excede o limite permitido.");
  const reader = req.body?.getReader();
  if (!reader) return {};
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new ApiError(413, "O pedido excede o limite permitido.");
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let o = 0;
  for (const p of parts) {
    bytes.set(p, o);
    o += p.length;
  }
  try {
    const v = JSON.parse(new TextDecoder().decode(bytes));
    if (!v || typeof v !== "object") throw 0;
    return v;
  } catch {
    throw new ApiError(400, "Pedido inválido.");
  }
}
async function handle(req: Request) {
  try {
    const action = new URL(req.url).pathname.split("/api/malta/")[1];
    const method = req.method;
    if (method !== "GET") sameOrigin(req);
    if (method === "GET" && action === "staff") {
      const params = new URL(req.url).searchParams;
      const {folder, month} = staffContext(params.get("folder"), params.get("month"));
      const rows = await listDocs("staff/" + folder.id + "/months/" + month + "/members");
      return response(req, {staff: rows.map(({value, version}) => ({id: value.id, name: value.name, metrics: value.metrics, score: value.score ?? null, note: value.note, version}))});
    }
    if (method === "GET" && action === "rankings") {
      const category = rankingCategory(new URL(req.url).searchParams.get("category"));
      // O logótipo não é mostrado no site; só vai para quem tem sessão (editor), para não se perder ao guardar.
      const editor = signedIn(req);
      const hit = rankingCache.get(category.id);
      if (!editor && hit && hit.until > Date.now()) return response(req, {rankings: hit.rows});
      const rows = (await listDocs("rankings/" + category.id + "/factions")).map(({value, version}) => ({
        id: value.id,
        faction: value.faction,
        points: value.points,
        note: value.note,
        wins: value.wins ?? 0,
        draws: value.draws ?? 0,
        losses: value.losses ?? 0,
        logo: value.logo ?? "",
        version,
      }));
      const light = rows.map((r) => ({...r, logo: ""}));
      remember<{rows: unknown[]}>(rankingCache, category.id, {rows: light});
      return response(req, {rankings: editor ? rows : light});
    }
    if (method === "GET" && action === "image") {
      const params = new URL(req.url).searchParams;
      const id = params.get("id") || "";
      if (!/^event_(1700|1900|2100|2330)_0$/.test(id)) throw new ApiError(404, "Imagem não encontrada.");
      const doc = await readDoc<StoredEntry>("days/" + dateValue(params.get("date")) + "/entries/" + id);
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(doc?.value.image || "");
      if (!m) throw new ApiError(404, "Imagem não encontrada.");
      const bin = atob(m[2]);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      // O URL leva a versão do registo: imagem nova = URL novo, por isso pode ficar em cache para sempre.
      return new Response(bytes, {
        headers: {
          "Content-Type": m[1],
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (method === "GET" && action === "agenda") {
      const params = new URL(req.url).searchParams;
      const day = await loadDay(dateValue(params.get("date")), signedIn(req));
      return response(
        req,
        params.get("since") === day.version
          ? {version: day.version, unchanged: true}
          : {version: day.version, entries: day.entries},
      );
    }
    if (method === "GET" && action === "me") {
      try {
        const s = await session(req);
        return response(req, {user: s.user, setup: false}, 200, s.tokens);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401)
          return response(req, {
            user: null,
            setup: await setupAvailable(req),
            setupEmail: localSetup(req) ? setting("FIREBASE_OWNER_EMAIL") : "",
          });
        throw e;
      }
    }
    if (method === "POST" && action === "logout") return response(req, {ok: true}, 200, null);
    const open = method === "POST" && (action === "setup" || action === "login");
    const s0 = open ? null : await session(req);
    const body: Body = method === "GET" ? {} : await readBody(req, open ? 4096 : LIMIT);
    if (method === "POST" && action === "setup") {
      if (!(await setupAvailable(req)) || !localSetup(req))
        throw new ApiError(403, "A configuração inicial não está disponível.");
      const email = emailValue(body.email),
        password = passwordValue(body.password);
      rateLimit(req, email);
      if (email !== setting("FIREBASE_OWNER_EMAIL").trim().toLowerCase())
        throw new ApiError(403, "Usa o e-mail definido para o administrador principal.");
      let created: {localId: string};
      try {
        created = await createAuth(email, password);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        created = await authRequest("signInWithPassword", {email, password, returnSecureToken: true});
      }
      const uid = created.localId;
      const profile = {uid, email, events: true, raids: true, disabled: false};
      await commit([writeDoc("system/owner", {uid}, null), writeDoc("users/" + uid, profile)]);
      const login = await authRequest("signInWithPassword", {email, password, returnSecureToken: true});
      return response(req, {user: {...profile, owner: true}}, 200, {
        idToken: login.idToken,
        refreshToken: login.refreshToken,
      });
    }
    if (method === "POST" && action === "login") {
      const email = emailValue(body.email);
      if (typeof body.password !== "string" || !body.password || body.password.length > 128)
        throw new ApiError(400, "Introduz a palavra-passe.");
      rateLimit(req, email);
      const login = await authRequest("signInWithPassword", {
        email,
        password: body.password,
        returnSecureToken: true,
      });
      attempts.delete(attemptId(req, email));
      const user = await profileFor(login.localId);
      return response(req, {user}, 200, {idToken: login.idToken, refreshToken: login.refreshToken});
    }
    const s = s0!;
    if (action === "staff" && method === "POST") {
      if (!s.user.owner || s.user.disabled) throw new ApiError(403, "Só o administrador principal pode gerir o staff.");
      const {folder, month} = staffContext(body.folder, body.month);
      const version = rankingVersion(body.version);
      let id: string;
      let values: ReturnType<typeof staffValues> | undefined;
      if (body.remove === true) {
        if (typeof body.id !== "string" || !/^[a-f0-9]{64}$/.test(body.id) || !version) throw new ApiError(400, "Registo de staff inválido.");
        id = body.id;
      } else {
        values = staffValues(body, folder.id);
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalizedFaction(values.name)));
        id = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
      }
      const path = "staff/" + folder.id + "/months/" + month + "/members/" + id;
      if (body.remove === true) await commit([{delete: docRoot() + "/" + path, currentDocument: {updateTime: version}}]);
      else await commit([writeDoc(path, {id, ...values!, updatedBy: s.user.uid, updatedAt: new Date().toISOString()}, version)]);
      return response(req, {ok: true}, 200, s.tokens);
    }
    if (action === "rankings" && method === "POST") {
      const category = rankingCategory(body.category);
      if (!hasAccess(s.user, category.scope))
        throw new ApiError(403, "Só a equipa de " + category.team + " pode gerir este ranking.");
      const version = rankingVersion(body.version);
      let id: string;
      let values: ReturnType<typeof rankingValues> | undefined;
      if (body.remove === true) {
        if (typeof body.id !== "string" || !/^[a-f0-9]{64}$/.test(body.id) || !version)
          throw new ApiError(400, "Registo do ranking inválido.");
        id = body.id;
      } else {
        values = rankingValues(body, category);
        const digest = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(normalizedFaction(values.faction)),
        );
        id = Array.from(new Uint8Array(digest))
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
      }
      const path = "rankings/" + category.id + "/factions/" + id;
      if (body.remove === true) {
        await commit([{delete: docRoot() + "/" + path, currentDocument: {updateTime: version}}]);
      } else {
        await commit([
          writeDoc(
            path,
            {id, ...values!, updatedBy: s.user.uid, updatedAt: new Date().toISOString()},
            version,
          ),
        ]);
      }
      rankingCache.delete(category.id);
      return response(req, {ok: true}, 200, s.tokens);
    }
    if (action === "catalog") {
      if (!hasAccess(s.user, "events")) throw new ApiError(403, "Sem permissão para gerir nomes de eventos.");
      if (method === "GET") {
        const items = await listDocs("catalog");
        return response(req, {items: items.map((d) => d.value)}, 200, s.tokens);
      }
      if (method === "POST") {
        if (typeof body.kind !== "string" || !["event", "large", "party"].includes(body.kind))
          throw new ApiError(400, "Categoria inválida.");
        const item = await catalogRecord(body.kind, text(body.name));
        await commit([writeDoc("catalog/" + item.id, item)]);
        return response(req, {item}, 201, s.tokens);
      }
      if (method === "PATCH") {
        if (
          typeof body.id !== "string" ||
          !/^[a-f0-9]{64}$/.test(body.id) ||
          typeof body.enabled !== "boolean"
        )
          throw new ApiError(400, "Nome inválido.");
        const prior = await readDoc("catalog/" + body.id);
        if (!prior) throw new ApiError(404, "Nome não encontrado.");
        const item = {...prior.value, enabled: body.enabled};
        await commit([writeDoc("catalog/" + body.id, item, prior.version)]);
        return response(req, {item}, 200, s.tokens);
      }
    }
    if (action === "users") {
      if (!s.user.owner) throw new ApiError(403, "Só o administrador principal pode gerir acessos.");
      if (method === "GET") {
        const users = await listDocs("users");
        return response(
          req,
          {users: users.map((d) => ({...d.value, owner: d.value.uid === s.user.uid}))},
          200,
          s.tokens,
        );
      }
      if (method === "POST") {
        const email = emailValue(body.email),
          password = passwordValue(body.password);
        const permissions = accountPermissions(body, true);
        const created = await createAuth(email, password);
        const user = {uid: created.localId, email, ...permissions, disabled: false};
        try {
          await commit([writeDoc("users/" + user.uid, user, null)]);
        } catch (e) {
          await adminAuth("delete", {localId: user.uid}).catch(() => {});
          throw e;
        }
        return response(req, {user}, 201, s.tokens);
      }
      if (method === "PATCH") {
        if (
          typeof body.uid !== "string" ||
          !/^[A-Za-z0-9_-]{1,128}$/.test(body.uid) ||
          body.uid === s.user.uid
        )
          throw new ApiError(400, "A conta principal não pode ser alterada aqui.");
        const prior = await readDoc("users/" + body.uid);
        if (!prior) throw new ApiError(404, "Conta não encontrada.");
        const permissions = accountPermissions(body);
        if (typeof body.disabled !== "boolean") throw new ApiError(400, "Permissões inválidas.");
        const user = {...prior.value, ...permissions, disabled: body.disabled};
        await commit([writeDoc("users/" + body.uid, user, prior.version)]);
        await adminAuth("update", {localId: body.uid, disableUser: body.disabled});
        return response(req, {user}, 200, s.tokens);
      }
    }
    if ((action === "users/password" || action === "users/remove") && method === "POST") {
      if (!s.user.owner) throw new ApiError(403, "Só o administrador principal pode gerir acessos.");
      if (typeof body.uid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(body.uid) || body.uid === s.user.uid)
        throw new ApiError(400, "A conta principal não pode ser alterada aqui.");
      const prior = await readDoc("users/" + body.uid);
      if (!prior) throw new ApiError(404, "Conta não encontrada.");
      if (action === "users/password") {
        await adminAuth("update", {localId: body.uid, password: passwordValue(body.password)});
        return response(req, {ok: true}, 200, s.tokens);
      }
      // Primeiro o perfil (sem perfil não há acesso), depois a conta de login.
      await commit([
        {delete: docRoot() + "/users/" + body.uid, currentDocument: {updateTime: prior.version}},
      ]);
      await adminAuth("delete", {localId: body.uid}).catch(() => {});
      return response(req, {ok: true}, 200, s.tokens);
    }
    if (action === "agenda" && method === "POST") {
      const date = dateValue(body.date);
      if (!Array.isArray(body.changes) || body.changes.length > 60)
        throw new ApiError(400, "Pedido de alterações inválido.");
      const seen = new Set<string>();
      const catalogWrites = new Map<string, ReturnType<typeof writeDoc>>();
      const writes = [];
      // Só cria nomes novos: reescrever um existente reativava nomes desativados no catálogo.
      const known = new Set((await listDocs("catalog")).map((d) => d.value.id));
      for (const change of body.changes as Change[]) {
        if (!change || typeof change !== "object") throw new ApiError(400, "Pedido de alterações inválido.");
        let e = (change.entry && typeof change.entry === "object" ? change.entry : {}) as Body;
        // A agenda pública manda a imagem como URL; ao guardar sem a trocar, mantém-se a imagem gravada.
        if (!change.remove && typeof e.image === "string" && e.image.startsWith("/api/malta/image?")) {
          const stored =
            typeof e.kind === "string" && typeof e.time === "string"
              ? await readDoc<StoredEntry>(
                  "days/" + date + "/entries/" + key({kind: e.kind, time: e.time, lane: Number(e.lane) || 0}),
                )
              : null;
          e = {...e, image: stored?.value.image || ""};
        }
        const validated = change.remove
          ? validateEntry(
              {
                ...e,
                name: "remover",
                faction1: "remover",
                faction2: "remover",
                location: "remover",
                radio: "0",
                image: "",
              },
              date,
            )
          : validateEntry(e, date);
        if (!hasAccess(s.user, validated.kind === "raid" ? "raids" : "events"))
          throw new ApiError(403, "A tua conta não tem permissão para alterar esta secção.");
        const id = key(validated);
        if (seen.has(id)) throw new ApiError(400, "Há horários repetidos.");
        seen.add(id);
        if (
          change.version !== null &&
          (typeof change.version !== "string" || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(change.version))
        )
          throw new ApiError(400, "Versão do registo em falta.");
        const path = "days/" + date + "/entries/" + id;
        if (change.remove) {
          if (!change.version) throw new ApiError(400, "Não é possível remover um registo sem versão.");
          writes.push({
            delete: docRoot() + "/" + path,
            currentDocument: {updateTime: change.version as string},
          });
        } else {
          writes.push(
            writeDoc(
              path,
              {...validated, updatedBy: s.user.uid, updatedAt: new Date().toISOString()},
              change.version as string | null,
            ),
          );
          if (validated.kind !== "raid") {
            const item = await catalogRecord(
              validated.kind === "party" ? "party" : big.includes(validated.time) ? "large" : "event",
              validated.name,
            );
            if (!known.has(item.id)) catalogWrites.set(item.id, writeDoc("catalog/" + item.id, item));
          }
        }
      }
      await commit([...writes, ...catalogWrites.values()]);
      const day = await loadDay(date, true);
      return response(req, {version: day.version, entries: day.entries}, 200, s.tokens);
    }
    throw new ApiError(404, "Operação não encontrada.");
  } catch (e) {
    if (e instanceof ApiError) return response(req, {error: e.message}, e.status);
    console.error(e);
    return response(req, {error: "Não foi possível concluir o pedido. Tenta novamente."}, 500);
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
