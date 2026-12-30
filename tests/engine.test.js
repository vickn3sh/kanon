// Engine tests for Kanon (houseman-opnote). Run: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../js/engine.js");
const T = require("../js/templates.js");
const CFG = require("../js/config.js");

const TODAY = new Date(2026, 11, 30);
const BANNER = "PRACTICE NOTE – DUMMY DATA – NOT FOR PATIENT RECORDS";
const SRC = path.join(__dirname, "..", "..", "templates_src");

function filled(t) {
  const v = E.sampleValues(t);
  v.opDate = "2026-12-30";
  if ("woundDate" in v) v.woundDate = "2026-12-31";
  if ("enoxDate" in v) v.enoxDate = "2026-12-30";
  return v;
}
function realFilled(t) {
  const v = filled(t);
  v.name = "REAL NAME PLACEHOLDER";
  v.ic = "900101-07-1234";
  return v;
}

test("app name is Kanon in the single config string", () => {
  assert.equal(CFG.APP_NAME, "Kanon");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /<title>Kanon<\/title>/);
  const man = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "manifest.webmanifest"), "utf8"));
  assert.equal(man.name, "Kanon");
  assert.equal(man.short_name, "Kanon");
});

for (const t of T.TEMPLATES) {
  test(t.id + ": filled sample passes validation", () => {
    const r = E.validate(t, filled(t), TODAY);
    assert.deepEqual(r.errors, []);
  });

  test(t.id + ": empty form blocks Generate and names every missing required field", () => {
    const v = E.blankValues(t);
    const r = E.validate(t, v, TODAY);
    assert.equal(r.ok, false);
    const req = E.allFields(t).filter(f => f.required && E.isVisible(f, v) && String(v[f.id] || "").trim() === "");
    assert.ok(req.length > 5);
    for (const f of req) assert.ok(r.missing.includes(f.label), "missing list lacks " + f.label);
    for (const must of ["opDate", "startTime", "finishTime", "name", "ic", "rn"]) {
      const f = E.allFields(t).find(x => x.id === must);
      assert.ok(r.missing.includes(f.label), must);
    }
  });

  test(t.id + ": each required field, removed alone, blocks and is named", () => {
    for (const f of E.allFields(t)) {
      if (!f.required) continue;
      const v = realFilled(t);
      if (!E.isVisible(f, v)) continue;
      v[f.id] = "";
      const r = E.validate(t, v, TODAY);
      assert.equal(r.ok, false, f.id);
      assert.ok(r.errors.some(e => e.field === f.id), "no error for " + f.id);
    }
  });

  test(t.id + ": date rules", () => {
    let v = realFilled(t); v.opDate = "2026-12-31";
    let r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "opDate" && /future/.test(e.msg)));
    v = realFilled(t); v.opDate = "2025-12-30";
    r = E.validate(t, v, TODAY);
    assert.equal(r.ok, true);
    assert.ok(r.warnings.some(w => w.field === "opDate" && /2025, not 2026/.test(w.msg)));
    v = realFilled(t); v.opDate = "";
    r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "opDate"));
    v = realFilled(t); v.finishTime = v.startTime;
    r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "finishTime" && /is the same as/.test(e.msg)));
    v = realFilled(t); v.finishTime = "08:00";
    r = E.validate(t, v, TODAY);
    // v1.1 (VA 30 Dec 16:02 item 6): an earlier finish time means the next day, automatically.
    assert.ok(!r.errors.some(e => e.field === "finishTime"));
    assert.equal(E.finishedNextDay(v), true);
    v = realFilled(t); v.startTime = "";
    r = E.validate(t, v, TODAY);
    assert.ok(r.errors.some(e => e.field === "startTime"));
    if ("woundDate" in v) {
      v = realFilled(t); v.woundDate = "";
      r = E.validate(t, v, TODAY);
      assert.ok(r.errors.some(e => e.field === "woundDate"));
      v = realFilled(t); v.woundDate = "2026-12-29";
      r = E.validate(t, v, TODAY);
      assert.ok(r.errors.some(e => e.field === "woundDate" && /before the operation/.test(e.msg)));
    }
  });

  test(t.id + ": IC must be 12 digits with a valid birth date", () => {
    let v = realFilled(t); v.ic = "900101-07-123";
    assert.ok(E.validate(t, v, TODAY).errors.some(e => e.field === "ic"));
    v = realFilled(t); v.ic = "901301-07-1234";
    assert.ok(E.validate(t, v, TODAY).errors.some(e => e.field === "ic"));
  });

  test(t.id + ": drugs and spellings come only from controlled lists", () => {
    const abx = E.allFields(t).find(f => f.id === "antibiotic");
    assert.equal(abx.type, "select");
    assert.ok(abx.options.includes("IV Cefazolin 2g STAT"));
    for (const bad of ["Macolon", "IV Cefaxolin 2g STAT", "cefazolin"]) {
      const v = realFilled(t); v.antibiotic = bad;
      const r = E.validate(t, v, TODAY);
      assert.ok(r.errors.some(e => e.field === "antibiotic" && /controlled list/.test(e.msg)), bad);
    }
    const text = E.noteText(t, realFilled(t), false);
    assert.ok(!/Cefaxolin|Pfannestiel|positon|disection|Re-asses(?!s)/.test(text), "template typo leaked into output");
    for (const f of E.allFields(t).filter(f => f.type === "select")) {
      for (const o of f.options) assert.ok(!/Macolon|Cefaxolin/.test(o));
    }
  });
}

