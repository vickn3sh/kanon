// Kanon v1.1: VA 30 Dec 2026 16:02, 16:05, 16:06/16:07, 16:08, 16:09.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../js/engine.js");
const T = require("../js/templates.js");
const CFG = require("../js/config.js");
const TODAY = new Date(2026, 11, 30);
function filled(t, extra = {}) {
  const v = E.sampleValues(t);
  v.opDate = "2026-12-30";
  return Object.assign(v, extra);
}
const errs = (t, v) => E.validate(t, v, TODAY).errors;
const field = (t, id) => E.allFields(t).find(f => f.id === id);

test("version v1.1", () => assert.equal(CFG.APP_VERSION, "v1.1"));

test("item 1: Department selections use VA's COTDS LSCS text; selector groups Department / COTDS", () => {
  const base = T.TEMPLATES.find(t => t.id === "cotds-lscs");
  for (const id of ["dept-lscs", "dept-lscs-btl"]) {
    const t = E.templateById(id);
    assert.equal(t.group, "Department");
    assert.deepEqual(t.lines, base.lines, id);
    assert.deepEqual(E.allFields(t).map(f => f.id), E.allFields(base).map(f => f.id).map(x => x), id);
  }
  assert.deepEqual([...new Set(T.TEMPLATES.map(t => t.group))], ["Department", "COTDS"]);
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /optgroup/);
  const v = filled(E.templateById("dept-lscs"));
  assert.ok(E.renderLines(E.templateById("dept-lscs"), v).includes("Plan:"));
  assert.ok(!E.renderLines(E.templateById("dept-lscs"), v).includes("POST OPERATIVE ORDERS"));
});

