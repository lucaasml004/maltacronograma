import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
// Sessão real: logout, renovação pelo refresh token, segundo principal bloqueado e desativação com sessão aberta.
test(
  "Firebase sessions: logout, refresh, owner setup locked, disabling an open session",
  {skip: process.env.FIREBASE_INTEGRATION_TESTS !== "1"},
  async () => {
    const {google, project} = await import("../scripts/firebase-admin.mjs");
    const root = "http://127.0.0.1:3000",
      db = "projects/" + project + "/databases/(default)/documents",
      idt = "https://identitytoolkit.googleapis.com/v1/projects/" + project;
    const users = [],
      docs = [];
    const name = "qa" + Date.now();
    const post = (path, body, cookie = "") =>
      fetch(root + "/api/malta/" + path, {
        method: "POST",
        headers: {Origin: root, "Content-Type": "application/json", ...(cookie ? {Cookie: cookie} : {})},
        body: JSON.stringify(body),
      });
    const me = (cookie) => fetch(root + "/api/malta/me", {headers: cookie ? {Cookie: cookie} : {}});
    const jar = (r) =>
      Object.fromEntries(
        r.headers
          .getSetCookie()
          .map((c) => c.split(";")[0].split("="))
          .map(([k, ...v]) => [k, v.join("=")]),
      );
    try {
      const email = name + "-session@example.com",
        password = crypto.randomBytes(24).toString("base64url");
      const u = await google(idt + "/accounts", "POST", {email, password});
      users.push(u.localId);
      const path = "users/" + u.localId;
      docs.push(path);
      await google("https://firestore.googleapis.com/v1/" + db + ":commit", "POST", {
        writes: [
          {
            update: {
              name: db + "/" + path,
              fields: {
                json: {
                  stringValue: JSON.stringify({
                    uid: u.localId,
                    email,
                    events: true,
                    raids: false,
                    disabled: false,
                  }),
                },
              },
            },
          },
        ],
      });

      const login = await post("login", {email, password});
      assert.equal(login.status, 200);
      const c = jar(login);
      assert.ok(c.malta_id && c.malta_refresh);
      assert.equal(
        (await (await me("malta_id=" + c.malta_id)).json()).user?.email,
        email,
        "id token session works",
      );

      // Repor palavra-passe e apagar contas é só para o principal.
      for (const action of ["users/password", "users/remove"]) {
        const r = await post(
          action,
          {uid: u.localId, password: "outra-palavra-passe"},
          "malta_id=" + c.malta_id,
        );
        assert.equal(r.status, 403, action + " is owner-only");
      }

      // Renovação: só com o refresh token o servidor devolve a conta e cookies novos.
      const refreshed = await me("malta_refresh=" + c.malta_refresh);
      const rc = jar(refreshed);
      assert.equal((await refreshed.json()).user?.email, email, "refresh token renews the session");
      assert.ok(rc.malta_id, "new id token cookie set");

      // Logout apaga os cookies.
      const out = await post("logout", {}, "malta_id=" + c.malta_id);
      const oc = jar(out);
      assert.equal(oc.malta_id, "");
      assert.equal(oc.malta_refresh, "");
      assert.match(out.headers.getSetCookie().join(" "), /Max-Age=0/);

      // Já existe principal: a configuração inicial está fechada mesmo no localhost.
      const setup = await post("setup", {email, password});
      assert.equal(setup.status, 403);
      assert.equal((await (await me("")).json()).setup, false);

      // Desativar a conta no Authentication invalida a sessão que já estava aberta.
      await google(idt + "/accounts:update", "POST", {localId: u.localId, disableUser: true});
      assert.equal(
        (await (await me("malta_id=" + c.malta_id)).json()).user,
        null,
        "disabled account loses its open session",
      );
      const relogin = await post("login", {email, password});
      assert.equal(relogin.status, 401, "disabled account cannot log in");
    } finally {
      for (const p of docs) {
        try {
          await google("https://firestore.googleapis.com/v1/" + db + "/" + p, "DELETE");
        } catch {}
      }
      for (const uid of users) {
        try {
          await google(idt + "/accounts:delete", "POST", {localId: uid});
        } catch {}
      }
    }
  },
);
