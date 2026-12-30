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
  assert.deepEqual(T.LISTS.abdomen, ["Virgin abdomen", "Previous caesarean section"]);
  for (const t of T.TEMPLATES) {
    const f = E.allFields(t).find(x => x.id === "abdomen");
    assert.equal(f.type, "select");
    assert.equal(f.required, true);
    assert.deepEqual(f.options, ["Virgin abdomen", "Previous caesarean section"]);
  }
});

for (const t of T.TEMPLATES) {
  test(t.id + ": abdomen history required; previous CS needs a whole number >= 1", () => {
    let v = filled(t); v.abdomen = "";
    let r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "abdomen" && /missing/.test(e.msg)));

    v = filled(t); v.abdomen = "Previous abdominal surgery";
    r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "abdomen" && /controlled list/.test(e.msg)));

    v = filled(t); v.abdomen = "Virgin abdomen"; v.prevCS = "";
    v.preop = "Elective LSCS (DEMO)"; v.postop = "Post LSCS (DEMO)";
    assert.equal(E.validate(t, v, TODAY).ok, true);
    assert.match(E.noteText(t, v, false), /abdomen history\s*: Virgin abdomen/i);

    for (const bad of ["", "0", "1.5", "-1", "two"]) {
      v = filled(t); v.abdomen = "Previous caesarean section"; v.prevCS = bad;
      r = E.validate(t, v, TODAY);
      assert.equal(r.ok, false, "prevCS=" + bad);
      assert.ok(r.errors.some(e => e.field === "prevCS"), "prevCS=" + bad);
    }
    v = filled(t); v.abdomen = "Previous caesarean section"; v.prevCS = "2";
    assert.equal(E.validate(t, v, TODAY).ok, true);
    assert.match(E.noteText(t, v, false), /abdomen history\s*: Previous caesarean section \(2\)/i);
  });

  test(t.id + ": HPE tracing line present exactly when BTL is done", () => {
    const v = filled(t);
    if (t.btlAlways) {
      const out = E.noteText(t, v, true);
      assert.equal(out.split(HPE).length - 1, 1);
      v.btl = "";
      assert.equal(E.noteText(t, v, true).split(HPE).length - 1, 1, "BTL template cannot drop the HPE line");
    } else {
      v.btl = "";
      assert.ok(!E.noteText(t, v, true).includes(HPE));
      assert.ok(!E.noteText(t, v, true).includes(HPE_ADDED));
      v.btl = "yes";
      const out = E.noteText(t, v, true);
      assert.equal(out.split(HPE_ADDED).length - 1, 1);
      assert.ok(!out.includes(HPE));
      // line is in the plan, after the last plan item
      const lines = E.renderLines(t, v);
      const i = lines.findIndex(l => l.includes(HPE_ADDED));
      assert.ok(i > lines.findIndex(l => /^(Plan:|POST OPERATIVE ORDERS)$/.test(l)));
      assert.equal(i, lines.length - 1);
    }
  });
}

test("HPE wording is verbatim from the department BTL template", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "templates_src", "Dept - 1 - LSCS with Bilateral Tubal Ligation.md"), "utf8");
  assert.ok(src.includes("12\\. " + HPE));
});

test("abdomen history line is recorded directly after the post-operative diagnosis", () => {
  for (const t of T.TEMPLATES) {
    const lines = E.renderLines(t, filled(t));
    const i = lines.findIndex(l => /^post[- ]op(erative)? diagnosis/i.test(l));
    assert.match(lines[i + 1], /abdomen history\s*:/i, t.id);
  }
});
