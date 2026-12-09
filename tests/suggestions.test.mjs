import test from "node:test";
import assert from "node:assert/strict";
import {suggestSchedule, dailyTimes, largeTimes, partyTimes} from "../lib/schedule.ts";
const date = "2099-12-30";
const item = (kind, n) => ({id: kind + n, kind, name: kind + " " + n, enabled: true});
const catalog = [
  ...Array.from({length: 11}, (_, i) => item("event", i)),
  ...Array.from({length: 4}, (_, i) => item("large", i)),
  ...Array.from({length: 10}, (_, i) => item("party", i)),
];
const entry = (kind, time, name) => ({
  id: kind + time,
  date,
  kind,
  time,
  name,
  faction1: "A",
  faction2: "B",
  location: "Local",
  radio: "1",
  lane: 0,
  image: "",
});
test("fills all event and party slots from separate catalogs", () => {
  const r = suggestSchedule([], catalog, date, false, () => 0.5);
  assert.equal(r.added, 25);
  assert.equal(r.unfilled, 0);
  assert.equal(r.entries.filter((e) => e.kind === "party").length, 10);
  for (const e of r.entries) {
    assert.ok((e.kind === "party" ? partyTimes : [...dailyTimes, ...largeTimes]).includes(e.time));
    assert.ok(
      e.name.startsWith(e.kind === "party" ? "party" : largeTimes.includes(e.time) ? "large" : "event"),
    );
  }
});
test("does not repeat names within each schedule category", () => {
  const r = suggestSchedule([], catalog, date, false, () => 0.2);
  for (const kind of ["event", "party"]) {
    const names = r.entries.filter((e) => e.kind === kind).map((e) => e.name);
    assert.equal(new Set(names).size, names.length);
  }
});
test("preserves raids and existing slots when filling gaps", () => {
  const initial = [entry("raid", "17:30", ""), entry("event", "10:00", "Existing")];
  const r = suggestSchedule(initial, catalog, date, false);
  assert.deepEqual(
    r.entries.find((e) => e.kind === "raid"),
    initial[0],
  );
  assert.deepEqual(
    r.entries.find((e) => e.time === "10:00"),
    initial[1],
  );
  assert.equal(initial.length, 2);
});
test("replacement never changes raids or another date", () => {
  const raid = entry("raid", "17:30", "");
  const other = {...entry("event", "10:00", "Other day"), date: "2099-12-29"};
  const r = suggestSchedule([raid, other, entry("event", "10:00", "Old")], catalog, date, true);
  assert.deepEqual(
    r.entries.find((e) => e.kind === "raid"),
    raid,
  );
  assert.deepEqual(
    r.entries.find((e) => e.date === other.date),
    other,
  );
  assert.ok(!r.entries.some((e) => e.name === "Old"));
});
test("empty catalog leaves schedule empty", () => {
  const r = suggestSchedule([], [], date);
  assert.equal(r.added, 0);
  assert.equal(r.unfilled, 25);
});
test("insufficient, disabled and duplicate names leave slots blank", () => {
  const r = suggestSchedule(
    [],
    [item("event", 1), {...item("event", 1), id: "duplicate"}, {...item("event", 2), enabled: false}],
    date,
  );
  assert.equal(r.added, 1);
  assert.equal(r.unfilled, 24);
});
test("random source changes placement", () => {
  const a = suggestSchedule([], catalog, date, false, () => 0);
  const b = suggestSchedule([], catalog, date, false, () => 0.999);
  assert.notDeepEqual(
    a.entries.map((e) => e.name),
    b.entries.map((e) => e.name),
  );
});