for (const t of T.TEMPLATES) {
  test(t.id + ": item 2 registration number digits only", () => {
    assert.equal(field(t, "rn").inputmode, "numeric");
    for (const ok of ["000000", "123456", "7"]) assert.ok(!errs(t, filled(t, { rn: ok })).some(e => e.field === "rn"), ok);
    for (const bad of ["DEMO-RN-0000", "12A", "12 34", "12-34", "1.5"]) assert.ok(errs(t, filled(t, { rn: bad })).some(e => e.field === "rn" && /numbers only/.test(e.msg)), bad);
  });

  test(t.id + ": item 3 abdomen options and previous caesarean count", () => {
    assert.deepEqual(field(t, "abdomen").options, ["Virgin Abdomen", "Previous Laparotomy (any indication)"]);
    const pc = field(t, "prevCS");
    assert.equal(pc.label, "Number of previous caesarean sections");
    assert.equal(pc.required, true);
    const lap0 = filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "0", preop: "Fetal distress (DEMO)", postop: "Post LSCS (DEMO)" });
    assert.equal(E.isVisible(pc, lap0), true);
    assert.deepEqual(errs(t, lap0), []);
    assert.equal(E.nextPregnancy(t, lap0), "Allow Trial of Labour After Caesarean Section");
    const lap1 = filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "1" });
    assert.equal(E.nextPregnancy(t, lap1), "For elective repeat caesarean section in next pregnancy");
    const vir = filled(t, { abdomen: "Virgin Abdomen", prevCS: "3", preop: "Fetal distress (DEMO)", postop: "Post LSCS (DEMO)" });
    assert.equal(E.isVisible(pc, vir), false);
    assert.equal(E.prevCSCount(vir), 0, "hidden and 0 when Virgin");
    assert.equal(E.nextPregnancy(t, vir), "Allow Trial of Labour After Caesarean Section");
    assert.match(E.renderLines(t, vir).find(l => /^ABDOMEN HISTORY/i.test(l)), /Virgin Abdomen$/);
    // guard uses the count
    assert.ok(errs(t, filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "0", preop: "Previous LSCS (DEMO)", postop: "x" })).some(e => e.field === "abdomen"));
    assert.ok(!errs(t, filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "1", preop: "Previous LSCS (DEMO)", postop: "x" })).some(e => e.field === "abdomen"));
    assert.ok(errs(t, filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "2", preop: "Primary LSCS (DEMO)", postop: "x" })).some(e => e.field === "abdomen"));
    assert.ok(errs(t, filled(t, { abdomen: "Virgin Abdomen", preop: "Previous LSCS (DEMO)", postop: "x" })).some(e => e.field === "abdomen"));
  });

  test(t.id + ": item 4 diagnosis fields are free text with no G/P/gestation hint", () => {
    for (const id of ["preop", "postop"]) {
      const f = field(t, id);
      assert.ok(["text", "textarea"].includes(f.type), id);
      assert.ok(!/G ?00|P ?00|weeks/i.test(f.hint || ""), id);
    }
    const v = filled(t, { preop: "Fetal Distress", postop: "Fetal Growth Restriction / Pre-Eclampsia" });
    const out = E.renderLines(t, v);
    assert.ok(out.includes("PRE-OP DIAGNOSIS : Fetal Distress"));
    assert.ok(out.includes("POST-OP DIAGNOSIS : Fetal Growth Restriction / Pre-Eclampsia"));
  });

  test(t.id + ": item 5 label exactly Anaesthetic Medical Officer / Anaesthetist", () => {
    assert.equal(field(t, "anaesthetist").label, "Anaesthetic Medical Officer / Anaesthetist");
  });

  test(t.id + ": item 6 finished after midnight is automatic", () => {
    assert.equal(field(t, "finishNextDay"), undefined);
    const v = filled(t, { opDate: "2026-12-30", startTime: "23:30", finishTime: "00:40" });
    assert.deepEqual(errs(t, v), []);
    assert.equal(E.finishedNextDay(v), true);
    const out = E.renderLines(t, v);
    for (const l of out.filter(l => /^TIME FINISHED/.test(l))) assert.ok(l.endsWith("(31/12/2026)"), l);
    assert.ok(out.some(l => l.includes("Wound inspection on 01/01/2027 at 08:00")), out.filter(l => /Wound/.test(l)).join("|"));
    assert.deepEqual(E.enoxStart(v), Object.assign({}, E.enoxStart(v), { date: "31/12/2026", time: "06:40" }));
    assert.ok(out.some(l => l.includes("Start enoxaparin on 31/12/2026 at 06:40")));
    assert.ok(errs(t, filled(t, { startTime: "09:10", finishTime: "09:10" })).some(e => e.field === "finishTime"));
  });

  test(t.id + ": item 7 anaesthesia options capitalised in UI and note", () => {
    const opts = ["Spinal Anaesthesia", "General Anaesthesia", "Epidural Anaesthesia", "Combined Spinal Epidural Anaesthesia"];
    assert.deepEqual(field(t, "anaesthesia").options, opts);
    assert.equal(E.blankValues(t).anaesthesia, "Spinal Anaesthesia");
    for (const a of opts) assert.ok(E.renderLines(t, filled(t, { anaesthesia: a })).includes("Patient placed in supine position under " + a + "."));
  });

  test(t.id + ": item 8 engagement is text defaulting to Not engaged", () => {
    const f = field(t, "engagement");
    assert.equal(f.type, "text");
    assert.equal(E.blankValues(t).engagement, "Not engaged");
    assert.ok(E.renderLines(t, filled(t, { engagement: "Engaged, delivered with forceps" })).includes("Engagement: Engaged, delivered with forceps."));
  });

  test(t.id + ": item 9 liquor options print full wording", () => {
    assert.deepEqual(field(t, "liquor").options, ["Clear liquor", "Light meconium-stained liquor", "Moderate meconium-stained liquor", "Thick meconium-stained liquor"]);
    for (const l of field(t, "liquor").options) assert.ok(E.renderLines(t, filled(t, { liquor: l })).includes("Liquor: " + l));
    const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
    for (const s of ['"Clear liquor": "Clear"', '"Light meconium-stained liquor": "Light meconium-stained"', '"Moderate meconium-stained liquor": "Moderate meconium-stained"', '"Thick meconium-stained liquor": "Thick meconium-stained"']) assert.ok(app.includes(s), s);
  });

  test(t.id + ": item 10 post-operative urine defaults to Clear", () => {
    assert.equal(E.blankValues(t).postopUrine, "Clear");
    assert.ok(E.renderLines(t, filled(t)).includes("Post-operative urine: Clear"));
  });

  test(t.id + ": item 12 baby sex options", () => {
    const f = field(t, "sex");
    if (f) {
      assert.deepEqual(f.options, ["Boy", "Girl"]);
      const out = E.renderLines(t, filled(t, { sex: "Boy" })).join("\n");
      assert.ok(out.includes("Boy"));
      assert.ok(!/\b(Male|Female)\b/.test(out));
    }
  });

  test(t.id + ": item 13 enoxaparin start edges", () => {
    const cases = [
      ["10:59", "09:00", "30/12/2026", "16:59"],
      ["11:00", "09:00", "30/12/2026", "17:00"],
      ["11:01", "09:00", "31/12/2026", "08:00"],
      ["12:30", "09:00", "31/12/2026", "08:00"],
      ["17:00", "09:00", "31/12/2026", "08:00"],
      ["17:30", "09:00", "31/12/2026", "08:00"],
      ["18:00", "09:00", "31/12/2026", "00:00"],
      ["20:00", "09:00", "31/12/2026", "02:00"],
      ["23:30", "20:00", "31/12/2026", "05:30"],
      ["02:00", "00:30", "30/12/2026", "08:00"]
    ];
    for (const [fin, st, date, time] of cases) {
      const v = filled(t, { opDate: "2026-12-30", startTime: st, finishTime: fin });
      const es = E.enoxStart(v);
      assert.equal(es.date + " " + es.time, date + " " + time, fin);
      assert.ok(E.renderLines(t, v).some(l => l.includes("Start enoxaparin on " + date + " at " + time)), fin);
    }
    // user-entered enox time/date are ignored: locked automatic
    const v = filled(t, { finishTime: "09:55", enoxTime: "01:23", enoxDate: "2026-12-31" });
    assert.ok(E.renderLines(t, v).some(l => l.includes("Start enoxaparin on 30/12/2026 at 15:55")));
    // year boundary
    assert.equal(E.enoxStart(filled(t, { opDate: "2026-12-31", startTime: "09:00", finishTime: "11:30" })).date, "01/01/2027");
  });

  test(t.id + ": item 15 default plan (" + (t.id === "cotds-lscs-pe" ? "own pre-eclampsia plan" : "plain COTDS LSCS plan") + ")", () => {
    const out = E.renderLines(t, filled(t));
    const i = out.indexOf("Plan:");
    assert.ok(i > 0);
    const plan = out.slice(i);
    const pe = t.id === "cotds-lscs-pe";
    const want = pe
      ? ["2. Strict vital signs monitoring / PE charting:", "3. MgSo4 toxicity charting", "4. MgSo4 for 24 hrs", "10. Complete rest in bed in supine position with head on pillow till 1500", "14. Enoxaparin 40 mg subcutaneously daily for 10 days. Start enoxaparin on 30/12/2026 at 15:55"]
      : ["2. Strict vital signs monitoring:", "8. Complete rest in bed in supine position with head on pillow till 1500 (after spinal)", "12. Enoxaparin 40 mg subcutaneously daily for 10 days. Start enoxaparin on 30/12/2026 at 15:55"];
    for (const l of want) assert.ok(plan.includes(l), t.id + " " + l);
    assert.ok(!plan.some(l => /POST OPERATIVE ORDERS/.test(l)));
    if (!pe) assert.ok(!plan.some(l => /MgSo4|PE charting/.test(l)));
    const ga = E.renderLines(t, filled(t, { anaesthesia: "General Anaesthesia" }));
    const restNo = pe ? "10" : "8";
    assert.ok(ga.includes(restNo + ". Encourage ambulation (after GA)"), ga.filter(l => l.startsWith(restNo + ".")).join());
  });
}

