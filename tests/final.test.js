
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
// VA 30 Dec 15:43: round to the nearest whole kg first (x.5 up); over 170 kg round 0.6 mg/kg down to the nearest 20 mg.
const weights = [["49.4","20"],["49.5","40"],["49.9","40"],["50","40"],["90","40"],["90.1","40"],["90.4","40"],["90.5","60"],["91","60"],["130","60"],["130.1","60"],["130.4","60"],["130.5","80"],["131","80"],["170","80"],["170.1","80"],["170.4","80"],["170.5","100"],["171","100"],["199","100"],["200","120"]];

for (const t of T.TEMPLATES) {
  const dept = t.id.startsWith("dept");
  test(t.id + ": all weight dose boundaries", () => {
    for (const [w, mg] of weights) {
      const v = filled(t, { matWeight: w, enoxDose: "999" });
      assert.deepEqual(valid(t, v).errors, [], w);
      const line = E.renderLines(t, v).find(l => l.includes("subcutaneously daily"));
      assert.ok(line.includes("Enoxaparin " + mg + " mg subcutaneously daily for 10 days"), line);
      assert.ok(!line.includes("0.6 mg/kg"), line);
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
      [{ vte_pet: "yes" }, "21", "for 3 weeks"],
      [{ vte_pet: "yes", vte_bmiMid: "yes" }, "21", "for 3 weeks (specialist to decide)"]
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
    assert.equal(T.SUTURE_CLASS["Novosyn - 1"], "absorbable"); // VA 30 Dec 15:00: Novosyn is absorbable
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
        assert.deepEqual(out.filter(l => l.includes("Removal of skin sutures")), ["Removal of skin sutures on day 12–14 (" + range + ")"]);
        assert.equal(out.some(l => /no need.*(?:STO|remove sutures)/i.test(l)), false);
        v.finishNextDay = "yes"; v.startTime = "23:40"; v.finishTime = "00:20";
        assert.deepEqual(E.renderLines(t, v).filter(l => l.includes("Removal of skin sutures")), ["Removal of skin sutures on day 12–14 (" + range + ")"]);
      }
    }
    for (const skin of ["3-0 Monocryl", "4-0 Monocryl"]) {
      const out = E.renderLines(t, filled(t, { skin, sutures: "1", stoDate: "2027-01-20" }));
      assert.equal(out.some(l => /\bSTO on\b|Removal of skin sutures/.test(l)), false);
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

  test(t.id + ": wound inspection is generated from the finish time (VA 30 Dec 15:04)", () => {
    assert.equal(field(t, "woundDate"), undefined);
    assert.equal(field(t, "woundTime"), undefined);
    const cases = [
      ["2025-12-30", "10:00", false, "31/12/2025", "10:00"],
      ["2025-12-30", "17:30", false, "01/01/2026", "08:00"],
      ["2025-12-30", "03:00", false, "31/12/2025", "08:00"],
      ["2025-12-30", "06:59", false, "31/12/2025", "08:00"],
      ["2025-12-30", "07:00", false, "31/12/2025", "07:00"],
      ["2025-12-30", "16:00", false, "31/12/2025", "16:00"],
      ["2025-12-30", "16:01", false, "01/01/2026", "08:00"],
      ["2025-12-31", "09:00", false, "01/01/2026", "09:00"],
      ["2025-12-31", "22:00", false, "02/01/2026", "08:00"],
      ["2028-02-28", "11:00", false, "29/02/2028", "11:00"],
      ["2028-02-28", "18:00", false, "01/03/2028", "08:00"],
      ["2028-02-29", "05:00", false, "01/03/2028", "08:00"],
      ["2027-02-28", "12:00", false, "01/03/2027", "12:00"],
      ["2026-01-31", "08:30", false, "01/02/2026", "08:30"],
      ["2026-04-30", "16:30", false, "02/05/2026", "08:00"],
      ["2025-12-30", "01:00", true, "01/01/2026", "08:00"],
      ["2025-12-31", "10:00", true, "02/01/2026", "10:00"]
    ];
    for (const [op, fin, next, date, time] of cases) {
      const v = filled(t, { opDate: op, finishTime: fin, startTime: next ? "23:00" : "01:00", finishNextDay: next ? "yes" : "" });
      if (!next && fin < "01:00") v.startTime = "00:10";
      const line = E.renderLines(t, v).find(l => l.includes("Wound inspection on"));
      assert.ok(line && line.includes("Wound inspection on " + date + " at " + time), op + " " + fin + " next=" + next + " :: " + line);
      assert.ok(!/\bWI\b/.test(line), line);
    }
  });

  test(t.id + ": next pregnancy is locked to abdomen history", () => {
    const prev = filled(t, { abdomen: "Previous caesarean section", prevCS: "3", nextPreg: "0" });
    const p = E.renderLines(t, prev).join("\n");
    const expected = "For elective repeat caesarean section in next pregnancy";
    assert.ok(p.includes(expected));
    assert.doesNotMatch(p, /Trial of Labour|Allow VBAC/);
    const vir = filled(t, { abdomen: "Virgin abdomen", preop: "Primary LSCS (DEMO)", postop: "Post LSCS (DEMO)", nextPreg: "1" });
    const q = E.renderLines(t, vir).join("\n");
    if (t.id.startsWith("cotds")) assert.ok(q.includes("Allow Trial of Labour After Caesarean Section"));
    else {
      assert.ok(!q.includes("Allow Trial of Labour After Caesarean Section"));
      if (t.id === "dept-lscs") assert.ok(q.includes("12. Allow vaginal birth after caesarean in next pregnancy"));
    }
    assert.doesNotMatch(q, /ERCS|Elective Repeat Caesarean|elective repeat caesarean/);
    assert.equal(E.isVisible({ id: "nextPreg" }, prev), false);
  });

  test(t.id + ": salpingectomy line and BTL overlap warning", () => {
    for (const side of ["right", "left", "bilateral"]) {
      const line = "To trace histopathology report of " + side + " salpingectomy specimen; to call patient if result abnormal";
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