test("drug list sources are recorded for every antibiotic option", () => {
  for (const o of T.LISTS.antibiotic) assert.ok(T.DRUG_SOURCES[o], o);
});

const SRC_FILE = {
  "dept-lscs": "Dept - 1 - LSCS.md",
  "dept-lscs-btl": "Dept - 1 - LSCS with Bilateral Tubal Ligation.md",
  "cotds-lscs": "COTDS - LSCS.md",
  "cotds-lscs-pe": "COTDS - LSCS (Pre-eclampsia).md"
};
function skeleton(line) {
  return line.replace(/\\/g, "").replace(/\s+/g, " ").trim();
}
function labelOf(line) {
  const s = skeleton(line);
  const m = /^(.{0,40}?:)/.exec(s);
  if (m) return m[1];
  const n = /^(\d+\.|[a-f]\.|-)/.exec(s);
  if (n) return n[1];
  return s.slice(0, 25);
}
for (const t of T.TEMPLATES) {
  test(t.id + ": generated output follows the template's line order", () => {
    // v1.1 (VA 30 Dec 16:02 item 1, 16:06/16:07 item 15): Department selections use the plain COTDS LSCS text; pre-eclampsia uses its own PE source (Lead ask-buyj6h).
    const src = fs.readFileSync(path.join(SRC, SRC_FILE[t.id === "cotds-lscs-pe" ? "cotds-lscs-pe" : "cotds-lscs"]), "utf8").split("\n").slice(1)
      .map(skeleton).filter(Boolean);
    const out = E.renderLines(t, realFilled(t)).map(skeleton).filter(Boolean);
    let j = 0;
    const audit = [];
    for (let line of out) {
      if (/^abdomen history\s*:/i.test(line)) continue;
      if (line === "To call patient if result abnormal") continue;
      if (/^\d+\. To trace histopathological examination report of right and left fallopian tube$/.test(line)) continue; // recorded line requested by VA; not in source templates
      if (/^(Supervisor|Scrub nurse|Anaesthetic medical officer \/ anaesthetist):/.test(line)) continue;
      if (/^\d+\. (For DVT Prophylaxis post-operatively \[VTE Score|Start anti-coagulation with SC enoxaparin|Enoxaparin \d)/.test(line) && t.id === "cotds-lscs-pe") continue;
      const isPlan = j > 0 && src.indexOf("Plan:") < j;
    if (t.id === "cotds-lscs-pe" && isPlan) line = line.replace(/^(\d+)\./, (m, n) => (+n >= 15 ? (+n - 1) + "." : m));
      const lab = labelOf(line);
      let k = j;
      while (k < src.length && labelOf(src[k]) !== lab && skeleton(src[k]) !== line) k++;
      if (k < src.length) { j = k + 1; continue; }
      if (/^TIME (STARTED|FINISHED)/.test(line)) { audit.push(line); continue; }
      const w = line.split(" ")[0];
      k = j;
      while (k < src.length && !skeleton(src[k]).startsWith(w) && !skeleton(src[k]).includes(w)) k++;
      if (k < src.length) { j = k + 1; continue; }
      assert.fail(t.id + ": output line out of template order or not in template: " + JSON.stringify(line));
    }
    if (true) assert.equal(audit.length, 2, "audit block repeats TIME STARTED and TIME FINISHED");
    else assert.equal(audit.length, 0);
  });
}

test("COTDS audit block keeps TIME STARTED, TIME FINISHED and antibiotic time, in template order", () => {
  for (const t of T.TEMPLATES.filter(t => t.id.startsWith("cotds"))) {
    const out = E.renderLines(t, realFilled(t));
    const i = out.findIndex(l => l === "Abdomen closed in layers.");
    const block = out.slice(i + 2, i + 9).map(l => l.split(":")[0].trim());
    assert.deepEqual(block.slice(0, 3), ["TIME STARTED", "TIME FINISHED", "TIME OF ANTIBIOTICS"]);
    assert.equal(block[4], "TIME OF SKIN INCISION");
    assert.equal(block[5], "TIME BABY DELIVERED");
    assert.equal(block[6], "TIME SKIN CLOSED");
  }
});

test("demo banner text is verbatim", () => {
  assert.equal(E.DEMO_BANNER, BANNER);
});

test("sample data is obviously fake and turns demo mode on", () => {
  for (const t of T.TEMPLATES) {
    const v = E.sampleValues(t);
    assert.equal(v.name, "DEMO PATIENT");
    assert.equal(v.ic, "000000-00-0000");
    assert.equal(E.looksDummy(v), true);
  }
  const s = E.createSession();
  assert.equal(s.demo, false);
  E.loadSample(s);
  assert.equal(s.demo, true);
});

test("demo flag stays when sample is loaded into a real note and when a demo note is edited; only New patient clears it", () => {
  const t = T.TEMPLATES[0];
  const s = E.createSession();
  let v = realFilled(t);
  E.noteEdit(s, v);
  assert.equal(s.demo, false);
  E.loadSample(s); v = E.sampleValues(t);
  assert.equal(s.demo, true);
  v.name = "REAL NAME PLACEHOLDER"; v.ic = "900101-07-1234";
  E.noteEdit(s, v);
  assert.equal(s.demo, true);
  E.newPatient(s);
  assert.equal(s.demo, false);
  v = realFilled(t); v.ic = "000000000000";
  E.noteEdit(s, v);
  assert.equal(s.demo, true);
});

test("demo notes carry the banner at top AND bottom; real notes carry none", () => {
  for (const t of T.TEMPLATES) {
    const d = E.noteText(t, filled(t), true).split("\n").filter(l => l.trim() !== "");
    assert.equal(d[0], BANNER);
    assert.equal(d[d.length - 1], BANNER);
    assert.equal(d.filter(l => l === BANNER).length, 2);
    const r = E.noteText(t, realFilled(t), false);
    assert.ok(!r.includes("PRACTICE NOTE"));
  }
});

test("static scan: no storage APIs, cookies, network or analytics in app code", () => {
  const dir = path.join(__dirname, "..");
  const files = ["index.html", "manifest.webmanifest", "js/app.js", "js/engine.js", "js/templates.js", "js/config.js", "js/education.js", "js/vte.js", "css/app.css"];
  const bad = /localStorage|sessionStorage|indexedDB|document\.cookie|openDatabase|caches\.|serviceWorker|XMLHttpRequest|sendBeacon|WebSocket|EventSource|google-analytics|gtag\(/;
  for (const f of files) {
    const s = fs.readFileSync(path.join(dir, f), "utf8");
    assert.ok(!bad.test(s), f + " contains " + (bad.exec(s) || [])[0]);
  }
  assert.ok(!fs.existsSync(path.join(dir, "sw.js")));
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  assert.match(html, /<form id="noteForm" autocomplete="off"/);
  assert.match(html, /connect-src https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com https:\/\/\*\.googleusercontent\.com;/);
  const app = fs.readFileSync(path.join(dir, "js/app.js"), "utf8");
  assert.equal((app.match(/fetch\(/g) || []).length, 1, "exactly one fetch call, the Save to C20 POST");
  assert.match(app, /fetch\(url, \{\s*method: "POST"/);
  assert.ok(!/<script[^>]+src="http/.test(html));
});

test("education cards cite manual v1.0 modules", () => {
  const EDU = require("../js/education.js");
  assert.ok(EDU.length >= 4);
  for (const c of EDU) assert.match(c.cite, /Manual v1\.0/);
});
