import test from "node:test";
import assert from "node:assert/strict";
import {rebaseDraft} from "../lib/schedule.ts";
const e = (time, name, version, kind = "event") => ({
  id: kind + time,
  date: "2099-01-01",
  kind,
  time,
  name,
  faction1: "",
  faction2: "",
  location: "",
  radio: "",
  lane: 0,
  image: "",
  version,
});
test("reaplica alterações em horários que ninguém mudou", () => {
  const base = [e("10:00", "A", "v1")],
    mine = [e("10:00", "A2", "v1"), e("11:00", "Novo")],
    fresh = [e("10:00", "A", "v1"), e("12:00", "Deles", "v9")];
  const r = rebaseDraft(base, mine, fresh);
  assert.deepEqual(r.clashes, []);
  assert.deepEqual(r.entries.map((x) => x.time + "=" + x.name).sort(), [
    "10:00=A2",
    "11:00=Novo",
    "12:00=Deles",
  ]);
});
test("mantém a versão da outra pessoa quando ambos mudaram o mesmo horário", () => {
  const base = [e("10:00", "A", "v1")],
    mine = [e("10:00", "Meu", "v1")],
    fresh = [e("10:00", "Deles", "v2")];
  const r = rebaseDraft(base, mine, fresh);
  assert.equal(r.clashes.length, 1);
  assert.deepEqual(
    r.entries.map((x) => x.name),
    ["Deles"],
  );
});
test("remoção só se aplica se o registo não mudou entretanto", () => {
  const base = [e("10:00", "A", "v1"), e("11:00", "B", "v1")],
    mine = [],
    fresh = [e("10:00", "A", "v1"), e("11:00", "B2", "v2")];
  const r = rebaseDraft(base, mine, fresh);
  assert.deepEqual(
    r.entries.map((x) => x.name),
    ["B2"],
  );
  assert.equal(r.clashes.length, 1);
});
test("horário novo dos dois lados conta como choque", () => {
  const r = rebaseDraft([], [e("10:00", "Meu")], [e("10:00", "Deles", "v1")]);
  assert.deepEqual(
    r.entries.map((x) => x.name),
    ["Deles"],
  );
  assert.equal(r.clashes.length, 1);
});
