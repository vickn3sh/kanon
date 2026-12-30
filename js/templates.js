// Op-note templates. Wording and order copied from the department / COTDS Google Docs
// saved in /workspace/houseman/templates_src/. Placeholders are written {field}.
// Do not reword template text here without VA's approval.
(function (root) {
  // ---- controlled lists (fixed spellings) ----
  var L = {
    antibiotic: [
      "IV Cefazolin 2g STAT",
      "IV Cefazolin 3g STAT",
      "IV Cefazolin 2g STAT + IV Metronidazole 500mg",
      "IV Cefazolin 3g STAT + IV Metronidazole 500mg",
      "IV Ampicillin/Sulbactam 3g STAT",
      "IV Clindamycin 600-900mg STAT"
    ],
    engagement: ["Not engaged", "Engaged"],
    engagementCotds: ["Not engaged", "Not engaged, delivered with forceps", "Engaged"],
    liquor: ["Clear", "Meconium stained", "Blood stained"],
    urine: ["Clear", "Blood stained"],
    yesNo: ["Yes", "No"],
    abdomen: ["Virgin abdomen", "Previous caesarean section"],
    sex: ["boy", "girl"],
    sexCotds: ["Male", "Female"],
    anaesthesia: ["subarachnoid block", "general anaesthesia", "epidural", "combined spinal-epidural"],
    // Dept template writes "spinal anaesthesia"; the default keeps that wording, the other three use VA's option text.
    anaesthesiaDept: ["spinal anaesthesia", "general anaesthesia", "epidural", "combined spinal-epidural"], // VA 30 Dec 14:36: "GA all options must be there."
    delivery: ["Baby delivered", "Baby delivered (Forceps used)"],
    cordClamp: ["Cord clamping delayed by 1 minute", "Cord clamping delayed by 2 minutes", "Cord clamping delayed by 3 minutes", "Cord clamped immediately"],
    firstLayer: ["First layer of uterine incision closed with Novosyn - 1 (not locked)", "First layer of uterine incision closed with Novosyn - 1 (locked)"], // VA 30 Dec 14:36: "First layer is either locked or not locked. Option has to be there."
    rectus: ["Novosyn 1"],
    subcut: ["Novosyn 1", "Not closed"],
    skin: ["Novosyn Quick - 3/0 GS60"],
    skinDept: ["Novosyn 3/0"],
    transferTo: ["ward", "recovery bay", "ICU", "HDU"],
    restOrAmbulate: ["Complete rest in bed in supine position with head on pillow till {restTill} (after spinal)", "Encourage ambulation (after GA)"],
    restOnly: ["Complete rest in bed in supine position with head on pillow till {restTill}"],
    fbc: ["Take post-op FBC only if indicated", "FBC 6 hours post-op at {fbcTime} or earlier if indicated"],
    sutureRemoval: ["No need to remove sutures", "STO on {stoDate}"],
    nextPreg: ["Allow Trial of Labour After Caesarean Section", "For Elective Repeat Caesarean Section in next pregnancy"],
    nextPregDept: ["For ERCS", "Allow VBAC next pregnancy"],
    idType: ["IC", "Passport", "Other ID"]
  };

  var DRUG_SOURCES = {
    "IV Cefazolin 2g STAT": "Dept LSCS template; COTDS LSCS template; Manual v1.0 Module 4.2",
    "IV Cefazolin 3g STAT": "Manual v1.0 Module 4.2 (BMI > 30, HPP practice)",
    "IV Cefazolin 2g STAT + IV Metronidazole 500mg": "Manual v1.0 Module 4.2 (second-stage / head pushed up)",
    "IV Cefazolin 3g STAT + IV Metronidazole 500mg": "Manual v1.0 Module 4.2",
    "IV Ampicillin/Sulbactam 3g STAT": "Manual v1.0 Module 4.2 (mild penicillin allergy)",
    "IV Clindamycin 600-900mg STAT": "Manual v1.0 Module 4.2 (severe penicillin allergy)"
  };

  // field helpers
  function f(id, label, type, o) { o = o || {}; return Object.assign({ id: id, label: label, type: type, required: o.required !== false }, o); }
  var txt = function (id, label, o) { return f(id, label, "text", o); };
  var area = function (id, label, o) { return f(id, label, "textarea", o); };
  var num = function (id, label, o) { return f(id, label, "number", o); };
  var time = function (id, label, o) { return f(id, label, "time", o); };
  var date = function (id, label, o) { return f(id, label, "date", o); };
  var pick = function (id, label, list, o) { return f(id, label, "select", Object.assign({ options: list }, o || {})); };
  var choice = function (id, label, list, o) { return f(id, label, "choice", Object.assign({ options: list }, o || {})); };

  // Shared patient + team blocks -------------------------------------------------
  var deptPatient = [
    txt("name", "Name"),
    pick("idType", "Identity document type", L.idType, { def: "IC" }),
    txt("ic", "Identity card number", { hint: "12 digits, as on the wristband", inputmode: "numeric" }),
    txt("rn", "Registration number")
  ];
  var cotdsPatient = [
    txt("name", "Patient's name"),
    pick("idType", "Identity document type", L.idType, { def: "IC" }),
    txt("ic", "Identity card number", { hint: "12 digits, as on the wristband", inputmode: "numeric" }),
    txt("rn", "Registration number")
  ];

  function abdomenFields() {
    return [
      pick("abdomen", "Abdomen history", L.abdomen),
      num("prevCS", "Number of previous caesarean sections", { showIf: { field: "abdomen", value: "Previous caesarean section" }, min: 1, integer: true })
    ];
  }
  // Sutures: only names found in the department / COTDS templates or Manual v1.0 (VA 30 Dec 14:52).
  var SUTURE_CLASS = {
    "#0 Vicryl": "absorbable", "#1 Vicryl": "absorbable", "2-0 Vicryl": "absorbable",
    "Monocryl": "absorbable", "3-0 Monocryl": "absorbable", "4-0 Monocryl": "absorbable",
    "PDS II": "absorbable", "#1 Looped PDS II": "absorbable",
    "Novosyn - 1": "absorbable", "Novosyn 1": "absorbable", "Novosyn 3/0": "absorbable", "Novosyn Quick - 3/0 GS60": "absorbable",
    "Nylon": "non-absorbable", "Prolene": "non-absorbable", "Staples": "staples"
  };
  function suture(id, label, def, alternatives, extra) {
    var opts = (def ? [def] : []).concat(alternatives, extra || []);
    var o = { def: def || "" };
    if (!def) { o.required = false; o.emptyLabel = "Not specified (keep template wording)"; }
    return pick(id, label, opts, o);
  }
  function vteCalc() { return { id: "vteCalc", label: "Venous thromboembolism risk factors", type: "vte", required: false }; }
  function enoxFields() { return [
    num("matWeight", "Maternal weight (kg)", { unit: "kg", step: "any", inputmode: "decimal", hint: "Required. The enoxaparin dose is calculated automatically." }),
    num("enoxDays", "Enoxaparin days (at least 10; longer if the specialist decides)", { def: "10", min: 10, integer: true }),
    time("enoxTime", "Enoxaparin at"),
    date("enoxDate", "Enoxaparin on")
  ]; }
  function nextDayTick() { return { id: "finishNextDay", label: "Finished after midnight (next day)", type: "checkbox", required: false }; }
  function btlTick() { return { id: "btl", label: "Bilateral tubal ligation done", type: "checkbox", required: false }; }
  function btlFixed() { return { id: "btl", label: "Bilateral tubal ligation done", type: "checkbox", required: false, fixed: true, def: "yes" }; }

  function deptFindings(btl) {
    return [
      txt("peritoneal", "Peritoneal cavity", { def: "Normal" }),
      txt("lowerSegment", "Lower segment", { def: "Well formed" }),
      pick("engagement", "Engagement", L.engagement),
      txt("placentalSite", "Placental site", { def: "Upper segment" }),
      txt("placentalAbn", "Placental abnormality", { def: "NIL" }),
      txt("uterus", "Uterus", { def: "Normal" }),
      txt("tubes", "Fallopian tubes", { def: "Bilaterally normal" }),
      txt("ovaries", "Ovaries", { def: "Bilaterally normal" }),
      pick("liquor", "Liquor", L.liquor),
      txt("otherAbn", "Abnormalities of other structures", { def: "NIL" }),
      num("ebl", "Total blood loss (ml)", { unit: "ml" }),
      pick("urine", "Post-operative urine", L.urine)
    ];
  }
  var deptBaby = [
    pick("sex", "Delivered a baby", L.sex),
    num("bw", "Birth weight (g)", { unit: "g" }),
    num("apgar1", "Apgar score at 1 minute", { max: 10 }),
    num("apgar5", "Apgar score at 5 minutes", { max: 10 })
  ];

  function cotdsFindings(pe) {
    return [
      txt("peritoneal", "Peritoneal Cavity", { def: "No abnormalities seen." }),
      txt("lowerSegment", "Lower Segment", { def: "Well formed. Able to enter Uterovesical fold, and push bladder down." }),
      pick("engagement", "Engagement", L.engagementCotds),
      txt("placentalSite", "Placental Site", { def: "Upper Segment." }),
      txt("placentalAbn", "Placental Abnormality", { def: "NIL." }),
      txt("uterus", "Uterus", { def: "Normal." }),
      txt("tubes", "Fallopian Tubes", { def: "Normal bilaterally." }),
      txt("ovaries", "Ovaries", { def: "Normal." }),
      pick("liquor", "Liquor", ["Clear.", "Meconium stained.", "Blood stained."]),
      txt("otherAbn", "Abnormalities of other structures", { def: "No." }),
      pick("postopUrine", "Post-operative urine", L.yesNo),
      pick("bloodUrine", "Blood stained urine", L.yesNo),
      num("ebl", "Total Estimated Blood Loss (ml)", { unit: "ml" })
    ];
  }
  function cotdsProcedure(pe) {
    return [
      pick("anaesthesia", "Anaesthesia (written as \"under ...\")", L.anaesthesia, { def: "subarachnoid block" }),
      pick("delivery", "Baby delivered", L.delivery),
      pick("cordClamp", "Cord clamping", L.cordClamp),
      pick("firstLayer", "First layer of uterine closure", L.firstLayer, { def: "First layer of uterine incision closed with Novosyn - 1 (not locked)" })
    ];
  }
  function cotdsTimes(pe) {
    var a = [
      time("anaesTime", pe ? "TIME OF SA Block" : "TIME OF ANAESTHESIA"),
      time("incisionTime", "TIME OF SKIN INCISION"),
      time("deliveryTime", "TIME BABY DELIVERED")
    ];
    if (!pe) a.push(pick("sex", "Sex", L.sexCotds));
    a.push(num("apgar1", "Apgar at one minute", { max: 10 }));
    if (!pe) a.push(num("apgar5", "Apgar at five minutes", { max: 10 }));
    a.push(num("bw", "Birth weight (kg)", { unit: "kg", step: "0.001" }));
    a.push(txt("abgPh", "Arterial blood gas pH", { inputmode: "decimal" }));
    a.push(txt("abgBe", "Arterial blood gas base excess", { inputmode: "decimal" }));
    a.push(txt("abgHco3", "Arterial blood gas bicarbonate", { inputmode: "decimal" }));
    a.push(txt("abgPco2", "Arterial blood gas carbon dioxide partial pressure", { inputmode: "decimal" }));
    a.push(time("closedTime", "TIME SKIN CLOSED"));
    return a;
  }
  function cotdsClosure() {
    return [
      suture("utSuture", "Uterus suture (first and second layers)", "Novosyn - 1", ["#0 Vicryl", "#1 Vicryl", "Monocryl"]),
      suture("rectus", "Rectus sheath closed with", "Novosyn 1", ["#0 Vicryl", "#1 Vicryl", "PDS II", "#1 Looped PDS II"]),
      suture("subcut", "Subcutaneous layer closed with", "Novosyn 1", ["2-0 Vicryl"], ["Not closed"]),
      suture("skin", "Skin closed with", "Novosyn Quick - 3/0 GS60", ["3-0 Monocryl", "4-0 Monocryl", "Nylon", "Prolene", "Staples"])
    ];
  }
  function cotdsPlan(pe) {
    var a = [
      pick("transferTo", "1. Transfer out to", L.transferTo),
      time("reassessTime", "Re-assess patient at"),
      choice("rest", "Rest / ambulation", pe ? L.restOnly : L.restOrAmbulate),
      time("restTill", "Rest in bed till", { showIf: { field: "rest", index: 0 } }),
      choice("fbc", "Post-operative full blood count", L.fbc),
      time("fbcTime", "Full blood count at", { showIf: { field: "fbc", index: 1 } }),

      choice("sutures", "Sutures", L.sutureRemoval),
      date("stoDate", "Skin suture removal on", { showIf: { field: "sutures", index: 1 } }),
      choice("nextPreg", "Next pregnancy", L.nextPreg),
      btlTick()
    ];
    if (pe) {
      var wi = a.findIndex(function (f) { return f.id === "sutures"; });
      a.splice(wi, 0,
        num("matWeight", "Maternal weight (kg)", { unit: "kg", step: "any", inputmode: "decimal", hint: "Required. The enoxaparin dose is calculated automatically." }),
        num("enoxDays", "Enoxaparin days (at least 10; longer if the specialist decides)", { def: "10", min: 10, integer: true }),
        time("enoxTime", "Enoxaparin at"),
        date("enoxDate", "Enoxaparin on"));
    }
    return a;
  }
  function cotdsTeam() {
    return [
      txt("supervisor", "SUPERVISOR"),
      txt("surgeon", "SURGEON"),
      txt("assistants", "SURGEON's ASSISTANTS"),
      txt("scrub", "SCRUB NURSE"),
      txt("circulating", "CIRCULATING NURSE", { required: false }),
      txt("anaesthetist", "ANAESTHETIST"),
      txt("anaesAssist", "ANAESTHETIST's ASSISTANTS", { required: false }),
      txt("anaesNurse", "ANAESTHETIC NURSE", { required: false })
    ];
  }
  function cotdsHead(pe) {
    return [
      area("preop", "Pre-operative diagnosis"),
      area("postop", "Post-operative diagnosis"),
      txt("procedure", "PROCEDURE", { def: pe ? "Lower Segment Caesarean Section" : "Lower Segment Caesarean Section" }),
      date("opDate", "DATE OF PROCEDURE"),
      time("startTime", "TIME STARTED"),
      time("finishTime", "TIME FINISHED"), nextDayTick()
    ];
  }

  // Output helpers: a line is a string; {id} is replaced; {id|fmt} formats.
  var T = [];
  // Department "LSCS with Bilateral Tubal Ligation" template, post operative order 12 (verbatim).
  var HPE_LINE = "To trace HPE of right and left fallopian tube report";
  // Kanon-added BTL tracing line on templates whose source has none (VA 30 Dec 15:00: no acronyms).
  var HPE_ADDED = "To trace histopathology report of right and left fallopian tube";

  // ======================= Department: LSCS =======================
  var deptProc = [
    "Patient under {anaesthesiaDept}",
    "Abdomen cleaned and draped",
    "Pfannenstiel incision made",
    "Abdomen opened in layers",
    "Findings as noted",
    "Lower segment incision made, and baby delivered",
    "Placenta delivered",
    "Uterus closed in 2 layers{deptUtOut}"
  ];
  function deptLines(btl) {
    var lines = [
      "Name: {name}", "",
      "IC: {ic}", "",
      "RN: {rn}", "", "",
      btl ? "Preoperative diagnosis: {preop}" : "Preoperative diagnosis: {preop}",
      "Post operative diagnosis: {postop}",
      "Abdomen history: {abdomenOut}",
      btl ? "Operation: Lower Segment Caesarean Section + BTL" : "Operation: Lower Segment Caesarean Section", "",
      "Surgeon: {surgeon}",
      "Assistant: {assistant}",
      "Supervisor: {supervisor}",
      "Scrub nurse: {scrub}",
      "Anaesthetic medical officer / anaesthetist: {anaesthetist}", "",
      "Date: {opDate|date}",
      "Start time: {startTime|hhmm}H",
      "End time: {finishTime|hhmm}H{finishDateOut}", "",
      "i) Perioperative antibiotics: {antibiotic}", "",
      "ii) Operative findings:", "",
      "Peritoneal cavity: {peritoneal}",
      "Lower segment: {lowerSegment}",
      "Engagement: {engagement}",
      "Placental site: {placentalSite}",
      "Placental abnormality: {placentalAbn}",
      "Uterus: {uterus}",
      "Fallopian tubes: {tubes}",
      "Ovaries: {ovaries}",
      "Liquor: {liquor}",
      "Abnormalities of other structures: {otherAbn}", "",
      "Total blood loss: {ebl} ml",
      "Post op urine: {urine}", "",
      "OPERATIVE PROCEDURES",
      "------------------------------"
    ].concat(deptProc);
    if (btl) lines.push("Inspection of adnexa done", "Bilateral tubal ligation performed using modified Pomeroy method, bilateral fallopian tubes sent for HPE");
    lines = lines.concat([
      "Haemostasis secured",
      "Abdomen closed in layers",
      "Rectus sheath closed with {rectus}", { text: "Subcutaneous layer closed with {deptSubcut}", onlyIfSubcut: true },
      "Skin closed with {skin}", "",
      "TIME STARTED : {startTime|hhmm}hrs",
      "TIME FINISHED : {finishTime|hhmm}hrs{finishDateOut}",
      "TIME OF ANTIBIOTICS : {abxTime|hhmm}hrs",
      "TIME BABY DELIVERED : {deliveryTime|hhmm}hrs",
      "TIME SKIN CLOSED : {closedTime|hhmm}hrs", "",
      "Delivered a baby {sex}",
      "BW {bw} g",
      "APGAR score {apgar1} in 1 min, {apgar5} in 5 min", "",
      "POST OPERATIVE ORDERS",
      "------------------------------",
      "1. Transfer out to ward once stable",
      "2. Spinal care 6H",
      "3. Vital sign monitoring as per protocol",
      "4. KNBM with IVD 4 pint (2 pint NS, 2 pint D5%) / 24 hour",
      "5. IV Pitocin 40u in 1 pint NS / 6H",
      "6. Strict pad charting, to inform if > 1 pad soaked in < 1 hour",
      "7. For VTE scoring in ward, to start VTE prophylaxis 6H post op if no contraindication",
      "8. Analgesia as per anaes",
      "9. Keep CBD 12H post op with strict I/O charting",
      "10. Counsel for pap smear + contraception in the ward",
      "11. {woundOut}"
    ]);
    if (btl) lines.push({ text: "12. " + HPE_LINE, hpe: true, templateHpe: true });
    else lines.push("12. {nextPreg} next pregnancy");
    lines.push("13. For DVT Prophylaxis post-operatively [VTE Score: {vteScore}].");
    lines.push("14. {enoxLineOut}");
    if (!btl) lines.push({ text: "15. " + HPE_ADDED, hpe: true, onlyIfBtl: true });
    return lines;
  }
  function deptSections(btl) {
    var s = [
      { title: "Patient", fields: deptPatient },
      { title: "Abdomen history", fields: abdomenFields() },
      { title: "Diagnosis", fields: [
        txt("preop", "Preoperative diagnosis", { hint: btl ? "Template: G 00 P 00 @ 00 weeks, for bilateral tubal ligation" : "Template: G 00 P 00 @ 00 weeks" }),
        txt("postop", "Post operative diagnosis", { hint: btl ? "Template: Para 00 post lower segment caesarean section and bilateral tubal ligation" : "Template: Para 00 post lower segment caesarean section for 00" })
      ] },
      { title: "Team", fields: [txt("surgeon", "Surgeon"), txt("assistant", "Assistant"), txt("supervisor", "Supervisor"), txt("scrub", "Scrub nurse"), txt("anaesthetist", "Anaesthetic medical officer / anaesthetist")] },
      { title: "Date and time", fields: [date("opDate", "Date"), time("startTime", "Start time"), time("finishTime", "End time"), nextDayTick()] },
      { title: "Perioperative antibiotics", fields: [pick("antibiotic", "Perioperative antibiotics", L.antibiotic, { def: "IV Cefazolin 2g STAT" }), time("abxTime", "TIME OF ANTIBIOTICS (perioperative antibiotic time)", { hint: "Entered once. Used in the audit block." })] },
      { title: "Audit times and baby", note: "Second timing block: audit block. TIME STARTED, TIME FINISHED and the antibiotic time are repeated here.", fields: [time("deliveryTime", "TIME BABY DELIVERED"), time("closedTime", "TIME SKIN CLOSED")] },
      { title: "Anaesthesia", fields: [pick("anaesthesiaDept", "Anaesthesia (written as \"Patient under ...\")", L.anaesthesiaDept, { def: "spinal anaesthesia" })] },
      { title: "Operative findings", fields: deptFindings(btl) },
      { title: "Closure sutures", fields: [
        suture("utSuture", "Uterus suture", "", ["#0 Vicryl", "#1 Vicryl", "Monocryl"]),
        suture("rectus", "Rectus sheath closed with", "Novosyn 1", ["#0 Vicryl", "#1 Vicryl", "PDS II", "#1 Looped PDS II"]),
        suture("deptSubcut", "Subcutaneous layer closed with", "", ["Novosyn 1", "2-0 Vicryl", "Not closed"]),
        suture("skin", "Skin closed with", "Novosyn 3/0", ["3-0 Monocryl", "4-0 Monocryl", "Nylon", "Prolene", "Staples"])
      ] },
      { title: "Baby", fields: deptBaby }
    ];
    var po = [vteCalc()].concat(enoxFields());
    if (!btl) po = [choice("nextPreg", "12. Next pregnancy", L.nextPregDept)].concat(po, [btlTick()]);
    else po = po.concat([btlFixed()]);
    s.push({ title: "Post operative orders", fields: po });
    return s;
  }

  // ======================= COTDS =======================
  function cotdsLines(pe) {
    var lines = [
      "PATIENT's NAME  : {name}", "",
      "PATIENT's I/C NUMBER : {ic}", "",
      "REGISTRATION NUMBER : {rn}", "", "", "",
      "PRE-OP DIAGNOSIS : {preop}",
      "POST-OP DIAGNOSIS : {postop}",
      "ABDOMEN HISTORY : {abdomenOut}", "",
      "PROCEDURE  : {procedure}", "",
      "DATE OF PROCEDURE : {opDate|date}",
      "TIME STARTED  : {startTime|hhmm}hrs",
      "TIME FINISHED  : {finishTime|hhmm}hrs{finishDateOut}", "",
      "SUPERVISOR  : {supervisor}", "",
      "SURGEON   : {surgeon}", "",
      "SURGEON's ASSISTANTS : {assistants}", "",
      "SCRUB NURSE  : {scrub}", "",
      "CIRCULATING NURSE : {circulating}", "", "",
      "ANAESTHETIST   : {anaesthetist}", "",
      "ANAESTHETIST's ASSISTANTS : {anaesAssist}", "",
      "ANAESTHETIC NURSE  : {anaesNurse}", "", "",
      "PERIOPERATIVE PROCEDURES", "",
      "------------------------------------------------", "",
      pe ? "  i) Perioperative Antibiotics : {antibiotic} given at {abxTime|hhmm}hrs"
         : "  i) Perioperative Antibiotics : {antibiotic} given at {abxTime|hhmm}hrs", "", "", "",
      " ii) Operative Findings:", "",
      "Peritoneal Cavity: {peritoneal}",
      "Lower Segment: {lowerSegment}",
      "Engagement: {engagement}.",
      "Placental Site: {placentalSite}",
      "Placental Abnormality: {placentalAbn}",
      "Uterus: {uterus}",
      "Fallopian Tubes: {tubes}",
      "Ovaries: {ovaries}",
      "Liquor: {liquor}",
      "Abnormalities of other structures: {otherAbn}",
      "Post-operative urine: {postopUrine}",
      "Blood stained urine: {bloodUrine}.", "", "",
      "Total Estimated Blood Loss:  {ebl}ml", "", "",
      "OPERATIVE PROCEDURES", "",
      "-------------------------------------------------", "",
      "  i)Access: Pfannenstiel incision.", "", "",
      " ii)Procedure:", "",
      "Patient placed in supine position under {anaesthesia}.",
      "Surgical field cleaned with 2% Chlorhexidine Gluconate in 70% methylated spirit.",
      "Surgical field draped with sterile drapes.",
      (pe ? "Abdomen opened in layers using scalpel down to the rectus sheath in the midline, and blunt dissection." : "Abdomen opened in layers using scalpel down to the rectus sheath in the midline, then by blunt dissection."),
      "Low transverse uterine incision made 2cm below the UV peritoneal fold using a scalpel.",
      "Uterine incision extended using blunt dissection.",
      "{delivery}.",
      "{cordClamp}.",
      "Cord arterial blood gas, venous blood gas, and thyroid function test samples taken.",
      "Intravenous carbetocin 100mcg given by anaesthesiology.",
      "Placenta delivered.",
      "Initial haemostasis obtained with Green-Armytage Forceps.",
      "Endometrial cavity cleaned with swabs on Foerster sponge forceps.",
      "{firstLayer}",
      "Second layer closed using continuous suturing with Novosyn - 1.",
      "Inspection of adnexa done.", "", "",
      "Haemostasis ensured prior to closing abdomen.",
      "Abdomen closed in layers.", "",
      // Second timing block = audit block (VA). TIME STARTED and TIME FINISHED repeated here.
      "TIME STARTED : {startTime|hhmm}hrs",
      "TIME FINISHED : {finishTime|hhmm}hrs{finishDateOut}",
      "TIME OF ANTIBIOTICS : {abxTime|hhmm}hrs",
      pe ? "TIME OF SA Block  : {anaesTime|hhmm}hrs" : "TIME OF ANAESTHESIA : {anaesTime|hhmm}hrs",
      "TIME OF SKIN INCISION : {incisionTime|hhmm}hrs",
      pe ? "TIME BABY DELIVERED : {deliveryTime|hhmm}hrs (AS {apgar1} at one minute of life, BW: {bw}kg, ABG: pH {abgPh}, BE {abgBe}, HCO3 {abgHco3}, pCO2 {abgPco2})"
         : "TIME BABY DELIVERED : {deliveryTime|hhmm}hrs (Sex: {sex}, AS {apgar1} at one minute and {apgar5} at five minutes of life, BW: {bw}kg, ABG: pH {abgPh}, BE {abgBe}, HCO3 {abgHco3}, pCO2 {abgPco2})",
      "TIME SKIN CLOSED : {closedTime|hhmm}hrs", "",
      "Complications / Difficulties: {complications}", "", "",
      " iii) Closure of Incision:", "",
      "-Rectus sheath closed with {rectus}.",
      "-Subcutaneous layer closed with {subcutOut}.",
      "-Skin closed with {skin}.", "", "",
      "Plan:",
      "1. Transfer out to {transferTo}, when allowed discharge from OT by anaesthesiology.", "",
      pe ? "2. Strict vital signs monitoring / PE charting:" : "2. Strict vital signs monitoring:",
      "a. Every 15 minutes, then, if stable x 4;",
      "b. Every 30 minutes, then, if stable x 4;",
      "c. Every 60 minutes, then, if stable x 4;",
      "d. Every 4 hours.", ""
    ];
    var n = 3;
    if (pe) { lines.push("3. MgSo4 toxicity charting", "4. MgSo4 for 24 hrs"); n = 5; }
    lines = lines.concat([
      n + ". Please inform MO if:",
      "a. BP: >150/100 mmHg x2 (5 minutes apart); or BP <90/60mmHg x1",
      "b. HR: >100bpm x 2 (5 minutes apart), or HR <60 x 2 (5 minutes apart).",
      "c. T: >38.5ºC or <36ºC",
      "d. RR: >24",
      "e. SpO2: <95%",
      "f. Pain: ≥6", "",
      (n + 1) + ". Strict pad chart. Inform MO if increased PV bleeding please (more than 1 pad per hour).", "",
      (n + 2) + ". Re-assess patient at {reassessTime|hhmm}hrs. For IV oxytocin (40 units in 500ml NS) at 28 drops per minute if indicated.", "",
      (n + 3) + ". Analgesia as ordered by anaesthesiology:",
      "a. PO Paracetamol 1g QID for 5 days, or as ordered by anaesthesiology.",
      "b. PO Diclofenac 50mg TDS for 5 days or as ordered by anaesthesiology.",
      "c. IV Metoclopramide 10mg TDS, for 1 day.", "",
      (n + 4) + ". Allow orally, with progression to normal diet, as patient tolerates.", "",
      (n + 5) + ". {rest}", "",
      (n + 6) + ". Keep CBD till patient is ambulating to the toilet and back.", "",
      (n + 7) + ". {fbc}", "",
      (n + 8) + ". For DVT Prophylaxis post-operatively [VTE Score: {vteScore}]. Only start anti-coagulation if:",
      "a. No known bleeding disorder",
      "b. No post-partum haemorrhage",
      "c. PLT count >75 x109/l",
      "d. BP less than 200 mmHg systolic and 120mmHg diastolic.",
      "e. Patient has consented to receive anti-coagulation of choice.", ""
    ]);
    var m = n + 9;
    lines.push(m + ". {enoxLineOut}", ""); m++;
    lines.push(m + ". {woundOut}", "");
    lines.push((m + 1) + ". {nextPreg}");
    lines.push({ text: (m + 2) + ". " + HPE_ADDED, hpe: true, onlyIfBtl: true });
    return lines;
  }
  function cotdsSections(pe) {
    var plan = cotdsPlan(pe);
    if (!pe) {
      plan.splice(6, 0,
        num("matWeight", "Maternal weight (kg)", { unit: "kg", step: "any", inputmode: "decimal", hint: "Required. The enoxaparin dose is calculated automatically." }),
        num("enoxDays", "Enoxaparin days (at least 10; longer if the specialist decides)", { def: "10", min: 10, integer: true }),
        time("enoxTime", "Enoxaparin at", { }),
        date("enoxDate", "Enoxaparin on", { }));
    }
    return [
      { title: "Patient", fields: cotdsPatient },
      { title: "Abdomen history", fields: abdomenFields() },
      { title: "Diagnosis and procedure", fields: cotdsHead(pe) },
      { title: "Team", fields: cotdsTeam() },
      { title: "Perioperative antibiotics", fields: [pick("antibiotic", "Perioperative Antibiotics", L.antibiotic, { def: "IV Cefazolin 2g STAT" }), time("abxTime", "TIME OF ANTIBIOTICS (perioperative antibiotic time)", { hint: "Entered once. Used here and in the audit block." })] },
      { title: "Operative findings", fields: cotdsFindings(pe) },
      { title: "Procedure", fields: cotdsProcedure(pe) },
      { title: "Audit times and baby", note: "Second timing block: audit block. TIME STARTED, TIME FINISHED and the antibiotic time are repeated here.", fields: cotdsTimes(pe) },
      { title: "Complications and closure", fields: [txt("complications", "Complications / Difficulties", { def: pe ? "" : "Nil" })].concat(cotdsClosure()) },
      { title: "Venous thromboembolism risk score (KKM 2017)", fields: [vteCalc()] },
      { title: "Plan", fields: plan }
    ];
  }

  var TEMPLATES = [
    { id: "dept-lscs", group: "Department", name: "LSCS", displayName: "Lower segment caesarean section", source: "Department - 000000 OT Notes Templates / 01 Obstetrics / 000000 - 1 - LSCS", sections: deptSections(false), lines: deptLines(false) },
    { id: "dept-lscs-btl", btlAlways: true, group: "Department", name: "LSCS with Bilateral Tubal Ligation", displayName: "Lower segment caesarean section with bilateral tubal ligation", source: "Department - 000000 OT Notes Templates / 01 Obstetrics / 000000 - 1 - LSCS with Bilateral Tubal Ligation", sections: deptSections(true), lines: deptLines(true) },
    { id: "cotds-lscs", group: "COTDS", name: "LSCS", displayName: "Lower segment caesarean section", source: "COTDS Templates / VA / 000000 - COTDS Template - LSCS", sections: cotdsSections(false), lines: cotdsLines(false) },
    { id: "cotds-lscs-pe", group: "COTDS", name: "LSCS (Pre-eclampsia)", displayName: "Lower segment caesarean section (pre-eclampsia)", source: "COTDS Templates / VA / 000000 - COTDS Template - LSCS (Pre-eclampsia)", sections: cotdsSections(true), lines: cotdsLines(true) }
  ];

  // Salpingectomy: VA 30 Dec 14:55. Available on all four caesarean templates.
  L.salpSide = ["right", "left", "bilateral"];
  TEMPLATES.forEach(function (t) {
    t.sections.push({ title: "Salpingectomy", fields: [
      { id: "salp", label: "Salpingectomy done", type: "checkbox", required: false },
      pick("salpSide", "Salpingectomy side", L.salpSide, { showIf: { field: "salp", value: "yes" } })
    ] });
  });

  var API = { TEMPLATES: TEMPLATES, LISTS: L, DRUG_SOURCES: DRUG_SOURCES, SUTURE_CLASS: SUTURE_CLASS };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.OPNOTE_TEMPLATES = API;
})(typeof self !== "undefined" ? self : this);
