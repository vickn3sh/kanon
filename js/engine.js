// Pure logic: validation, note generation, demo-mode flag. No DOM, no storage, no network.
(function (root) {
  var TAPI = (typeof module !== "undefined" && module.exports) ? require("./templates.js") : root.OPNOTE_TEMPLATES;
  var CFG = (typeof module !== "undefined" && module.exports) ? require("./config.js") : root.OPNOTE_CONFIG;
  var VTE = (typeof module !== "undefined" && module.exports) ? require("./vte.js") : root.OPNOTE_VTE;

  var DEMO_BANNER = "PRACTICE NOTE – DUMMY DATA – NOT FOR PATIENT RECORDS";
  var DEMO_NAME = "DEMO PATIENT";
  var DEMO_IC = "000000-00-0000";

  function templateById(id) {
    for (var i = 0; i < TAPI.TEMPLATES.length; i++) if (TAPI.TEMPLATES[i].id === id) return TAPI.TEMPLATES[i];
    return null;
  }

  function allFields(tpl) {
    var out = [];
    tpl.sections.forEach(function (s) { s.fields.forEach(function (f) { out.push(f); }); });
    return out;
  }

  // Fresh values for a template: template defaults only, never a previous patient.
  function blankValues(tpl) {
    var v = {};
    allFields(tpl).forEach(function (f) { v[f.id] = f.def !== undefined ? f.def : ""; });
    VTE.items().forEach(function (it) { v[VTE.key(it.id)] = it.locked ? "yes" : ""; });
    return v;
  }

  function localISO(d) {
    return String(d.getFullYear()).padStart(4, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function addDays(s, n) {
    var d = parseDate(s);
    if (!d) return "";
    return localISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  }
  function days0(score, values) {
    var minDays = VTE.minDays(score);
    var days = +values.enoxDays;
    if (!isFinite(days) || days < minDays) days = minDays;
    return days;
  }
  // Wound inspection: VA 30 Dec 15:04, basis TIME FINISHED and the finish date (STW).
  // Finish 07:00-16:00 inclusive: finish + 24 h. Otherwise the first 08:00 strictly more than 24 h after the finish.
  // Local date parts only.
  function woundInspection(values) {
    var d = parseDate(values.opDate);
    var ft = parseTime(values.finishTime);
    if (!d || ft === null) return null;
    var dayOffset = values.finishNextDay === "yes" ? 1 : 0;
    var finish = new Date(d.getFullYear(), d.getMonth(), d.getDate() + dayOffset, Math.floor(ft / 60), ft % 60);
    var plus = new Date(finish.getFullYear(), finish.getMonth(), finish.getDate() + 1, finish.getHours(), finish.getMinutes());
    var target;
    if (ft >= 7 * 60 && ft <= 16 * 60) target = plus;
    else {
      target = new Date(plus.getFullYear(), plus.getMonth(), plus.getDate(), 8, 0);
      if (!(target.getTime() > plus.getTime())) target = new Date(plus.getFullYear(), plus.getMonth(), plus.getDate() + 1, 8, 0);
    }
    var dd = String(target.getDate()).padStart(2, "0"), mm = String(target.getMonth() + 1).padStart(2, "0");
    var hh = String(target.getHours()).padStart(2, "0"), mi = String(target.getMinutes()).padStart(2, "0");
    return { date: dd + "/" + mm + "/" + target.getFullYear(), time: hh + ":" + mi };
  }
  function woundLine(values) {
    var w = woundInspection(values);
    return w ? "Wound inspection on " + w.date + " at " + w.time : "Wound inspection on";
  }

  function needsSTO(values) {
    var c = TAPI.SUTURE_CLASS[values.skin];
    return c === "non-absorbable" || c === "staples";
  }
  function stoRange(values) {
    if (!parseDate(values.opDate)) return "";
    return fmtDate(addDays(values.opDate, 12)) + " – " + fmtDate(addDays(values.opDate, 14));
  }
  function nonSpinalPE(tpl, values) {
    return tpl.id === "cotds-lscs-pe" && ["general anaesthesia", "epidural", "combined spinal-epidural"].indexOf(values.anaesthesia) >= 0;
  }
  function fieldLabel(tpl, f, values) {
    if (f.id === "anaesTime" && nonSpinalPE(tpl, values)) return "TIME OF ANAESTHESIA";
    return f.label;
  }
  function abdomenConflict(values) {
    var text = [values.preop || "", values.postop || ""].join(" \n ");
    if (values.abdomen === "Virgin abdomen") {
      // Remove explicit negated phrases before looking for previous caesarean or scar.
      var positive = text.replace(/\b(?:no|without|not)\s+(?:a\s+)?(?:previous\s+(?:lscs|cs|caesarean(?:s)?(?:\s+section)?|cesarean(?:s)?(?:\s+section)?)|scar(?:s)?|uterine\s+scar)\b/gi, " ");
      var m = positive.match(/\b(?:previous|prev\.?|prior)\s+(?:lscs|cs|caesarean(?:s)?|cesarean(?:s)?)\b|\bscars?\b/i);
      if (m) return "The diagnosis mentions \"" + m[0] + "\", but Abdomen history is \"Virgin abdomen\". Correct the diagnosis or the abdomen history.";
    }
    if (values.abdomen === "Previous caesarean section") {
      var p = text.match(/\b(?:primary|no\s+(?:uterine\s+)?scar(?:s)?)\b/i);
      if (p) return "The diagnosis mentions \"" + p[0] + "\", but Abdomen history is \"Previous caesarean section\". Correct the diagnosis or the abdomen history.";
    }
    return "";
  }

  // Next pregnancy: VA 30 Dec 14:54. Automatically determined by abdomen history.
  function nextPregnancy(tpl, values) {
    // VA 30 Dec 15:00: no acronyms in lines Kanon generates.
    if (values.abdomen === "Previous caesarean section") {
      return "For elective repeat caesarean section in next pregnancy";
    }
    if (values.abdomen === "Virgin abdomen") {
      if (tpl.id === "dept-lscs") return "Allow vaginal birth after caesarean in next pregnancy";
      if (tpl.id.indexOf("cotds") === 0) return "Allow Trial of Labour After Caesarean Section";
    }
    return "";
  }

  function salpLine(values) {
    if (values.salp !== "yes") return "";
    var side = ["right", "left", "bilateral"].indexOf(values.salpSide) >= 0 ? values.salpSide : "";
    return side ? "To trace histopathology report of " + side + " salpingectomy specimen; to call patient if result abnormal" : "";
  }

  function isVisible(f, values) {
    if (f.id === "nextPreg") return false;
    if ((f.id === "sutures" || f.id === "stoDate") && (needsSTO(values) || TAPI.SUTURE_CLASS[values.skin] === "absorbable")) return false;
    if (!f.showIf) return true;
    var ctl = values[f.showIf.field];
    if (f.showIf.value !== undefined) return ctl === f.showIf.value;
    return ctl === String(f.showIf.index);
  }

  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  // Dummy detection: the sample name or the all-zero sample IC turns demo mode on.
  function looksDummy(values) {
    var n = String(values.name || "").trim().toUpperCase();
    if (n === DEMO_NAME || /\b(DEMO|DUMMY|TEST PATIENT|SAMPLE)\b/.test(n)) return true;
    var ic = digits(values.ic);
    if (ic.length === 12 && /^0+$/.test(ic)) return true;
    return false;
  }

  // Demo flag. Only newPatient() clears it.
  function createSession() { return { demo: false }; }
  function loadSample(session) { session.demo = true; return session; }
  function noteEdit(session, values) { if (looksDummy(values)) session.demo = true; return session; }
  function newPatient(session) { session.demo = false; return session; }

  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  }
  function parseTime(s) {
    var m = /^(\d{2}):(\d{2})$/.exec(String(s || ""));
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  }
  function fmtDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : (s || ""); }
  function fmtTime(s) { return String(s || "").replace(":", ""); }

  function icProblem(ic) {
    var d = digits(ic);
    if (d.length !== 12) return "Identity card number must have 12 digits (year, month, day, then place of birth and serial digits).";
    var mm = +d.slice(2, 4), dd = +d.slice(4, 6);
    if (/^0+$/.test(d)) return null; // sample IC 000000-00-0000 (demo mode)
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return "The birth date digits of the identity card number are not a valid date. Check the identity card number against the wristband.";
    return null;
  }

  // validate(tpl, values, today) -> {errors:[{field,label,msg}], warnings:[...], missing:[labels]}
  function validate(tpl, values, today) {
    today = today || new Date();
    var errors = [], warnings = [];
    var fields = allFields(tpl);
    var byId = {};
    fields.forEach(function (f) { byId[f.id] = f; });

    fields.forEach(function (f) {
      if (!isVisible(f, values)) return;
      var v = values[f.id];
      var empty = v === undefined || v === null || String(v).trim() === "";
      if (f.required && empty) errors.push({ field: f.id, label: f.label, msg: f.label + " is missing." });
      if (!empty && f.type === "select" && f.options.indexOf(v) < 0)
        errors.push({ field: f.id, label: f.label, msg: f.label + ": \"" + v + "\" is not on the controlled list." });
      if (!empty && f.type === "choice" && f.options.indexOf(values["__choice_" + f.id]) < 0 && f.options.map(function (_, i) { return String(i); }).indexOf(String(v)) < 0)
        errors.push({ field: f.id, label: f.label, msg: f.label + " choice is not on the list." });
      if (!empty && f.type === "number" && !(isFinite(+v) && +v >= 0))
        errors.push({ field: f.id, label: f.label, msg: f.label + " must be a number." });
      if (!empty && f.type === "number" && f.integer && !/^\d+$/.test(String(v).trim()))
        errors.push({ field: f.id, label: f.label, msg: f.label + " must be a whole number." });
      if (!empty && f.type === "number" && f.min !== undefined && +v < f.min)
        errors.push({ field: f.id, label: f.label, msg: f.label + " must be " + f.min + " or more." });
      if (!empty && f.type === "number" && f.max !== undefined && +v > f.max)
        errors.push({ field: f.id, label: f.label, msg: f.label + " cannot be more than " + f.max + "." });
      if (!empty && f.type === "date" && !parseDate(v))
        errors.push({ field: f.id, label: f.label, msg: f.label + " is not a valid date." });
      if (!empty && f.type === "time" && parseTime(v) === null)
        errors.push({ field: f.id, label: f.label, msg: f.label + " is not a valid time." });
    });

    if (values.ic && String(values.ic).trim() !== "" && (!values.idType || values.idType === "IC")) {
      var p = icProblem(values.ic);
      if (p) errors.push({ field: "ic", label: byId.ic.label, msg: p });
    }

    // Operation date
    var od = parseDate(values.opDate);
    if (od) {
      var t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      if (od > t0) errors.push({ field: "opDate", label: byId.opDate.label, msg: byId.opDate.label + " is in the future." });
      else if (od.getFullYear() !== today.getFullYear())
        warnings.push({ field: "opDate", label: byId.opDate.label, msg: byId.opDate.label + " is in " + od.getFullYear() + ", not " + today.getFullYear() + ". Check the year." });
      if ((t0 - od) / 86400000 > 31)
        warnings.push({ field: "opDate", label: byId.opDate.label, msg: byId.opDate.label + " is more than 31 days ago. Check the date." });
    }

    // Other dates: not before the operation date (warnings), valid already checked
    ["stoDate", "enoxDate"].forEach(function (id) {
      if (!byId[id]) return;
      var f = byId[id];
      if (!isVisible(f, values)) return;
      var d = parseDate(values[id]);
      if (d && od && d < od) errors.push({ field: id, label: f.label, msg: f.label + " is before the operation date." });
    });

    // Times
    var st = parseTime(values.startTime), ft = parseTime(values.finishTime);
    if (st !== null && ft !== null) {
      if (values.finishNextDay === "yes") {
        // Finish is on the next day: allowed only if it is still within 24 hours of the start.
        if (ft >= st) errors.push({ field: "finishNextDay", label: "Finished after midnight (next day)", msg: byId.finishTime.label + " is not earlier than " + byId.startTime.label + ", so it is not after midnight. Untick next day or check the times." });
      } else if (ft <= st) {
        errors.push({ field: "finishTime", label: byId.finishTime.label, msg: byId.finishTime.label + " must be after " + byId.startTime.label + ". If the operation passed midnight, tick \"Finished after midnight (next day)\"." });
      }
    }
    var minimum = VTE.minDays(VTE.score(values).total);
    if (byId.enoxDays && values.enoxDays !== undefined && String(values.enoxDays).trim() !== "" && +values.enoxDays < minimum)
      errors.push({ field: "enoxDays", label: byId.enoxDays.label, msg: "Enoxaparin duration cannot be under " + minimum + " days for this venous thromboembolism risk score." });
    if (byId.matWeight && values.matWeight !== undefined && values.matWeight !== null && String(values.matWeight).trim() !== "" && VTE.weight(values.matWeight) === null)
      errors.push({ field: "matWeight", label: byId.matWeight.label, msg: byId.matWeight.label + " must be a number greater than 0 and no more than " + VTE.MAX_WEIGHT + " kg." });
    if (values.salp === "yes" && (tpl.btlAlways || values.btl === "yes") && ["right", "left", "bilateral"].indexOf(values.salpSide) >= 0)
      warnings.push({ field: "salpSide", label: "Salpingectomy side", msg: "Both bilateral tubal ligation and salpingectomy are ticked for the same side (" + values.salpSide + "). Check that both procedures were done." });
    var conflict = abdomenConflict(values);
    if (conflict) errors.push({ field: "abdomen", label: "Abdomen history", msg: conflict });
    errors.concat(warnings).forEach(function (e) {
      if (e.field === "anaesTime" && nonSpinalPE(tpl, values)) {
        e.label = "TIME OF ANAESTHESIA";
        e.msg = e.msg.replace("TIME OF SA Block", "TIME OF ANAESTHESIA");
      }
    });
    if (VTE.score(values).total >= 2 && values.vte_bmiHigh === "yes" && values.vte_bmiMid === "yes")
      errors.push({ field: "vteCalc", label: "Venous thromboembolism risk score", msg: "Tick only one obesity row." });

    if (byId.abxTime) {
      var at = parseTime(values.abxTime);
      if (at !== null && st !== null) {
        if (at > st) warnings.push({ field: "abxTime", label: byId.abxTime.label, msg: "Antibiotic time is after TIME STARTED. Prophylaxis is normally given before skin incision. Check the time." });
        else if (st - at > 60) warnings.push({ field: "abxTime", label: byId.abxTime.label, msg: "Antibiotic time is more than 60 minutes before TIME STARTED. Check the time." });
      }
      var order = [["anaesTime", "incisionTime"], ["incisionTime", "deliveryTime"], ["deliveryTime", "closedTime"]];
      order.forEach(function (pair) {
        var a = parseTime(values[pair[0]]), b = parseTime(values[pair[1]]);
        if (a !== null && b !== null && b < a)
          warnings.push({ field: pair[1], label: byId[pair[1]].label, msg: byId[pair[1]].label + " is before " + byId[pair[0]].label + ". Check the times." });
      });
      var ct = parseTime(values.closedTime);
      if (ct !== null && ft !== null && ct > ft)
        warnings.push({ field: "closedTime", label: byId.closedTime.label, msg: "TIME SKIN CLOSED is after TIME FINISHED. Check the times." });
      var it = parseTime(values.incisionTime);
      if (it !== null && st !== null && it < st)
        warnings.push({ field: "incisionTime", label: byId.incisionTime.label, msg: "TIME OF SKIN INCISION is before TIME STARTED. Check the times." });
    }

    return { ok: errors.length === 0, errors: errors, warnings: warnings, missing: errors.filter(function (e) { return / is missing\.$/.test(e.msg); }).map(function (e) { return e.label; }) };
  }

  // Resolve choice fields into output text.
  function resolveChoices(tpl, values) {
    var v = Object.assign({}, values);
    allFields(tpl).forEach(function (f) {
      if (f.type !== "choice") return;
      var idx = parseInt(values[f.id], 10);
      var opt = f.options[idx];
      if (opt === undefined) { v[f.id] = ""; return; }
      v[f.id] = opt.replace(/\{(\w+)(?:\|(\w+))?\}/g, function (_, k) {
        var val = values[k] || "";
        var kf = allFields(tpl).filter(function (x) { return x.id === k; })[0];
        if (kf && kf.type === "date") return fmtDate(val);
        if (kf && kf.type === "time") return fmtTime(val);
        return val;
      });
    });
    if (v.subcut !== undefined) v.subcutOut = v.subcut === "Not closed" ? "" : v.subcut;
    return v;
  }

  function renderLines(tpl, values, demo) {
    var v = resolveChoices(tpl, values);
    v.__enox = values.enox;
    v.abdomenOut = values.abdomen ? (values.abdomen === "Previous caesarean section" ? values.abdomen + " (" + (values.prevCS || "") + ")" : values.abdomen) : "";
    var btlDone = tpl.btlAlways || values.btl === "yes";
    var score = VTE.score(values).total;
    v.vteScore = String(score);
    var dose = VTE.dose(values.matWeight);
    v.enoxDoseOut = dose ? dose.text : "";
    // VA 30 Dec 15:00: "Enoxaparin [dose] mg subcutaneously daily for [10 days / 3 weeks]".
    var planDays = days0(score, values);
    v.enoxLineOut = dose ? "Enoxaparin " + dose.mg + " mg subcutaneously daily for " + (planDays === 21 ? "3 weeks" : planDays + " days") : "";
    if (dose && score >= 4) v.enoxLineOut += " (specialist to decide)";
    var enteredW = values.matWeight === undefined || values.matWeight === null ? "" : String(values.matWeight).trim();
    v.enoxWeightOut = dose ? "weight " + dose.kg + " kg" + (String(dose.kg) !== enteredW ? " (entered " + enteredW + ")" : "") + (demo && enteredW === "66.6" ? ", DUMMY" : "") : "";
    var minDays = VTE.minDays(score);
    var days = +values.enoxDays;
    if (!isFinite(days) || days < minDays) days = minDays;
    v.enoxDaysOut = days === 21 ? "3 weeks (21 days)" : String(days) + " days";
    if (score >= 4) v.enoxDaysOut += " (specialist to decide)";
    v.deptUtOut = values.utSuture ? " with " + values.utSuture : "";
    if (values.idType === "Passport" || values.idType === "Other ID") v.ic = String(values.ic || "") + " (" + values.idType + ")";
    v.finishDateOut = "";
    if (values.finishNextDay === "yes") {
      var od = parseDate(values.opDate);
      if (od) { var nd = new Date(od.getFullYear(), od.getMonth(), od.getDate() + 1); v.finishDateOut = " (" + fmtDate(nd.getFullYear() + "-" + String(nd.getMonth() + 1).padStart(2, "0") + "-" + String(nd.getDate()).padStart(2, "0")) + ")"; }
    }
    var lines = tpl.lines.filter(function (line) {
      if (typeof line === "object" && line.onlyIfBtl && !btlDone) return false;
      if (typeof line === "object" && line.onlyIfSubcut && !values.deptSubcut) return false;
      return true;
    }).map(function (line) { return typeof line === "object" ? line.text : line; });
    if (nonSpinalPE(tpl, values)) {
      lines = lines.map(function (line) { return line.indexOf("TIME OF SA Block") === 0 ? line.replace("TIME OF SA Block  :", "TIME OF ANAESTHESIA :") : line; });
    }
    if (tpl.id.indexOf("dept") === 0 && values.anaesthesiaDept === "general anaesthesia") {
      lines = lines.filter(function (line) { return line !== "2. Spinal care 6H"; });
    }
    if (tpl.id.indexOf("cotds") === 0) {
      var first = "{firstLayer}";
      if (values.utSuture) {
        v.firstLayer = String(v.firstLayer || "").replace("Novosyn - 1", values.utSuture);
      }
      v.utSecond = values.utSuture || "Novosyn - 1";
      lines = lines.map(function (line) {
        if (line === "Second layer closed using continuous suturing with Novosyn - 1.") return "Second layer closed using continuous suturing with {utSecond}.";
        return line;
      });
    }
    var autoSTO = needsSTO(values);
    var skinAbsorbable = TAPI.SUTURE_CLASS[values.skin] === "absorbable";
    var rendered = lines.map(function (line) {
      return line.replace(/\{(\w+)(?:\|(\w+))?\}/g, function (_, k, fmt) {
        var val = v[k] === undefined || v[k] === null ? "" : String(v[k]);
        if (fmt === "date") return fmtDate(val);
        if (fmt === "hhmm") return fmtTime(val);
        return val;
      });
    });
    var out = [];
    rendered.forEach(function (line, i) {
      var original = lines[i];
      var wound = original.indexOf("{woundOut}") >= 0;
      if (wound) {
        var deptWound = tpl.id.indexOf("dept") === 0;
        var wl = (deptWound ? "11. " : original.slice(0, original.indexOf("{woundOut}"))) + woundLine(values);
        // Department source text ends ", no need STO". Keep that part only when no removal line follows.
        if (deptWound && !autoSTO) wl += ", no need STO";
        out.push(wl);
        if (autoSTO) out.push("Removal of skin sutures on day 12–14 (" + stoRange(values) + ")");
        return;
      }
      if (original.indexOf("{nextPreg}") >= 0) {
        var next = nextPregnancy(tpl, values);
        var prefix = original.slice(0, original.indexOf("{nextPreg}"));
        out.push(prefix + next);
        return;
      }
      out.push(line);
    });
    if (tpl.id === "dept-lscs-btl" && values.abdomen === "Previous caesarean section") {
      out.push("15. " + nextPregnancy(tpl, values));
    }
    if (salpLine(values)) {
      var planStart = out.findIndex(function (l) { return l === "POST OPERATIVE ORDERS" || l === "Plan:"; });
      var last = 0;
      out.slice(Math.max(planStart, 0)).forEach(function (l) {
        var m = /^(\d+)\.\s/.exec(l);
        if (m) last = Math.max(last, +m[1]);
      });
      out.push((last + 1) + ". " + salpLine(values));
    }
    return out;
  }

  // Build the note. demo=true wraps it with the banner at top AND bottom.
  function buildNote(tpl, values, demo) {
    var body = renderLines(tpl, values, demo);
    if (demo) return [DEMO_BANNER, ""].concat(body, ["", DEMO_BANNER]);
    return body;
  }

  function noteText(tpl, values, demo) { return buildNote(tpl, values, demo).join("\n"); }

  // Sample data, obviously fake. Loading it always turns demo mode on.
  function sampleValues(tpl) {
    var v = blankValues(tpl);
    var common = {
      name: DEMO_NAME, ic: DEMO_IC, rn: "DEMO-RN-0000",
      opDate: "", startTime: "09:10", finishTime: "09:55"
    };
    Object.keys(common).forEach(function (k) { if (k in v) v[k] = common[k]; });
    var extra = {
      surgeon: "DEMO SURGEON", assistant: "DEMO ASSISTANT", assistants: "DEMO ASSISTANT",
      supervisor: "DEMO SUPERVISOR", scrub: "DEMO SCRUB NURSE", circulating: "DEMO CIRCULATING NURSE",
      anaesthetist: "DEMO ANAESTHETIST", anaesAssist: "", anaesNurse: "",
      antibiotic: "IV Cefazolin 2g STAT", engagement: "Not engaged", liquor: tpl.id.indexOf("cotds") === 0 ? "Clear." : "Clear",
      urine: "Clear", sex: tpl.id.indexOf("cotds") === 0 ? "Female" : "girl", bw: tpl.id.indexOf("cotds") === 0 ? "3.10" : "3100",
      apgar1: "9", apgar5: "10", ebl: "400", postopUrine: "Yes", bloodUrine: "No",
      anaesthesia: "subarachnoid block", delivery: "Baby delivered (Forceps used)", cordClamp: "Cord clamping delayed by 1 minute",
      firstLayer: "First layer of uterine incision closed with Novosyn - 1 (not locked)",
      abxTime: "09:00", anaesTime: "08:50", incisionTime: "09:10", deliveryTime: "09:15", closedTime: "09:55",
      abgPh: "7.30", abgBe: "-2", abgHco3: "22", abgPco2: "45",
      complications: "Nil", matWeight: "66.6", enoxDays: "10", enoxTime: "00:00",
      transferTo: "ward", reassessTime: "16:00", rest: "0", restTill: "15:00", fbc: "0", vte: "2",
      sutures: "0", nextPreg: "0", woundTime: "10:00"
    };
    if ("abdomen" in v) {
      v.abdomen = tpl.id === "dept-lscs-btl" ? "Virgin abdomen" : "Previous caesarean section";
      v.prevCS = tpl.id === "dept-lscs-btl" ? "" : "1";
    }
    if (tpl.id === "dept-lscs-btl") {
      extra.preop = "G 2 P 1 @ 38 weeks, for bilateral tubal ligation (DEMO)";
      extra.postop = "Para 2 post LSCS and bilateral tubal ligation (DEMO)";
    } else {
      extra.preop = "G 2 P 1 @ 39 weeks, for elective LSCS for previous LSCS (DEMO)";
      extra.postop = "Para 2 post LSCS for previous LSCS (DEMO)";
    }
    Object.keys(extra).forEach(function (k) { if (k in v) v[k] = extra[k]; });
    return v;
  }

  var API = {
    DEMO_BANNER: DEMO_BANNER, DEMO_NAME: DEMO_NAME, DEMO_IC: DEMO_IC,
    templateById: templateById, allFields: allFields, blankValues: blankValues, isVisible: isVisible,
    looksDummy: looksDummy, createSession: createSession, loadSample: loadSample, noteEdit: noteEdit, newPatient: newPatient,
    validate: validate, renderLines: renderLines, buildNote: buildNote, noteText: noteText, sampleValues: sampleValues,
    salpLine: salpLine, woundInspection: woundInspection, woundLine: woundLine, planDays: days0, nextPregnancy: nextPregnancy, SUTURE_CLASS: TAPI.SUTURE_CLASS, needsSTO: needsSTO, stoRange: stoRange, fieldLabel: fieldLabel, abdomenConflict: abdomenConflict,
    VTE: VTE, fmtDate: fmtDate, fmtTime: fmtTime, icProblem: icProblem, parseDate: parseDate, parseTime: parseTime
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.OPNOTE_ENGINE = API;
})(typeof self !== "undefined" ? self : this);
