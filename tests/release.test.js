
// VA 30 Dec 15:00: "No acronyms." Scans UI labels and Kanon-added note lines.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../js/engine.js");
const T = require("../js/templates.js");
const V = require("../js/vte.js");

// Declared allowlist.
// UI: COTDS is the name of the template set; KKM is the publisher named beside the verbatim reference;
// IV, STAT, PDS and GS60 appear only inside verbatim drug and suture product names shown as choices.
const UI_ALLOW = new Set(["COTDS", "KKM", "IV", "STAT", "PDS", "GS60", "C20"]);
// Note lines: a line is verbatim template text when its skeleton appears in the template sources.
// KKM verbatim reference text is shown only in the calculator, not in the note.

// Declared acronym list checked for (case-sensitive, whole tokens).
const ACR = /\b(?:LSCS|CS|IC|I\/C|RN|ID|BTL|HPE|STO|VTE|DVT|ERCS|VBAC|BW|APGAR|ABG|BE|FBC|MO|WI|SC|OD|GA|ICU|HDU|OT|PE|CBD|PLT|PV|HR|BP|RR|IV|STAT|TOLAC|ERAS|QBL|MgSo4|KNBM|IVD|NS)\b|\bI\/C\b/g;
function acronyms(s, allow) {
  return (String(s).match(ACR) || []).filter(a => !allow.has(a));
}

const OPTION_DISPLAY = {
  "IC": "Identity card",
  "Other ID": "Other identity document",
  "ICU": "Intensive care unit",
  "HDU": "High dependency unit",
  "Encourage ambulation (after GA)": "Encourage ambulation (after general anaesthesia)",
  "Take post-op FBC only if indicated": "Take post-operative full blood count only if indicated",
  "FBC 6 hours post-op at {fbcTime} or earlier if indicated": "Full blood count 6 hours post-operatively at {fbcTime} or earlier if indicated",
  "STO on {stoDate}": "Skin suture removal on {stoDate}",
  "For ERCS": "For elective repeat caesarean section",
  "Allow VBAC next pregnancy": "Allow vaginal birth after caesarean in next pregnancy"
};

test("UI labels, section titles, hints and displayed choices have no acronyms", () => {
  const bad = [];
  for (const t of T.TEMPLATES) {
    const dn = t.group + " " + (t.displayName || t.name);
    acronyms(dn, UI_ALLOW).forEach(a => bad.push(dn + " :: " + a));
    for (const s of t.sections) {
      [s.title, s.note || ""].forEach(x => acronyms(x, UI_ALLOW).forEach(a => bad.push(x + " :: " + a)));
      for (const f of s.fields) {
        [f.label, f.hint || "", f.emptyLabel || ""].forEach(x => acronyms(x, UI_ALLOW).forEach(a => bad.push(f.id + " " + x + " :: " + a)));
        (f.options || []).forEach(o => {
          const shown = OPTION_DISPLAY[o] || o;
          acronyms(shown, UI_ALLOW).forEach(a => bad.push(f.id + " option " + shown + " :: " + a));
        });
      }
    }
  }
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "\n");
  text.split("\n").map(x => x.trim()).filter(Boolean).forEach(x => acronyms(x, UI_ALLOW).forEach(a => bad.push("html " + x + " :: " + a)));
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  for (const k of Object.keys(OPTION_DISPLAY)) assert.ok(app.includes(JSON.stringify(k)), "display map missing " + k);
  assert.ok(!app.includes("classification not stated"));
  assert.deepEqual(bad, []);
});

test("identity card and registration labels use full words", () => {
  for (const t of T.TEMPLATES) {
    const f = E.allFields(t);
    assert.equal(f.find(x => x.id === "ic").label, "Identity card number");
    assert.equal(f.find(x => x.id === "rn").label, "Registration number");
  }
  assert.match(E.icProblem("123"), /^Identity card number/);
});

function filled(t, extra) {
  const v = E.sampleValues(t);
  v.name = "KANON TEST"; v.ic = "900101-07-1234"; v.rn = "TEST0001";
  v.opDate = "2025-12-30"; v.woundDate = "2025-12-31";
  return Object.assign(v, extra || {});
}

const SRC = path.join(__dirname, "..", "..", "templates_src");
const SRC_FILE = {
  "dept-lscs": "Dept - 1 - LSCS.md",
  "dept-lscs-btl": "Dept - 1 - LSCS with Bilateral Tubal Ligation.md",
  "cotds-lscs": "COTDS - LSCS.md",
  "cotds-lscs-pe": "COTDS - LSCS (Pre-eclampsia).md"
};
function norm(s) {
  return s.replace(/\\/g, "").replace(/\{[^}]*\}/g, " ").replace(/_+/g, " ")
    .replace(/\b\d[\d\/.:]*\b/g, " ")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

