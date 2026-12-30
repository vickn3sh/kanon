
const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../js/engine.js");
const T = require("../js/templates.js");
const TODAY = new Date(2026, 11, 30);
function filled(t, extra = {}) {
  const v = E.sampleValues(t);
  v.opDate = "2026-12-30";
  if ("woundDate" in v) v.woundDate = "2026-12-31";
  v.enoxDate = "2026-12-30";
  return Object.assign(v, extra);
}
const valid = (t, v) => E.validate(t, v, TODAY);
const field = (t, id) => E.allFields(t).find(f => f.id === id);
const weights = [["49.9","20"],["50","40"],["90","40"],["90.1","60"],["91","60"],["130","60"],["130.1","80"],["131","80"],["170","80"],["170.1","102.1"],["171","102.6"],["200","120.0"]];

for (const t of T.TEMPLATES) {
  const dept = t.id.startsWith("dept");
  test(t.id + ": all weight dose boundaries", () => {
    for (const [w, mg] of weights) {
      const v = filled(t, { matWeight: w, enoxDose: "999" });
      assert.deepEqual(valid(t, v).errors, [], w);
      const line = E.renderLines(t, v).find(l => l.includes("SC enoxaparin"));
      const dose = +w > 170 ? mg + " mg daily (0.6 mg/kg × " + w + " kg)" : mg + " mg daily";
      assert.ok(line.includes("SC enoxaparin " + dose + " (weight " + w + " kg)"), line);
      assert.ok(!line.includes("999"));
    }
    for (const w of ["", " ", "abc", "0", "-5", "Infinity", "NaN", "1e2", "0x10", "300.1"]) {
      assert.ok(valid(t, filled(t, { matWeight: w })).errors.some(e => e.field === "matWeight"), w);
    }
    for (const w of ["0", "-1"]) assert.equal(valid(t, filled(t, { matWeight: Number(w) })).ok, false);
  });

  test(t.id + ": duration follows VTE totals 2, 3 and 4", () => {
    const cases = [
      [{}, "10", "for 10 days"],
      [{ vte_pet: "yes" }, "21", "for 3 weeks (21 days) at"],
      [{ vte_pet: "yes", vte_bmiMid: "yes" }, "21", "for 3 weeks (21 days) (specialist to decide) at"]
    ];
    for (const [ticks, days, expected] of cases) {
      const v = filled(t, Object.assign({ enoxDays: days }, ticks));
      assert.deepEqual(valid(t, v).errors, []);
      assert.ok(E.renderLines(t, v).some(l => l.includes(expected)), expected);
      const low = Object.assign({}, v, { enoxDays: String(+days - 1) });
      assert.equal(valid(t, low).ok, false);
      assert.ok(E.renderLines(t, low).some(l => l.includes(expected)));
    }
  });

  test(t.id + ": anaesthesia-dependent labels", () => {
    const id = dept ? "anaesthesiaDept" : "anaesthesia";
    for (const a of field(t, id).options) {
      const v = filled(t); v[id] = a;
      const out = E.renderLines(t, v);
      if (dept) assert.equal(out.includes("2. Spinal care 6H"), a !== "general anaesthesia", a);
      if (t.id === "cotds-lscs-pe") {
        const label = a === "subarachnoid block" ? "TIME OF SA Block  :" : "TIME OF ANAESTHESIA :";
        assert.ok(out.includes(label + " 0850hrs"), a);
        assert.equal(E.fieldLabel(t, field(t, "anaesTime"), v), a === "subarachnoid block" ? "TIME OF SA Block" : "TIME OF ANAESTHESIA");
      }
    }
  });

  test(t.id + ": suture defaults and alternatives per layer", () => {
    const b = E.blankValues(t);
    const sub = dept ? "deptSubcut" : "subcut";
    assert.equal(b.utSuture, dept ? "" : "Novosyn - 1");
    assert.equal(b.rectus, "Novosyn 1");
    assert.equal(b[sub], dept ? "" : "Novosyn 1");
    assert.equal(b.skin, dept ? "Novosyn 3/0" : "Novosyn Quick - 3/0 GS60");
    assert.equal(T.SUTURE_CLASS["Novosyn - 1"], undefined);
    const v = filled(t, { utSuture: "#1 Vicryl", rectus: "PDS II", skin: "3-0 Monocryl" });
    v[sub] = "2-0 Vicryl";
    assert.deepEqual(valid(t, v).errors, []);
    const out = E.renderLines(t, v).join("\n");
    assert.match(out, /Uterus closed in 2 layers with #1 Vicryl|First layer of uterine incision closed with #1 Vicryl/);
    if (!dept) assert.match(out, /Second layer closed using continuous suturing with #1 Vicryl\./);
    assert.ok(out.includes("Rectus sheath closed with PDS II"));
    assert.ok(out.includes("Subcutaneous layer closed with 2-0 Vicryl"));
    assert.ok(out.includes("Skin closed with 3-0 Monocryl"));
  });

  test(t.id + ": STO dates for non-absorbable skin and staples", () => {
    const cases = [
      ["2027-01-31", "12/02/2027 – 14/02/2027"],
      ["2028-02-28", "11/03/2028 – 13/03/2028"],
      ["2028-02-17", "29/02/2028 – 02/03/2028"],
      ["2026-12-31", "12/01/2027 – 14/01/2027"],
      ["2026-12-30", "11/01/2027 – 13/01/2027"]
    ];
    for (const skin of ["Nylon", "Prolene", "Staples"]) {
      for (const [op, range] of cases) {
        const v = filled(t, { opDate: op, skin, sutures: "0" });
        const out = E.renderLines(t, v);
        assert.deepEqual(out.filter(l => l.includes("STO on")), ["STO on " + range]);
        assert.equal(out.some(l => /no need.*(?:STO|remove sutures)/i.test(l)), false);
        v.finishNextDay = "yes"; v.startTime = "23:40"; v.finishTime = "00:20";
        assert.deepEqual(E.renderLines(t, v).filter(l => l.includes("STO on")), ["STO on " + range]);
      }
    }
    for (const skin of ["3-0 Monocryl", "4-0 Monocryl"]) {
      const out = E.renderLines(t, filled(t, { skin, sutures: "1", stoDate: "2027-01-20" }));
      assert.equal(out.some(l => /\bSTO on\b/.test(l)), false);
    }
  });

  test(t.id + ": diagnosis and abdomen consistency guard", () => {
    for (const phrase of ["previous LSCS", "previous CS", "previous caesarean section", "scarred uterus"]) {
      const v = filled(t, { abdomen: "Virgin abdomen", preop: "For " + phrase, postop: "Post LSCS" });
      if (phrase === "scarred uterus") v.preop = "For uterine scar";
      const r = valid(t, v);
      assert.ok(r.errors.some(e => e.field === "abdomen" && /Correct the diagnosis/.test(e.msg)), phrase);
    }
    for (const phrase of ["primary LSCS", "no scar"]) {
      const v = filled(t, { abdomen: "Previous caesarean section", prevCS: "1", preop: phrase, postop: "Post LSCS" });
      assert.ok(valid(t, v).errors.some(e => e.field === "abdomen" && /Correct the diagnosis/.test(e.msg)), phrase);
      v.abdomen = "Virgin abdomen";
      assert.deepEqual(valid(t, v).errors, [], phrase);
    }
    assert.deepEqual(valid(t, filled(t)).errors, []);
  });

  test(t.id + ": wound inspection date", () => {
    if (dept) {
      assert.equal(field(t, "woundDate"), undefined);
      assert.ok(E.renderLines(t, filled(t)).includes("11. WI 24H, no need STO"));
    } else {
      assert.equal(E.sampleValues(t).woundDate, "");
      for (const d of ["", "2026-12-29", "2026-12-30"]) {
        assert.ok(valid(t, filled(t, { woundDate: d })).errors.some(e => e.field === "woundDate"), d);
      }
      assert.deepEqual(valid(t, filled(t, { woundDate: "2026-12-31" })).errors, []);
    }
  });

  test(t.id + ": next pregnancy is locked to abdomen history", () => {
    const prev = filled(t, { abdomen: "Previous caesarean section", prevCS: "3", nextPreg: "0" });
    const p = E.renderLines(t, prev).join("\n");
    const expected = t.id === "dept-lscs" ? "For ERCS next pregnancy" :
      dept ? "For elective repeat caesarean section (ERCS) in next pregnancy" :
      "For Elective Repeat Caesarean Section in next pregnancy";
    assert.ok(p.includes(expected));
    assert.doesNotMatch(p, /Trial of Labour|Allow VBAC/);
    const vir = filled(t, { abdomen: "Virgin abdomen", preop: "Primary LSCS (DEMO)", postop: "Post LSCS (DEMO)", nextPreg: "1" });
    const q = E.renderLines(t, vir).join("\n");
    if (t.id.startsWith("cotds")) assert.ok(q.includes("Allow Trial of Labour After Caesarean Section"));
    else {
      assert.ok(!q.includes("Allow Trial of Labour After Caesarean Section"));
      if (t.id === "dept-lscs") assert.ok(q.includes("12. Allow VBAC next pregnancy"));
    }
    assert.doesNotMatch(q, /ERCS|Elective Repeat Caesarean|elective repeat caesarean/);
    assert.equal(E.isVisible({ id: "nextPreg" }, prev), false);
  });

  test(t.id + ": salpingectomy line and BTL overlap warning", () => {
    for (const side of ["right", "left", "bilateral"]) {
      const line = "To trace HPE of " + side + " salpingectomy specimen; to call patient if result abnormal";
      const off = filled(t, { salp: "", salpSide: side });
      assert.ok(!E.renderLines(t, off).join("\n").includes("salpingectomy specimen"));
      const on = filled(t, { salp: "yes", salpSide: side, btl: "" });
      if (!t.btlAlways) {
        assert.equal(valid(t, on).warnings.some(w => w.field === "salpSide"), false);
      }
      assert.equal(E.renderLines(t, on).filter(l => l.endsWith(line)).length, 1);
      on.btl = "yes";
      const r = valid(t, on);
      assert.deepEqual(r.errors, []);
      assert.ok(r.warnings.some(w => w.field === "salpSide"));
    }
    assert.ok(valid(t, filled(t, { salp: "yes", salpSide: "" })).errors.some(e => e.field === "salpSide"));
  });
}
