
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
    for (const a of field(t, "anaesthesia").options) {
      const v = filled(t); v.anaesthesia = a;
      const out = E.renderLines(t, v);
      assert.ok(out.includes("Patient placed in supine position under " + a + "."), a);
      if (t.id === "cotds-lscs-pe") {
        const label = a === "Spinal Anaesthesia" ? "TIME OF SA Block  :" : "TIME OF ANAESTHESIA :";
        assert.ok(out.includes(label + " 0850hrs"), a);
        assert.equal(E.fieldLabel(t, field(t, "anaesTime"), v), a === "Spinal Anaesthesia" ? "TIME OF SA Block" : "TIME OF ANAESTHESIA");
      }
    }
  });

  test(t.id + ": suture defaults and alternatives per layer (VA 30 Dec 16:02 item 11, 16:08, 16:09)", () => {
    const b = E.blankValues(t);
    const U = "Novosyn 1 (polyglactin 910)";
    assert.equal(b.utSuture, U);
    assert.equal(b.rectus, U);
    assert.equal(b.subcut, U);
    assert.equal(b.skin, "Novosyn Quick 3/0 GS60 (polyglactin 910, fast absorbable)");
    assert.deepEqual(field(t, "utSuture").options, [U, "Novosyn 0 (polyglactin 910)"]);
    assert.deepEqual(field(t, "rectus").options, [U, "Dafilon Loop 1 (polyamide)"]);
    assert.deepEqual(field(t, "subcut").options, [U, "Novosyn 2-0 (polyglactin 910)", "Not closed"]);
    assert.deepEqual(field(t, "skin").options, ["Novosyn Quick 3/0 GS60 (polyglactin 910, fast absorbable)", "Novosyn 3/0 (polyglactin 910)", "Monosyn 3/0 (glyconate)"]);
    const v = filled(t, { utSuture: "Novosyn 0 (polyglactin 910)", rectus: "Dafilon Loop 1 (polyamide)", subcut: "Novosyn 2-0 (polyglactin 910)", skin: "Monosyn 3/0 (glyconate)" });
    assert.deepEqual(valid(t, v).errors, []);
    const out = E.renderLines(t, v).join("\n");
    assert.match(out, /First layer of uterine incision closed with Novosyn 0 \(polyglactin 910\)/);
    assert.match(out, /Second layer closed using continuous suturing with Novosyn 0 \(polyglactin 910\)\./);
    assert.ok(out.includes("Rectus sheath closed with Dafilon Loop 1 (polyamide)"));
    assert.ok(out.includes("Subcutaneous layer closed with Novosyn 2-0 (polyglactin 910)"));
    assert.ok(out.includes("Skin closed with Monosyn 3/0 (glyconate)"));
    assert.ok(!/Removal of skin sutures/.test(out), "rectus Loop Dafilon never triggers removal");
    for (const old of ["#0 Vicryl", "#1 Vicryl", "Monocryl", "PDS II", "Nylon", "Prolene", "Staples"]) {
      assert.ok(valid(t, filled(t, { rectus: old })).errors.some(e => e.field === "rectus"), old);
    }
  });

  test(t.id + ": no skin option prints a suture-removal line (VA 30 Dec 16:08)", () => {
    for (const skin of field(t, "skin").options) {
      assert.equal(T.SUTURE_CLASS[skin], "absorbable", skin);
      const out = E.renderLines(t, filled(t, { skin, rectus: "Dafilon Loop 1 (polyamide)" }));
      assert.equal(out.some(l => /\bSTO on\b|Removal of skin sutures/.test(l)), false, skin);
      assert.ok(out.some(l => /Wound inspection on .*\. No need to remove sutures$/.test(l)), skin);
    }
  });

  test(t.id + ": STO code path kept (dead in v1.1): SUTURE_CLASS and removal line from the skin layer only", () => {
    assert.equal(T.SUTURE_CLASS["Dafilon (polyamide, nylon)"], "non-absorbable");
    assert.equal(T.SUTURE_CLASS["Premilene (polypropylene)"], "non-absorbable");
    assert.equal(T.SUTURE_CLASS["Staples"], "staples");
    assert.equal(T.SUTURE_CLASS["Dafilon Loop 1 (polyamide)"], "non-absorbable");
    const cases = [
      ["2027-01-31", "12/02/2027 – 14/02/2027"],
      ["2028-02-28", "11/03/2028 – 13/03/2028"],
      ["2028-02-17", "29/02/2028 – 02/03/2028"],
      ["2026-12-31", "12/01/2027 – 14/01/2027"],
      ["2026-12-30", "11/01/2027 – 13/01/2027"]
    ];
    for (const skin of ["Dafilon (polyamide, nylon)", "Premilene (polypropylene)", "Staples"]) {
      for (const [op, range] of cases) {
        const v = filled(t, { opDate: op, skin, sutures: "0" });
        assert.equal(E.needsSTO(v), true);
        assert.deepEqual(E.renderLines(t, v).filter(l => l.includes("Removal of skin sutures")), ["Removal of skin sutures on day 12–14 (" + range + ")"]);
      }
    }
    // VA 30 Dec 16:02 item 6: counted from the real finish date, the next day when finished after midnight.
    const nx = filled(t, { opDate: "2026-12-30", skin: "Staples", startTime: "23:40", finishTime: "00:20" });
    assert.deepEqual(E.renderLines(t, nx).filter(l => l.includes("Removal of skin sutures")), ["Removal of skin sutures on day 12–14 (12/01/2027 – 14/01/2027)"]);
    assert.equal(E.needsSTO(filled(t, { rectus: "Dafilon Loop 1 (polyamide)" })), false);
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

  test(t.id + ": next pregnancy is locked to the number of previous caesarean sections", () => {
    const prev = filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "3", nextPreg: "0" });
    const p = E.renderLines(t, prev).join("\n");
    assert.ok(p.includes("For elective repeat caesarean section in next pregnancy"));
    assert.doesNotMatch(p, /Trial of Labour/);
    for (const vir of [filled(t, { abdomen: "Virgin Abdomen", preop: "Primary LSCS (DEMO)", postop: "Post LSCS (DEMO)", nextPreg: "1" }),
                       filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "0", preop: "Primary LSCS (DEMO)", postop: "Post LSCS (DEMO)" })]) {
      const q = E.renderLines(t, vir).join("\n");
      assert.ok(q.includes("Allow Trial of Labour After Caesarean Section"), t.id);
      assert.doesNotMatch(q, /ERCS|Elective Repeat Caesarean|elective repeat caesarean/);
    }
    assert.equal(E.isVisible({ id: "nextPreg" }, prev), false);
  });

  test(t.id + ": salpingectomy removed; Bilateral Tubal Ligation adds tracing and call-back (VA 30 Dec 16:05)", () => {
    assert.equal(field(t, "salp"), undefined);
    assert.equal(field(t, "salpSide"), undefined);
    const v = filled(t, { btl: t.btlAlways ? "" : "yes", salp: "yes", salpSide: "left" });
    const lines = E.renderLines(t, v);
    assert.ok(!lines.join("\n").includes("salpingectomy"));
    const i = lines.findIndex(l => l.includes("To trace histopathological examination report of right and left fallopian tube"));
    assert.ok(i > 0);
    assert.equal(lines[i + 1], "To call patient if result abnormal");
  });

}