test("Kanon-added note lines have no acronyms; verbatim template lines may", () => {
  // Lines Kanon adds or rewrites. Everything else is department or COTDS template wording, kept verbatim.
  const added = [
    /^abdomen history\s*:/i,
    /^(Supervisor|Scrub nurse|Anaesthetic medical officer \/ anaesthetist):/,
    /^TIME (STARTED|FINISHED|OF ANTIBIOTICS|BABY DELIVERED|SKIN CLOSED) :/,
    /^\d+\. Enoxaparin \d/,
    /^Removal of skin sutures/,
    /histopathology report/,
    /elective repeat caesarean section in next pregnancy/,
    /vaginal birth after caesarean/,
    /^\d+\. For DVT Prophylaxis post-operatively \[VTE Score: \d+\]\.$/ // Department copy of the COTDS line (OPEN 11)
  ];
  const verbatimCopies = [/^\d+\. For DVT Prophylaxis post-operatively \[VTE Score: \d+\]\.$/];
  const bad = [];
  let seen = 0;
  for (const t of T.TEMPLATES) {
    const variants = [
      {},
      { abdomen: "Virgin Abdomen", preop: "Primary", postop: "Post" },
      { skin: "Nylon" },
      { startTime: "23:40", finishTime: "00:20" },
      { btl: "yes" },
      { btl: "yes" },
      { matWeight: "200", vte_prevVTE: "yes" },
      { vte_pet: "yes" }
    ];
    for (const extra of variants) {
      for (const demo of [false, true]) {
        for (const line of E.noteText(t, filled(t, extra), demo).split("\n")) {
          if (!added.some(rx => rx.test(line))) continue;
          if (/^TIME /.test(line)) continue; // COTDS audit block is template wording (v1.1: Department uses the COTDS text)
          seen++;
          if (verbatimCopies.some(rx => rx.test(line))) continue;
          acronyms(line, new Set()).forEach(a => bad.push(t.id + " :: " + line + " :: " + a));
        }
      }
    }
  }
  assert.ok(seen > 40, "added lines found: " + seen);
  assert.deepEqual([...new Set(bad)], []);
});

test("Novosyn is absorbable and gives no removal line", () => {
  for (const n of ["Novosyn 1 (polyglactin 910)", "Novosyn 3/0 (polyglactin 910)", "Novosyn Quick 3/0 GS60 (polyglactin 910, fast absorbable)", "Monosyn 3/0 (glyconate)"]) assert.equal(T.SUTURE_CLASS[n], "absorbable");
  for (const t of T.TEMPLATES) {
    const out = E.renderLines(t, filled(t)).join("\n");
    assert.ok(!out.includes("Removal of skin sutures"), t.id);
  }
});

test("plan wording: repeat caesarean, vaginal birth, removal and enoxaparin lines", () => {
  for (const t of T.TEMPLATES) {
    const p = E.renderLines(t, filled(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "2" })).join("\n");
    assert.ok(p.includes("For elective repeat caesarean section in next pregnancy"), t.id);
    const v = E.renderLines(t, filled(t, { abdomen: "Virgin Abdomen", preop: "Primary", postop: "Post" })).join("\n");
    assert.ok(v.includes("Allow Trial of Labour After Caesarean Section"));
    const s = E.renderLines(t, filled(t, { skin: "Staples", btl: "yes" })).join("\n");
    assert.ok(s.includes("Removal of skin sutures on day 12–14 (11/01/2026 – 13/01/2026)"), t.id);
    assert.ok(s.includes("To trace histopathological examination report of right and left fallopian tube"));
    assert.ok(s.includes("To call patient if result abnormal"));
    assert.ok(E.renderLines(t, filled(t)).some(l => /^\d+\. Enoxaparin 40 mg subcutaneously daily for 10 days\. Start enoxaparin on \d{2}\/\d{2}\/\d{4} at \d{2}:\d{2}$/.test(l)), t.id);
  }
});

test("Save to C20 points only at the deployed Apps Script exec URL; CSP allows only Apps Script hosts", () => {
  const cfg = require("../js/config.js");
  assert.match(cfg.C20_SAVE_URL, /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/);
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /id="btnSaveC20"/);
  assert.match(html, /id="c20Pass" type="password" autocomplete="off"/);
  assert.match(html, /id="saveC20" class="save-c20" hidden/);
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /text\/plain/);
  assert.doesNotMatch(app, /localStorage|sessionStorage|document\.cookie/);
});

test("VTE bands for the headline", () => {
  assert.equal(V.band("49.4"), "under 50 kg");
  assert.equal(V.band("49.9"), "50–90 kg");
  assert.equal(V.band("90.4"), "50–90 kg");
  assert.equal(V.band("90.5"), "over 90 kg to 130 kg");
  assert.equal(V.band("170.5"), "over 170 kg");
  assert.equal(V.band("66.6"), "50–90 kg");
  assert.equal(V.band("200"), "over 170 kg");
});

test("v1.0.1 (VA 30 Dec 15:43): whole-kg rounding, 20 mg floor above 170 kg, rounded weight shown", () => {
  assert.equal(V.roundedWeight("90.4"), 90);
  assert.equal(V.roundedWeight("90.5"), 91);
  assert.equal(V.roundedWeight("49.5"), 50);
  assert.equal(V.roundedWeight("170.5"), 171);
  assert.equal(V.roundedWeight("0.4"), 0);
  const d171 = V.dose("171"); assert.equal(d171.mg, "100"); assert.match(d171.text, /0\.6 mg\/kg × 171 kg = 102\.6 mg, rounded down to the nearest 20 mg/);
  assert.equal(V.dose("199").mg, "100");
  assert.equal(V.dose("200").mg, "120");
  assert.equal(V.dose("170.5").mg, "100");
  assert.equal(V.dose("90.4").kg, 90);
  for (const t of T.TEMPLATES) {
    const v = E.sampleValues(t); v.opDate = "2026-12-30"; if ("woundDate" in v) v.woundDate = "2026-12-31"; v.enoxDate = "2026-12-30";
    v.matWeight = "90.4";
    assert.ok(E.renderLines(t, v).some(l => /Enoxaparin 40 mg subcutaneously daily for /.test(l)), t.id);
    v.matWeight = "171";
    assert.ok(E.renderLines(t, v).some(l => /Enoxaparin 100 mg subcutaneously daily for /.test(l)), t.id);
  }
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /weight used " \+ dose\.kg/);
  assert.match(app, /\(entered " \+ w \+ "\)/);
});
