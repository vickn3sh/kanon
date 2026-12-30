// Lead ask-buyj6h: PE plan kept for PE template — Lead safer default, VA skipped Q2; flagged to VA.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../js/engine.js");
const T = require("../js/templates.js");

const PE = "cotds-lscs-pe";
const specific = ["2. Strict vital signs monitoring / PE charting:", "3. MgSo4 toxicity charting", "4. MgSo4 for 24 hrs"];
const filled = (t, extra = {}) => Object.assign(E.sampleValues(t), { opDate: "2026-12-30", startTime: "09:10", finishTime: "09:55" }, extra);
const planOf = (t, extra = {}) => { const o = E.renderLines(t, filled(t, extra)); return o.slice(o.indexOf("Plan:")); };
const numbered = plan => plan.filter(l => /^\d+\. /.test(l)).map(l => +l.split(".")[0]);

for (const t of T.TEMPLATES) {
  test(t.id + ": pre-eclampsia plan items appear only in the pre-eclampsia template", () => {
    const plan = planOf(t);
    for (const l of specific) {
      if (t.id === PE) assert.ok(plan.includes(l), l);
      else assert.ok(!plan.includes(l), l);
    }
    if (t.id !== PE) {
      assert.ok(!plan.some(l => /MgSo4|PE charting/.test(l)));
      const own = E.sampleValues(t);
      const plain = planOf(E.templateById("cotds-lscs"), { abdomen: own.abdomen, prevCS: own.prevCS });
      assert.deepEqual(plan.filter(l => !/histopathological examination|^To call patient/.test(l)), plain);
    }
  });
}

test("pre-eclampsia plan follows its own source text", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "templates_src", "COTDS - LSCS (Pre-eclampsia).md"), "utf8").split("\n");
  const plan = src.slice(src.findIndex(l => l.trim() === "Plan:")).map(l => l.replace(/\\/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
  const got = planOf(E.templateById(PE)).map(l => l.replace(/\s+/g, " ").trim());
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let j = 0;
  for (let l of plan) {
    let expected;
    if (/^10\./.test(l)) expected = l.replace(/\.$/, "");
    else if (/^12\./.test(l)) expected = "12. Take post-op FBC only if indicated";
    else if (/^1[45]\./.test(l)) break; // computed wound, next pregnancy and suture removal checked below
    else expected = l.replace("Re-asses patient", "Re-assess patient"); // previously recorded spelling correction
    const rx = new RegExp("^" + esc(expected).replace(/00/g, ".+?") + "$");
    while (j < got.length && !rx.test(got[j])) j++;
    assert.ok(j < got.length, "missing or out-of-order PE plan line: " + l);
    j++;
  }
});

test("pre-eclampsia plan slots in computed enoxaparin, wound, next pregnancy and bilateral tubal ligation lines", () => {
  const t = E.templateById(PE);
  const plan = planOf(t, { abdomen: "Previous Laparotomy (any indication)", prevCS: "1", btl: "yes" });
  const want = [
    "14. Enoxaparin 40 mg subcutaneously daily for 10 days. Start enoxaparin on 30/12/2026 at 15:55",
    "15. Wound inspection on 31/12/2026 at 09:55. No need to remove sutures",
    "16. For elective repeat caesarean section in next pregnancy",
    "17. To trace histopathological examination report of right and left fallopian tube",
    "To call patient if result abnormal"
  ];
  for (const l of want) assert.equal(plan.filter(x => x === l).length, 1, l + "\n" + plan.join("\n"));
  for (let i = 1; i < want.length; i++) assert.ok(plan.indexOf(want[i]) > plan.indexOf(want[i - 1]));
  assert.equal(plan.indexOf(want[4]), plan.indexOf(want[3]) + 1);
  assert.ok(plan.findIndex(l => l.startsWith("13. For DVT Prophylaxis")) < plan.indexOf(want[0]));
  assert.deepEqual(numbered(plan), Array.from({ length: 17 }, (_, i) => i + 1));

  const late = planOf(t, { abdomen: "Virgin Abdomen", btl: "", finishTime: "11:01" });
  assert.ok(late.some(l => l.startsWith("14. ") && l.includes("Start enoxaparin on 31/12/2026 at 08:00")));
  assert.ok(!late.some(l => /histopathological examination|To call patient if result abnormal|elective repeat caesarean/.test(l)));
  assert.deepEqual(numbered(late), Array.from({ length: 16 }, (_, i) => i + 1));

  const sto = planOf(t, { skin: "Staples", sutures: "0" });
  assert.ok(sto.includes("15. Wound inspection on 31/12/2026 at 09:55"), sto.join("\n"));
  assert.ok(sto.includes("Removal of skin sutures on day 12–14 (11/01/2027 – 13/01/2027)"), sto.join("\n"));
  assert.ok(!planOf(t, { rectus: "Dafilon Loop 1 (polyamide)" }).some(l => /Removal of skin sutures/.test(l)));
});

test("pre-eclampsia rest follows anaesthesia and uses its own bed-rest wording", () => {
  const t = E.templateById(PE);
  const rest = extra => planOf(t, extra).filter(l => l.startsWith("10. "));
  assert.deepEqual(rest({ anaesthesia: "Spinal Anaesthesia", rest: "1" }), ["10. Complete rest in bed in supine position with head on pillow till 1500"]);
  assert.deepEqual(rest({ anaesthesia: "General Anaesthesia", rest: "0" }), ["10. Encourage ambulation (after GA)"]);
  for (const anaesthesia of ["Epidural Anaesthesia", "Combined Spinal Epidural Anaesthesia"]) {
    assert.deepEqual(rest({ anaesthesia, rest: "0" }), ["10. Complete rest in bed in supine position with head on pillow till 1500"]);
    assert.deepEqual(rest({ anaesthesia, rest: "1" }), ["10. Encourage ambulation (after GA)"]);
  }
});
