// Lead ask-3w4ekk item 1: practice diagnoses follow VA 30 Dec 16:02 item 4.
const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../js/engine.js");
const T = require("../js/templates.js");

for (const t of T.TEMPLATES) {
  test(t.id + ": sample diagnoses have no obstetric prefix or acronyms and match the sample abdomen history", () => {
    const v = E.sampleValues(t);
    for (const id of ["preop", "postop"]) {
      assert.equal(typeof v[id], "string", id);
      assert.ok(v[id].length > 0, id);
      assert.doesNotMatch(v[id], /\bG\s*\d|\bP\s*\d|Para|LSCS|@/, t.id + " " + id);
    }
    const dx = t.id === "cotds-lscs-pe" ? "Pre-Eclampsia // Previous Caesarean Section x1" : "Previous Caesarean Section x1 // Fetal Growth Restriction";
    assert.equal(v.preop, dx);
    assert.equal(v.postop, dx + ", delivered by repeat caesarean section");
    assert.equal(v.abdomen, "Previous Laparotomy (any indication)");
    assert.equal(v.prevCS, "1");
    assert.equal(E.prevCSCount(v), 1);
    assert.equal(E.abdomenConflict(v), "");
    v.opDate = "2026-12-30";
    assert.deepEqual(E.validate(t, v, new Date(2026, 11, 30)).errors, []);
    assert.equal(E.looksDummy(v), true);
    const out = E.renderLines(t, v);
    assert.ok(out.includes("PRE-OP DIAGNOSIS : " + v.preop));
    assert.ok(out.includes("POST-OP DIAGNOSIS : " + v.postop));
  });
}
