// Section 2: basic assistant-level caesarean education.
// Every point is taken from CS Training Manual v1.0 (/workspace/cs-training/src_v1.0/). The module is cited on each card.
(function (root) {
  var EDUCATION = [
    {
      title: "What the assistant does",
      cite: "Manual v1.0, Programme Overview 1.3 (Assisted tier) and Weekly Milestones, Week 1",
      points: [
        "Scrubbed first assistant: patient positioning, prep/draping, retraction, suction, fundal pressure, suture cutting, swab/instrument count awareness, and part-task closure (skin/sheath).",
        "Week 1 milestones: scrub, gown and glove cleanly; position 15° tilt, catheterise, prep and drape; retract cleanly with Doyen/Morris; steady fundal pressure; cut sutures safely; write accurate assisted op notes."
      ]
    },
    {
      title: "WHO Surgical Safety Checklist",
      cite: "Manual v1.0, Module 3.3",
      points: [
        "Sign In, before induction: 2 patient identifiers, signed consent, allergies, airway/aspiration risk, IV access and blood ready, fetal heart present.",
        "Time Out, before skin incision (full silent pause): team names/roles; confirm patient, procedure, urgency; confirm prophylactic antibiotic infused (drug/dose/time); 15° tilt, catheter draining, neonatal team ready, placental site/expected blood loss.",
        "Sign Out, before leaving OT: procedure confirmed, swab/needle/instrument counts 100% correct, specimens labelled, QBL recorded, post-op/ERAS/VTE handover.",
        "NEVER cut skin before a full silent WHO Time Out confirming antibiotic infusion, placental site, and neonatal readiness.",
        "NEVER ignore a discrepant swab or needle count: stop closing immediately, re-check abdomen/vagina/drapes/bins, and perform an on-table abdominal X-ray before leaving OT if unresolved."
      ]
    },
    {
      title: "Position, antibiotic and prep",
      cite: "Manual v1.0, Module 4.1–4.3",
      points: [
        "15° left lateral tilt: table tilt or right hip wedge displaces the gravid uterus off the IVC/aorta, preventing supine hypotension and fetal hypoxia.",
        "Antibiotic timing: single dose administered within 60 minutes before skin incision, fully infused before knife-to-skin.",
        "Check the Foley bag before draping: seeing clear urine draining confirms the bladder is empty, the balloon is not kinked, and gives your baseline colour before surgery starts.",
        "NEVER activate diathermy while alcohol skin prep is still wet or pooled — severe surgical fire hazard."
      ]
    },
    {
      title: "Retracting and delivering",
      cite: "Manual v1.0, Module 6, Steps 4 and 6",
      points: [
        "Place the Doyen retractor gently at the lower wound edge.",
        "Remove the Doyen retractor completely before inserting your hand to deliver the head.",
        "Delivery sequence: assistant applies steady fundal pressure.",
        "Coordinate steady transabdominal fundal pressure from your assistant; guide shoulders out gently (avoid brachial plexus stretch)."
      ]
    },
    {
      title: "Cutting sutures",
      cite: "Manual v1.0, Module 5, Pearl: Assistant's Suture-Cutting Discipline (Bonney Ch 3)",
      points: [
        "Cut with stationary scissors while watching the exact tip position. Practise cutting with your non-dominant hand so you never fumble instruments. Leave ~5 mm tails for braided ties and ~10 mm for monofilament PDS fascia knots."
      ]
    },
    {
      title: "Writing the op note",
      cite: "Manual v1.0, Module 11 and 11.1",
      points: [
        "Record all mandatory timestamps: decision time, time started (knife-to-skin), delivery time, time finished (skin closed), and prophylactic antibiotic time.",
        "Write it before leaving theatre: dictate or write the op note immediately after Sign Out while the exact QBL, suture gauges, timestamps, and any angle extensions are fresh — never batch op notes at the end of a busy call.",
        "NEVER omit a J-, T-, or classical uterine extension from the op note — future obstetricians rely on your note to decide VBAC safety.",
        "NEVER leave antibiotic time, start/finish time, or swab-count confirmation blank."
      ]
    }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = EDUCATION;
  else root.OPNOTE_EDUCATION = EDUCATION;
})(typeof self !== "undefined" ? self : this);
