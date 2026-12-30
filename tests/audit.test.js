
// Fixes from the audit of 839f622.
const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../js/engine.js");
const T = require("../js/templates.js");

test("field ids are unique within every template", () => {
  for (const t of T.TEMPLATES) {
    const ids = E.allFields(t).map(f => f.id);
    assert.equal(new Set(ids).size, ids.length, t.id);
  }
});

for (const t of T.TEMPLATES.filter(t => t.id.startsWith("cotds"))) {
  test(t.id + ": one antibiotic-time input fills both antibiotic-time lines", () => {
    assert.equal(E.allFields(t).filter(f => f.id === "abxTime").length, 1);
    const v = E.sampleValues(t);
    v.abxTime = "08:37";
    const out = E.renderLines(t, v);
    assert.ok(out.some(l => /Perioperative Antibiotics : .* given at 0837hrs$/.test(l)));
    assert.ok(out.includes("TIME OF ANTIBIOTICS : 0837hrs"));
  });

  test(t.id + ": unsourced anaesthesia, vacuum and locked-closure choices are rejected", () => {
    const base = E.sampleValues(t);
    base.opDate = "2026-12-30"; base.woundDate = "2026-12-31"; base.enoxDate = "2026-12-30";
    const today = new Date(2026, 11, 30);
    assert.equal(E.validate(t, base, today).ok, true);
    const bad = [
      ["anaesthesia", "general anaesthesia"],
      ["anaesthesia", "epidural"],
      ["anaesthesia", "combined spinal-epidural"],
      ["delivery", "Baby delivered (Vacuum used)"],
      ["firstLayer", "First layer of uterine incision closed with Novosyn - 1 (locked)"]
    ];
    for (const [k, val] of bad) {
      const r = E.validate(t, Object.assign({}, base, { [k]: val }), today);
      assert.ok(r.errors.some(e => e.field === k), k + "=" + val);
    }
    assert.deepEqual(T.LISTS.anaesthesia, ["subarachnoid block"]);
    assert.deepEqual(T.LISTS.firstLayer, ["First layer of uterine incision closed with Novosyn - 1 (not locked)"]);
  });

  test(t.id + ": COTDS lines keep the template's final full stops", () => {
    const out = E.renderLines(t, E.sampleValues(t));
    for (const l of ["Engagement: Not engaged.", "Blood stained urine: No.", "Baby delivered (Forceps used).", "Cord clamping delayed by 1 minute."])
      assert.ok(out.includes(l), l);
  });
}

test("abdominal opening line follows each COTDS template", () => {
  const a = E.templateById("cotds-lscs"), b = E.templateById("cotds-lscs-pe");
  assert.ok(E.renderLines(a, E.sampleValues(a)).includes("Abdomen opened in layers using scalpel down to the rectus sheath in the midline, then by blunt dissection."));
  assert.ok(E.renderLines(b, E.sampleValues(b)).includes("Abdomen opened in layers using scalpel down to the rectus sheath in the midline, and blunt dissection."));
});