test("item 11 / 16:08 / 16:09: no option anywhere contains Monocryl; suture display map", () => {
  for (const t of T.TEMPLATES) for (const f of E.allFields(t)) for (const o of f.options || []) assert.ok(!/monocryl/i.test(o), t.id + " " + o);
  assert.ok(!/Monocryl/.test(JSON.stringify(T.TEMPLATES)));
  assert.equal(T.sutureDisplay("#0 Vicryl"), "Novosyn 0 (polyglactin 910)");
  assert.equal(T.sutureDisplay("unknown suture"), "unknown suture");
});

test("item 15: plain COTDS plan source text is reproduced", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "templates_src", "COTDS - LSCS.md"), "utf8").split("\n");
  const plan = src.slice(src.findIndex(l => l.trim() === "Plan:")).map(l => l.replace(/\\/g, "").trim()).filter(Boolean);
  const t = E.templateById("cotds-lscs");
  const out = E.renderLines(t, filled(t)).map(l => l.trim());
  const got = out.slice(out.indexOf("Plan:"));
  const skel = x => x.replace(/\s+/g, " ").trim();
  const rx = l => new RegExp("^" + skel(l).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/00/g, ".+?") + "$");
  const gotS = got.map(skel);
  for (const l of plan) {
    if (/^1[234]\./.test(l)) continue; // computed items replace template items 12-14
    if (/^8\./.test(l)) continue; // rest item depends on anaesthesia
    if (/^10\./.test(l)) { assert.ok(got.includes("10. Take post-op FBC only if indicated")); continue; } // chosen alternative
    assert.ok(gotS.some(g => rx(l).test(g)), "missing template plan line: " + l);
  }
});

