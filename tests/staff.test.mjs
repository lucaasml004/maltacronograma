import test from "node:test";
import assert from "node:assert/strict";
import {staffFolders, staffCriteria, rankStaff} from "../lib/staff.ts";
test("Staff: todas as pastas e os princípios específicos", () => {
  assert.equal(staffFolders.length, 17);
  for (const folder of staffFolders) {
    const ids = staffCriteria(folder.id).map(c => c.id);
    assert.ok(ids.includes("attendance")); assert.ok(ids.includes("recruitment"));
    assert.equal(new Set(ids).size, ids.length);
  }
  assert.deepEqual(staffCriteria("ch-delta").map(c => c.id), ["attendance", "recruitment", "calls", "callRating"]);
  assert.ok(staffCriteria("ent").some(c => c.id === "events"));
  assert.ok(staffCriteria("tickets-alpha").some(c => c.id === "tickets"));
});
test("Staff: pontuação zero é válida; pendentes não entram no ranking; empates partilham lugar", () => {
  const entries = [{id:"a",name:"A",score:90}, {id:"b",name:"B",score:90}, {id:"c",name:"C",score:50}, {id:"d",name:"D",score:0}, {id:"e",name:"E",score:null}];
  assert.deepEqual(rankStaff(entries).map(r => [r.id,r.position]), [["a",1],["b",1],["c",3],["d",4]]);
  assert.equal(entries.length,5);
});
