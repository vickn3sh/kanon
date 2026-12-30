
// VTE score: KKM 2017 "VTE Risk Assessment in Pregnancy and Puerperium".
// Factors, points and recommendation text copied from the KKM 2017 form and card images
// (/workspace/handoffs/kanon/). Do not add factors, points or wording that are not on those images.
(function (root) {
  var VTE = {
    SOURCE: "KKM 2017 VTE Risk Assessment in Pregnancy and Puerperium",
    GROUPS: [
      { title: "Pre-existing Risk Factors", items: [
        { id: "prevVTE", label: "Previous VTE", points: 4 },
        { id: "highThromb", label: "High risk thrombophilia (anti thrombin, protein C, protein S deficiency)", points: 3 },
        { id: "comorbid", label: "Medical comorbidities (malignancies, cardiac failure, active SLE, IVDU/ TB, nephrotic syndrome, DM with nephropathy, thalassemia major or intermedia post splenectomy)", points: 3 },
        { id: "bmiHigh", label: "Obesity - BMI ≥ 40kg/m2", points: 2, group: "bmi" },
        { id: "bmiMid", label: "Obesity - BMI 30-39kg/m2", points: 1, group: "bmi" },
        { id: "fhxVTE", label: "Family history of VTE", points: 1 },
        { id: "lowThromb", label: "Low risk thrombophilia (Factor V Leiden, High FVIII)", points: 1 },
        { id: "smoker", label: "Current smoker (≥ 10 /day)", points: 1 }
      ] },
      { title: "Obstetric Risk Factors", items: [
        { id: "cs", label: "All caesarean sections", points: 2, locked: true },
        { id: "pet", label: "Pre-eclampsia", points: 1 },
        { id: "ivf", label: "IVF (1st trimester only)", points: 1 },
        { id: "midcavity", label: "Mid cavity/ Rotational instrumental delivery", points: 1 },
        { id: "pph", label: "PPH (≥ 1000mls) or require blood transfusion", points: 1 },
        { id: "stillbirth", label: "Stillbirth (current)", points: 1 },
        { id: "prolonged", label: "Prolonged labour (> 24 hours)", points: 1 }
      ] },
      { title: "Transient Risk Factors", items: [
        { id: "surgical", label: "Surgical procedures (excluding episiotomy, 1st & 2nd degree perineal repair and ERPOC)", points: 4, star: true },
        { id: "hyperemesis", label: "Hyperemesis gravidarum/ OHSS", points: 4, star: true },
        { id: "infection", label: "Systemic infection/ infection requiring IV antibiotics", points: 1 },
        { id: "immobility", label: "Immobility/ dehydration", points: 1 },
        { id: "admission3", label: "Admission beyond 3 days", points: 1 },
        { id: "travel", label: "Non-stop long distance travel (> 4Hrs)", points: 1 }
      ] }
    ],
    FOOTNOTE: "* Thromboprophylaxis cover is advised until the patient has sufficiently recovered from surgery or her signs and symptoms of hyperemesis gravidarum or OHSS.",
    POSTNATAL: [
      { score: "2", text: "Consider prophylaxis for 10 days" },
      { score: "≥ 2", text: "Consider prophylaxis for 10 days or longer, specialist to decide" }
    ],
    COUNSELLING: "All antenatal and postnatal patients, even those considered low risk should be counselled on VTE prevention and recognition of VTE signs & symptoms.",
    MIN_DAYS: 10
  };

  VTE.items = function () {
    var out = [];
    VTE.GROUPS.forEach(function (g) { g.items.forEach(function (it) { out.push(it); }); });
    return out;
  };
  VTE.key = function (id) { return "vte_" + id; };

  // Ticks: locked items always count. BMI rows are exclusive.
  VTE.score = function (values) {
    var total = 0, picked = [];
    VTE.items().forEach(function (it) {
      var on = it.locked || values[VTE.key(it.id)] === "yes";
      if (on) { total += it.points; picked.push(it); }
    });
    return { total: total, picked: picked };
  };

  // Postnatal recommendation for a total. CS is always at least 2.
  VTE.recommendation = function (total) {
    if (total === 2) return VTE.POSTNATAL[0];
    if (total > 2) return VTE.POSTNATAL[1];
    return null;
  };

  VTE.recommendations = function (total) {
    var out = [];
    if (total === 2) out.push(VTE.POSTNATAL[0]);
    if (total >= 2) out.push(VTE.POSTNATAL[1]);
    return out;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = VTE;
  else root.OPNOTE_VTE = VTE;
})(typeof self !== "undefined" ? self : this);
