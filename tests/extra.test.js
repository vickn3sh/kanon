// Abdomen history, BTL/HPE lock, and template order allowing the recorded abdomen-history line.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../js/engine.js");
const T = require("../js/templates.js");
const TODAY = new Date(2026, 11, 30);
const HPE = "To trace HPE of right and left fallopian tube report";
const HPE_ADDED = "To trace histopathology report of right and left fallopian tube";

function filled(t) {
  const v = E.sampleValues(t);
  v.opDate = "2026-12-30";
  if ("woundDate" in v) v.woundDate = "2026-12-31";
  if ("enoxDate" in v) v.enoxDate = "2026-12-30";
  v.name = "REAL NAME PLACEHOLDER"; v.ic = "900101-07-1234";
  return v;
}

test("abdomen history dropdown has exactly the two options VA gave", () => {
  assert.deepEqual(T.LISTS.abdomen, ["Virgin Abdomen", "Previous Laparotomy (any indication)"]);
  for (const t of T.TEMPLATES) {
    const f = E.allFields(t).find(x => x.id === "abdomen");
    assert.equal(f.type, "select");
    assert.equal(f.required, true);
    assert.deepEqual(f.options, ["Virgin Abdomen", "Previous Laparotomy (any indication)"]);
  }
});

for (const t of T.TEMPLATES) {
  test(t.id + ": abdomen history required; previous caesarean count is a whole number >= 0 when Previous Laparotomy", () => {
    let v = filled(t); v.abdomen = "";
    let r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "abdomen" && /missing/.test(e.msg)));

    v = filled(t); v.abdomen = "Previous abdominal surgery";
    r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "abdomen" && /controlled list/.test(e.msg)));

    v = filled(t); v.abdomen = "Virgin Abdomen"; v.prevCS = "";
    v.preop = "Elective LSCS (DEMO)"; v.postop = "Post LSCS (DEMO)";
    assert.equal(E.validate(t, v, TODAY).ok, true);
    assert.match(E.noteText(t, v, false), /abdomen history\s*: Virgin Abdomen/i);
    assert.equal(E.isVisible(E.allFields(t).find(f => f.id === "prevCS"), v), false);
    assert.equal(E.prevCSCount(v), 0);

    for (const bad of ["", "1.5", "-1", "two"]) {
      v = filled(t); v.abdomen = "Previous Laparotomy (any indication)"; v.prevCS = bad;
      r = E.validate(t, v, TODAY);
      assert.equal(r.ok, false, "prevCS=" + bad);
      assert.ok(r.errors.some(e => e.field === "prevCS"), "prevCS=" + bad);
    }
    v = filled(t); v.abdomen = "Previous Laparotomy (any indication)"; v.prevCS = "0";
    v.preop = "Elective LSCS (DEMO)"; v.postop = "Post LSCS (DEMO)";
    assert.equal(E.validate(t, v, TODAY).ok, true, "0 allowed with Previous Laparotomy");
    v = filled(t); v.abdomen = "Previous Laparotomy (any indication)"; v.prevCS = "2";
    assert.equal(E.validate(t, v, TODAY).ok, true);
    assert.match(E.noteText(t, v, false), /abdomen history\s*: Previous Laparotomy \(any indication\), number of previous caesarean sections: 2/i);
  });

  test(t.id + ": BTL tracing and call-back lines present exactly when Bilateral Tubal Ligation is done (VA 30 Dec 16:05)", () => {
    const TRACE = "To trace histopathological examination report of right and left fallopian tube";
    const CALL = "To call patient if result abnormal";
    const v = filled(t);
    if (t.btlAlways) {
      v.btl = "";
      const lines = E.renderLines(t, v);
      assert.equal(lines.filter(l => l.includes(TRACE)).length, 1, "BTL template cannot drop the tracing line");
    } else {
      v.btl = "";
      const off = E.renderLines(t, v);
      assert.ok(!off.some(l => l.includes(TRACE) || l === CALL));
      v.btl = "yes";
    }
    const lines = E.renderLines(t, v);
    const i = lines.findIndex(l => l.includes(TRACE));
    assert.ok(i > lines.findIndex(l => l === "Plan:"));
    assert.equal(lines[i + 1], CALL);
    assert.equal(lines.filter(l => l === CALL).length, 1);
    assert.ok(!lines.some(l => /\bHPE\b|salpingectomy/i.test(l)));
    assert.equal(E.allFields(t).some(f => f.id === "salp" || f.id === "salpSide"), false);
    assert.equal(E.allFields(t).find(f => f.id === "btl").label, "Bilateral Tubal Ligation done");
  });
}

test("abdomen history line is recorded directly after the post-operative diagnosis", () => {
  for (const t of T.TEMPLATES) {
    const lines = E.renderLines(t, filled(t));
    const i = lines.findIndex(l => /^post[- ]op(erative)? diagnosis/i.test(l));
    assert.match(lines[i + 1], /abdomen history\s*:/i, t.id);
  }
});
