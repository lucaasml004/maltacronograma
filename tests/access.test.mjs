import test from "node:test";
import assert from "node:assert/strict";
const root = process.env.MALTA_ROOT || "http://127.0.0.1:3000";
// Precisam do servidor local ligado (npm run dev); correr com MALTA_HTTP_TESTS=1.
const http = {skip: process.env.MALTA_HTTP_TESTS !== "1"};
async function request(path, body, origin = root) {
  return fetch(root + "/api/malta/" + path, {
    method: body ? "POST" : "GET",
    headers: body ? {"Content-Type": "application/json", Origin: origin} : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}
test("public agenda reads Firestore", http, async () => {
  const r = await request("agenda?date=2099-12-30");
  assert.equal(r.status, 200);
  assert.ok(Array.isArray((await r.json()).entries));
});
test("public visitor cannot list accounts or catalog", http, async () => {
  for (const path of ["users", "catalog"]) {
    const r = await request(path);
    assert.equal(r.status, 401);
  }
});
test("public visitor cannot save agenda", http, async () => {
  const r = await request("agenda", {date: "2099-12-30", changes: []});
  assert.equal(r.status, 401);
});
test("cross-origin writes are blocked", http, async () => {
  const r = await request("agenda", {date: "2099-12-30", changes: []}, "https://outside.example");
  assert.equal(r.status, 403);
});
test("anonymous session has no privileges", http, async () => {
  const r = await request("me");
  assert.equal(r.status, 200);
  assert.equal((await r.json()).user, null);
});
test("invalid calendar date returns validation error", http, async () => {
  const r = await request("agenda?date=2099-99-45");
  assert.equal(r.status, 400);
});
