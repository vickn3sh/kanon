
// VA decisions 30 Dec 2026, 14:34 and 14:36 MYT.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../js/engine.js");
const T = require("../js/templates.js");
const V = require("../js/vte.js");

const TODAY = new Date(2026, 11, 30);
const R2 = "Consider prophylaxis for 10 days";
const RMORE = "Consider prophylaxis for 10 days or longer, specialist to decide";
const NL = "First layer of uterine incision closed with Novosyn 1 (polyglactin 910) (not locked)";
const LK = "First layer of uterine incision closed with Novosyn 1 (polyglactin 910) (locked)";
const ABX = [
  "IV Cefazolin 2g STAT",
  "IV Cefazolin 3g STAT",
  "IV Cefazolin 2g STAT + IV Metronidazole 500mg",
  "IV Cefazolin 3g STAT + IV Metronidazole 500mg",
  "IV Ampicillin/Sulbactam 3g STAT",
  "IV Clindamycin 600-900mg STAT"
];
function filled(t, extra) {
  const v = E.sampleValues(t);
  v.opDate = "2026-12-30";
  v.woundDate = "2026-12-31";
  v.enoxDate = "2026-12-30";
  return Object.assign(v, extra || {});
}
const check = (t, v) => E.validate(t, v, TODAY);
const field = (t, id) => E.allFields(t).find(f => f.id === id);
const hasErr = (t, v, id) => check(t, v).errors.some(e => e.field === id);
const withV = (t, extra) => filled(t, extra);

// Independently transcribed from the KKM 2017 form image.
const FACTORS = [
  ["prevVTE", "Previous VTE", 4],
  ["highThromb", "High risk thrombophilia (anti thrombin, protein C, protein S deficiency)", 3],
  ["comorbid", "Medical comorbidities (malignancies, cardiac failure, active SLE, IVDU/ TB, nephrotic syndrome, DM with nephropathy, thalassemia major or intermedia post splenectomy)", 3],
  ["bmiHigh", "Obesity - BMI ≥ 40kg/m2", 2],
  ["bmiMid", "Obesity - BMI 30-39kg/m2", 1],
  ["fhxVTE", "Family history of VTE", 1],
  ["lowThromb", "Low risk thrombophilia (Factor V Leiden, High FVIII)", 1],
  ["smoker", "Current smoker (≥ 10 /day)", 1],
  ["cs", "All caesarean sections", 2],
  ["pet", "Pre-eclampsia", 1],
  ["ivf", "IVF (1st trimester only)", 1],
  ["midcavity", "Mid cavity/ Rotational instrumental delivery", 1],
  ["pph", "PPH (≥ 1000mls) or require blood transfusion", 1],
  ["stillbirth", "Stillbirth (current)", 1],
  ["prolonged", "Prolonged labour (> 24 hours)", 1],
  ["surgical", "Surgical procedures (excluding episiotomy, 1st & 2nd degree perineal repair and ERPOC)", 4],
  ["hyperemesis", "Hyperemesis gravidarum/ OHSS", 4],
  ["infection", "Systemic infection/ infection requiring IV antibiotics", 1],
  ["immobility", "Immobility/ dehydration", 1],
  ["admission3", "Admission beyond 3 days", 1],
  ["travel", "Non-stop long distance travel (> 4Hrs)", 1]
];

test("scope is the four caesarean section templates only", () => {
  assert.deepEqual(T.TEMPLATES.map(t => t.id), ["dept-lscs", "dept-lscs-btl", "cotds-lscs", "cotds-lscs-pe"]);
});

test("VTE factors and points match the KKM 2017 form exactly", () => {
  assert.deepEqual(V.items().map(i => [i.id, i.label, i.points]), FACTORS);
  assert.deepEqual(V.GROUPS.map(g => g.title), ["Pre-existing Risk Factors", "Obstetric Risk Factors", "Transient Risk Factors"]);
  assert.deepEqual(V.items().filter(i => i.star).map(i => i.id), ["surgical", "hyperemesis"]);
});

for (const [id, label, points] of FACTORS) {
  test("VTE factor scores correctly: " + label, () => {
    for (const t of T.TEMPLATES) {
      const v = filled(t);
      v[V.key(id)] = "yes";
      const expected = id === "cs" ? 2 : 2 + points;
      assert.equal(V.score(v).total, expected);
      assert.ok(E.renderLines(t, v).some(l => l.includes("[VTE Score: " + expected + "]")));
    }
  });
}

test("VTE recommendations are verbatim KKM postnatal text", () => {
  assert.equal(V.recommendation(0), null);
  assert.equal(V.recommendation(1), null);
  for (let n = 2; n <= 45; n++) {
    const got = V.recommendations(n).map(r => [r.score, r.text]);
    assert.deepEqual(got, n === 2 ? [["2", R2], ["≥ 2", RMORE]] : [["≥ 2", RMORE]]);
    assert.equal(V.recommendation(n).text, n === 2 ? R2 : RMORE);
  }
  assert.equal(V.COUNSELLING, "All antenatal and postnatal patients, even those considered low risk should be counselled on VTE prevention and recognition of VTE signs & symptoms.");
});

