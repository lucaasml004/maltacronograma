import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
test(
  "Firebase authenticated roles, persistence, conflicts and account disabling",
  {skip: process.env.FIREBASE_INTEGRATION_TESTS !== "1"},
  async () => {
    const {google, project} = await import("../scripts/firebase-admin.mjs");
    const root = "http://127.0.0.1:3000",
      db = "projects/" + project + "/databases/(default)/documents",
      date = "2099-12-30";
    const users = [],
      documents = new Set();
    const name = "qa" + Date.now();
    const commit = (writes) =>
      google("https://firestore.googleapis.com/v1/" + db + ":commit", "POST", {writes});
    const write = (path, data) => ({
      update: {name: db + "/" + path, fields: {json: {stringValue: JSON.stringify(data)}}},
    });
    async function create(role) {
      const email = name + "-" + role + "@example.com",
        password = crypto.randomBytes(24).toString("base64url");
      const u = await google(
        "https://identitytoolkit.googleapis.com/v1/projects/" + project + "/accounts",
        "POST",
        {email, password},
      );
      users.push(u.localId);
      const path = "users/" + u.localId;
      documents.add(path);
      await commit([
        write(path, {
          uid: u.localId,
          email,
          events: role === "events",
          raids: role === "raids",
          disabled: false,
        }),
      ]);
      const login = await fetch(root + "/api/malta/login", {
        method: "POST",
        headers: {Origin: root, "Content-Type": "application/json"},
        body: JSON.stringify({email, password}),
      });
      assert.equal(login.status, 200, "Firebase login should succeed");
      const cookies = login.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
      assert.match(login.headers.getSetCookie().join(" "), /HttpOnly/);
      return {uid: u.localId, cookies};
    }
    async function request(path, user, body) {
      const r = await fetch(root + "/api/malta/" + path, {
        method: body ? "POST" : "GET",
        headers: {Origin: root, Cookie: user.cookies, ...(body ? {"Content-Type": "application/json"} : {})},
        body: body ? JSON.stringify(body) : undefined,
      });
      return {status: r.status, data: await r.json()};
    }
    try {
      const e = await create("events"),
        r = await create("raids");
      assert.equal((await request("users", e)).status, 403);
      assert.equal((await request("catalog", r)).status, 403);
      const raid = {
        id: "raid",
        date,
        kind: "raid",
        time: "17:30",
        lane: 0,
        name: "",
        faction1: "QA A",
        faction2: "QA B",
        location: "QA Local",
        radio: "1",
        image: "",
      };
      assert.equal((await request("agenda", e, {date, changes: [{entry: raid, version: null}]})).status, 403);
      const event = {
        id: "event",
        date,
        kind: "event",
        time: "10:00",
        lane: 0,
        name: "QA " + name,
        faction1: "",
        faction2: "",
        location: "",
        radio: "",
        image: "",
      };
      assert.equal(
        (await request("agenda", r, {date, changes: [{entry: event, version: null}]})).status,
        403,
      );
      documents.add("days/" + date + "/entries/event_1000_0");
      const id = crypto
        .createHash("sha256")
        .update("event:" + event.name.toLocaleLowerCase("pt-PT"))
        .digest("hex");
      documents.add("catalog/" + id);
      const saved = await request("agenda", e, {date, changes: [{entry: event, version: null}]});
      assert.equal(saved.status, 200);
      const catalog = await request("catalog", e);
      assert.ok(catalog.data.items.some((x) => x.name === event.name));
      const publicAgenda = await (await fetch(root + "/api/malta/agenda?date=" + date)).json();
      assert.ok(publicAgenda.entries.some((x) => x.name === event.name));
      assert.equal(
        (await request("agenda", e, {date, changes: [{entry: {...event, name: "Stale"}, version: null}]}))
          .status,
        409,
      );
      await commit([
        write("users/" + e.uid, {
          uid: e.uid,
          email: "disabled@example.com",
          events: true,
          raids: false,
          disabled: true,
        }),
      ]);
      assert.equal((await request("agenda", e, {date, changes: []})).status, 403);
    } finally {
      for (const path of documents) {
        try {
          await google("https://firestore.googleapis.com/v1/" + db + "/" + path, "DELETE");
        } catch {}
      }
      for (const uid of users) {
        try {
          await google(
            "https://identitytoolkit.googleapis.com/v1/projects/" + project + "/accounts:delete",
            "POST",
            {localId: uid},
          );
        } catch {}
      }
    }
  },
);