// VA 30 Dec 16:12 (ask-5znuwr): keep skin default Novosyn Quick 3/0 GS60 as in VA's template; Monosyn is 3/0.
test("item 11 / VA 16:12: skin options exactly three, default Novosyn Quick 3/0 GS60, Monosyn 3/0", () => {
  for (const t of T.TEMPLATES) {
    const f = field(t, "skin");
    assert.deepEqual(f.options, ["Novosyn Quick 3/0 GS60 (polyglactin 910, fast absorbable)", "Novosyn 3/0 (polyglactin 910)", "Monosyn 3/0 (glyconate)"], t.id);
    assert.equal(f.def, "Novosyn Quick 3/0 GS60 (polyglactin 910, fast absorbable)", t.id);
    for (const skin of f.options) {
      const out = E.renderLines(t, filled(t, { skin })).join("\n");
      assert.ok(out.includes("Skin closed with " + skin), t.id + " " + skin);
      assert.ok(!/Removal of skin sutures/.test(out), t.id + " absorbable skin prints no removal line");
    }
  }
  assert.ok(!JSON.stringify(T.TEMPLATES).includes('"Monosyn (glyconate)"'), "old unsized Monosyn label gone");
});

// Audit 67de4df L1, L3, L4, L5, L6 (Lead ask-ck4sar).
test("audit L1/L3/L5/L6: removed unused Monocryl text, earlyMorning and sexCotds; Novosyn 0 remains", () => {
  const src = ["js/templates.js", "js/engine.js", "js/app.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n");
  assert.ok(!/["'](?:[0-9]+-[0-9]+ )?Monocryl["']/.test(src), "no Monocryl option or display-map strings");
  assert.equal(Object.prototype.hasOwnProperty.call(T.LISTS, "sexCotds"), false);
  const t0 = T.TEMPLATES[0];
  assert.equal(Object.prototype.hasOwnProperty.call(E.enoxStart(filled(t0)), "earlyMorning"), false);
  for (const t of T.TEMPLATES) assert.deepEqual(field(t, "utSuture").options, ["Novosyn 1 (polyglactin 910)", "Novosyn 0 (polyglactin 910)"], t.id);
});

for (const t of T.TEMPLATES) {
  test(t.id + ": audit L4 only spinal anaesthesia prints (after spinal)", () => {
    const n = t.id === "cotds-lscs-pe" ? "10" : "8";
    const base = "Complete rest in bed in supine position with head on pillow till 1500";
    const rest = extra => E.renderLines(t, filled(t, extra)).filter(l => l.startsWith(n + ". "));
    assert.deepEqual(rest({ anaesthesia: "Spinal Anaesthesia", rest: "0" }), [n + ". " + base + (t.id === "cotds-lscs-pe" ? "" : " (after spinal)")]);
    for (const anaesthesia of ["Epidural Anaesthesia", "Combined Spinal Epidural Anaesthesia"]) {
      const out = E.renderLines(t, filled(t, { anaesthesia, rest: "0" }));
      assert.deepEqual(out.filter(l => l.startsWith(n + ". ")), [n + ". " + base], anaesthesia);
      assert.ok(!out.some(l => l.includes("(after spinal)") && l.includes(base)), anaesthesia);
      assert.deepEqual(rest({ anaesthesia, rest: "1" }), [n + ". Encourage ambulation (after GA)"], anaesthesia);
    }
    assert.deepEqual(rest({ anaesthesia: "General Anaesthesia" }), [n + ". Encourage ambulation (after GA)"]);
  });
}