test("static privacy scan includes the VTE module", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js", "vte.js"), "utf8");
  assert.doesNotMatch(s, /localStorage|sessionStorage|indexedDB|document\.cookie|openDatabase|caches\.|serviceWorker|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/);
});

for (const t of T.TEMPLATES) {
  const dept = t.id.startsWith("dept");

  test(t.id + ": caesarean VTE item is always counted; new patient starts clear", () => {
    const b = E.blankValues(t);
    assert.equal(b.vte_cs, "yes");
    for (const i of V.items()) if (i.id !== "cs") assert.equal(b["vte_" + i.id], "");
    assert.equal(V.score(b).total, 2);
    assert.equal(V.score(filled(t, { vte_cs: "" })).total, 2);
    assert.equal(field(t, "vte"), undefined);
    assert.ok(hasErr(t, filled(t, { vte_bmiHigh: "yes", vte_bmiMid: "yes" }), "vteCalc"));
    if (!dept) assert.ok(hasErr(t, filled(t, { delivery: "Baby delivered (Vacuum used)" }), "delivery"));
  });

  test(t.id + ": enoxaparin is always present and calculated from required weight", () => {
    const b = E.blankValues(t);
    assert.equal(b.matWeight, "");
    assert.equal(b.enoxDays, "10");
    assert.equal(field(t, "enoxDose"), undefined);
    for (const id of ["matWeight", "enoxDays"]) {
      const f = field(t, id);
      assert.ok(f && f.required && !f.showIf, id);
      const v = filled(t); v[id] = "";
      assert.ok(hasErr(t, v, id), id);
    }
    // v1.1 (VA 30 Dec 16:02 item 13): enoxaparin time and date are automatic and locked.
    for (const id of ["enoxTime", "enoxDate"]) {
      const f = field(t, id);
      assert.ok(f && f.locked && !f.required, id);
    }
    for (const w of ["abc", "-1", "0", "301"]) assert.ok(hasErr(t, filled(t, { matWeight: w }), "matWeight"), w);
    const v = filled(t, { enoxDose: "5" });
    v.enox = ""; v.enoxaparin = "";
    const out = E.renderLines(t, v);
    assert.equal(out.filter(l => l.includes("Enoxaparin ") && l.includes("subcutaneously daily")).length, 1);
    assert.ok(out.some(l => l.includes("Enoxaparin 40 mg subcutaneously daily for 10 days")));
  });

  test(t.id + ": enoxaparin duration is never under the score minimum", () => {
    for (const d of ["0", "1", "9", "9.99", "-10"]) assert.ok(hasErr(t, filled(t, { enoxDays: d }), "enoxDays"), d);
    for (const d of ["10.5", "abc"]) assert.equal(check(t, filled(t, { enoxDays: d })).ok, false, d);
    assert.deepEqual(check(t, filled(t, { enoxDays: "10" })).errors, []);
    for (const d of ["10", "11", "20"]) assert.ok(hasErr(t, filled(t, { enoxDays: d, vte_prevVTE: "yes" }), "enoxDays"), d);
    for (const d of ["21", "42"]) {
      const v = filled(t, { enoxDays: d, vte_prevVTE: "yes" });
      assert.deepEqual(check(t, v).errors, [], d);
      const expected = d === "21" ? "3 weeks" : "42 days";
      assert.ok(E.renderLines(t, v).some(l => l.includes("Enoxaparin 40 mg subcutaneously daily for " + expected)));
    }
  });

  test(t.id + ": finish after midnight records the next date", () => {
    for (const [op, next] of [["2026-12-30", "31/12/2026"], ["2026-12-31", "01/01/2027"], ["2026-11-30", "01/12/2026"]]) {
      const v = filled(t, { opDate: op, startTime: "23:40", finishTime: "00:20", finishNextDay: "yes" });
      const r = E.validate(t, v, new Date(2027, 0, 2));
      assert.equal(r.errors.some(e => ["finishTime", "finishNextDay"].includes(e.field)), false, JSON.stringify(r.errors));
      const ends = E.renderLines(t, v).filter(l => /^(End time|TIME FINISHED)/.test(l));
      assert.ok(ends.length >= 1);
      for (const l of ends) assert.ok(l.includes("0020") && l.endsWith("(" + next + ")"), l);
    }
    assert.deepEqual(check(t, filled(t, { startTime: "23:40", finishTime: "00:00", finishNextDay: "yes" })).errors, []);
    assert.equal(check(t, filled(t, { startTime: "23:40", finishTime: "00:20" })).ok, true); // v1.1 item 6: automatic
    assert.equal(check(t, filled(t, { startTime: "09:10", finishTime: "09:10" })).ok, false);
    assert.equal(E.allFields(t).some(f => f.id === "finishNextDay"), false);
    const same = E.renderLines(t, filled(t)).filter(l => /^(End time|TIME FINISHED)/.test(l));
    for (const l of same) assert.doesNotMatch(l, /\(\d{2}\/\d{2}\/\d{4}\)/);
  });

  test(t.id + ": IC checks apply only to IC; passport and other ID are accepted", () => {
    assert.equal(E.blankValues(t).idType, "IC");
    assert.deepEqual(field(t, "idType").options, ["IC", "Passport", "Other ID"]);
    assert.equal(check(t, filled(t, { idType: "IC", ic: "900101-07-1234" })).ok, true);
    for (const ic of ["A1234567", "901331-07-1234", "123"]) assert.ok(hasErr(t, filled(t, { idType: "IC", ic }), "ic"), ic);
    for (const idType of ["Passport", "Other ID"]) {
      const v = filled(t, { idType, ic: "DEMO-ID-ABC" });
      assert.deepEqual(check(t, v).errors, []);
      assert.ok(E.renderLines(t, v).some(l => l.includes("DEMO-ID-ABC (" + idType + ")")));
      assert.ok(hasErr(t, filled(t, { idType, ic: "" }), "ic"));
    }
    assert.ok(hasErr(t, filled(t, { idType: "" }), "idType"));
  });

  test(t.id + ": surgeon, assistant, supervisor, scrub nurse and anaesthetist are required", () => {
    for (const id of ["surgeon", "assistants", "supervisor", "scrub", "anaesthetist"]) {
      assert.equal(field(t, id).required, true, id);
      for (const empty of ["", "   "]) {
        const v = filled(t); v[id] = empty;
        assert.ok(hasErr(t, v, id), id);
      }
      assert.ok(E.renderLines(t, filled(t)).join("\n").includes(filled(t)[id]), id);
    }
  });

  test(t.id + ": audit block uses the single start, finish and antibiotic inputs", () => {
    const fs_ = E.allFields(t);
    assert.equal(fs_.filter(f => f.id === "abxTime").length, 1);
    assert.equal(new Set(fs_.map(f => f.id)).size, fs_.length);
    const out = E.renderLines(t, filled(t, { startTime: "09:11", finishTime: "09:56", abxTime: "08:47" }));
    const i = out.indexOf("TIME STARTED : 0911hrs");
    assert.ok(i >= 0);
    assert.deepEqual(out.slice(i, i + 3), ["TIME STARTED : 0911hrs", "TIME FINISHED : 0956hrs", "TIME OF ANTIBIOTICS : 0847hrs"]);
    assert.ok(hasErr(t, filled(t, { abxTime: "" }), "abxTime"));
  });

  test(t.id + ": blood loss is in ml only", () => {
    const f = field(t, "ebl");
    assert.equal(f.unit, "ml");
    assert.match(f.label, /\(ml\)/);
    const out = E.renderLines(t, filled(t, { ebl: "450" })).join("\n");
    assert.match(out, /450\s*ml/);
    assert.doesNotMatch(out, /\bcc\b|in tubing/i);
    assert.doesNotMatch(f.label, /\bcc\b|tubing/i);
  });

  test(t.id + ": template antibiotic is preselected and every Manual 4.2 alternative can be written", () => {
    assert.equal(E.blankValues(t).antibiotic, ABX[0]);
    assert.deepEqual(field(t, "antibiotic").options, ABX);
    for (const a of ABX) {
      const v = filled(t, { antibiotic: a });
      assert.deepEqual(check(t, v).errors, [], a);
      assert.ok(E.renderLines(t, v).some(l => /Perioperative antibiotics/i.test(l) && l.includes(a)), a);
    }
    assert.ok(hasErr(t, filled(t, { antibiotic: "" }), "antibiotic"));
    assert.ok(hasErr(t, filled(t, { antibiotic: "Macolon" }), "antibiotic"));
  });

  test(t.id + ": anaesthesia options (VA 30 Dec 14:36)", () => {
    const id = "anaesthesia";
    const def = "Spinal Anaesthesia";
    assert.equal(E.blankValues(t)[id], def);
    const opts = [def, "General Anaesthesia", "Epidural Anaesthesia", "Combined Spinal Epidural Anaesthesia"];
    assert.deepEqual(field(t, id).options, opts);
    for (const a of opts) {
      const v = filled(t); v[id] = a;
      assert.deepEqual(check(t, v).errors, [], a);
      const expected = "Patient placed in supine position under " + a + ".";
      assert.ok(E.renderLines(t, v).includes(expected), expected);
    }
    const empty = filled(t); empty[id] = "";
    assert.ok(hasErr(t, empty, id));
  });

  {
    test(t.id + ": first-layer choice is required and preselected (VA 30 Dec 14:36)", () => {
      assert.equal(E.blankValues(t).firstLayer, NL);
      assert.equal(field(t, "firstLayer").required, true);
      assert.deepEqual(field(t, "firstLayer").options, [NL, LK]);
      for (const x of [NL, LK]) {
        const v = filled(t, { firstLayer: x });
        assert.deepEqual(check(t, v).errors, []);
        assert.deepEqual(E.renderLines(t, v).filter(l => l.startsWith("First layer")), [x]);
      }
      for (const x of ["", undefined, "First layer of uterine incision closed with Novosyn - 1"]) {
        assert.ok(hasErr(t, filled(t, { firstLayer: x }), "firstLayer"));
      }
    });
  }
}
