// UI. Holds form state in memory only. No browser storage, cookies or network.
(function () {
  "use strict";
  var PAGES = window.OPNOTE_PAGES, CFG = window.OPNOTE_CONFIG, TAPI = window.OPNOTE_TEMPLATES, E = window.OPNOTE_ENGINE, VTE = window.OPNOTE_VTE;
  var $ = function (id) { return document.getElementById(id); };

  var session = E.createSession();
  var defaultTemplate = TAPI.TEMPLATES.filter(function (t) { return t.id === "cotds-lscs"; })[0];
  var tpl = defaultTemplate;
  var values = E.blankValues(tpl);
  var lastNote = null; // { text, demo }

  document.title = CFG.APP_NAME;
  $("appName").textContent = CFG.APP_NAME;
  $("appVer").textContent = CFG.APP_VERSION;
  $("footer").textContent = CFG.FOOTER;
  $("printFooter").textContent = CFG.FOOTER;

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // ---------- template picker ----------
  var sel = $("tplSelect");
  var groups = {};
  TAPI.TEMPLATES.forEach(function (t) {
    if (!groups[t.group]) { groups[t.group] = el("optgroup", { label: t.group }); sel.appendChild(groups[t.group]); }
    groups[t.group].appendChild(el("option", { value: t.id }, t.group + " – " + (t.displayName || t.name)));
  });

  // ---------- form ----------
  function control(f) {
    var wrap = el("div", { class: "field", id: "fld_" + f.id, "data-field": f.id });
    var id = "in_" + f.id;
    if (f.type === "vte") return vteControl(f);
    if (f.type === "checkbox") {
      var cl = el("label", { class: "choice" });
      var cb = el("input", { type: "checkbox", id: id, autocomplete: "off", "data-input": f.id });
      cb.checked = f.fixed ? true : values[f.id] === "yes";
      if (f.fixed) { cb.disabled = true; values[f.id] = "yes"; }
      cb.addEventListener("change", function () { setValue(f.id, cb.checked ? "yes" : ""); refreshVisibility(); invalidate(); updateHpeLock(); updateVte(); });
      cl.appendChild(cb);
      cl.appendChild(el("span", null, f.label + (f.fixed ? " (this template is lower segment caesarean section with bilateral tubal ligation)" : "")));
      wrap.appendChild(cl);
      if (f.id === "btl") {
        var lk = el("p", { class: "hint hpe-lock", id: "hpeLock" });
        wrap.appendChild(lk);
      }
      return wrap;
    }
    if (f.type === "choice") {
      wrap.appendChild(el("span", { class: "lbl", id: id + "_lbl" }, f.label + (f.required ? "" : " (optional)")));
      var box = el("div", { class: "choices", role: "radiogroup", "aria-labelledby": id + "_lbl" });
      f.options.forEach(function (opt, i) {
        var lab = el("label", { class: "choice" });
        var inp = el("input", { type: "radio", name: f.id, value: String(i), autocomplete: "off" });
        if (String(values[f.id]) === String(i)) inp.checked = true;
        inp.addEventListener("change", function () { setValue(f.id, String(i)); refreshVisibility(); invalidate(); });
        lab.appendChild(inp);
        lab.appendChild(el("span", null, displayOption(opt).replace(/\{(\w+)(?:\|\w+)?\}/g, "…")));
        box.appendChild(lab);
      });
      wrap.appendChild(box);
      return wrap;
    }
    var lab2 = el("label", { class: "lbl", for: id }, f.label + (f.required ? "" : " (optional)"));
    wrap.appendChild(lab2);
    if (f.hint) wrap.appendChild(el("span", { class: "hint" }, f.hint));
    var input;
    if (f.type === "select") {
      input = el("select", { id: id, autocomplete: "off" });
      input.appendChild(el("option", { value: "" }, f.emptyLabel || "Choose…"));
      f.options.forEach(function (o) {
        input.appendChild(el("option", { value: o }, displayOption(o)));
      });
      input.value = values[f.id] || "";
    } else if (f.type === "textarea") {
      input = el("textarea", { id: id, autocomplete: "off", autocapitalize: "sentences", spellcheck: "false" });
      input.value = values[f.id] || "";
    } else {
      var type = f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "time" ? "time" : "text";
      input = el("input", { id: id, type: type, autocomplete: "off", spellcheck: "false" });
      if (f.inputmode) input.setAttribute("inputmode", f.inputmode);
      if (f.type === "number") { input.setAttribute("min", "0"); input.setAttribute("step", f.step || "1"); }
      input.value = values[f.id] || "";
    }
    input.setAttribute("data-input", f.id);
    if (f.locked) { input.setAttribute("readonly", "readonly"); input.setAttribute("aria-readonly", "true"); input.setAttribute("tabindex", "-1"); input.classList.add("locked"); }
    if (f.digitsOnly) input.setAttribute("pattern", "[0-9]*");
    var ev = (f.type === "select" || f.type === "date" || f.type === "time") ? "change" : "input";
    input.addEventListener(ev, function () { setValue(f.id, input.value); refreshVisibility(); invalidate(); updateVte(); });
    if (ev !== "change") input.addEventListener("change", function () { setValue(f.id, input.value); invalidate(); });
    if (f.unit) {
      var wu = el("div", { class: "with-unit" });
      wu.appendChild(input);
      wu.appendChild(el("span", { class: "unit" }, f.unit));
      wrap.appendChild(wu);
    } else wrap.appendChild(input);
    if (f.id === "finishTime") wrap.appendChild(el("p", { class: "hint", id: "finishDateHint", "aria-live": "polite" }));
    if (f.id === "enoxTime") wrap.appendChild(el("p", { class: "hint", id: "enoxStartHint", "aria-live": "polite" }));
    if (f.id === "abdomen") wrap.appendChild(el("p", { class: "hint", id: "nextPregLocked", "aria-live": "polite" }));
    if (f.id === "matWeight") wrap.appendChild(el("p", { class: "dose-result", id: "enoxDoseResult", "aria-live": "polite" }));
    if (f.id === "skin") wrap.appendChild(el("p", { class: "sto-chip", id: "stoChip", "aria-live": "polite" }));
    return wrap;
  }

  function vteControl(f) {
    var wrap = el("div", { class: "field vte", id: "fld_" + f.id, "data-field": f.id });
    wrap.appendChild(el("p", { class: "src" }, VTE.SOURCE + ". Tick every risk factor that applies."));
    VTE.GROUPS.forEach(function (g) {
      var box = el("fieldset", { class: "vte-group" });
      box.appendChild(el("legend", null, g.title));
      g.items.forEach(function (it) {
        var key = VTE.key(it.id);
        var lab = el("label", { class: "choice vte-item" });
        var cb = el("input", { type: "checkbox", id: "in_" + key, autocomplete: "off", "data-input": key, "data-vte": it.id });
        cb.checked = it.locked ? true : values[key] === "yes";
        if (it.locked) { cb.disabled = true; values[key] = "yes"; }
        cb.addEventListener("change", function () {
          var before = VTE.minDays(VTE.score(values).total);
          setValue(key, cb.checked ? "yes" : "");
          if (cb.checked && it.group === "bmi") {
            VTE.items().forEach(function (o) {
              if (o.group === "bmi" && o.id !== it.id) {
                setValue(VTE.key(o.id), "");
                var other = $("in_" + VTE.key(o.id));
                if (other) other.checked = false;
              }
            });
          }
          var after = VTE.minDays(VTE.score(values).total);
          var current = +values.enoxDays;
          if (!values.enoxDays || current === before || current < after) values.enoxDays = String(after);
          var daysInput = $("in_enoxDays");
          if (daysInput) { daysInput.value = values.enoxDays; daysInput.setAttribute("min", String(after)); }
          invalidate();
          refreshVisibility();
          updateVte();
        });
        lab.appendChild(cb);
        lab.appendChild(el("span", { class: "vte-label" }, it.label + (it.star ? " *" : "") + (it.locked ? " (always counted for caesarean section)" : "")));
        lab.appendChild(el("span", { class: "vte-pts" }, String(it.points)));
        box.appendChild(lab);
      });
      wrap.appendChild(box);
    });
    wrap.appendChild(el("p", { class: "hint" }, VTE.FOOTNOTE));
    var res = el("div", { class: "vte-result", id: "vteResult", "aria-live": "polite" });
    wrap.appendChild(res);
    return wrap;
  }

  function updateVte() {
    var res = $("vteResult");
    if (!res) return;
    res.textContent = "";
    var sc = VTE.score(values);
    var total = el("p", { class: "vte-total" });
    total.appendChild(el("span", null, "Total score"));
    total.appendChild(el("strong", null, String(sc.total)));
    res.appendChild(total);
    // VA's rule, shown prominently; the same dose and duration drive the plan line.
    var head = el("div", { class: "vte-plan", id: "vtePlanHeadline" });
    var dose = VTE.dose(values.matWeight);
    var days = E.planDays(sc.total, values);
    var dur = days === 21 ? "3 weeks" : days + " days";
    if (dose) {
      head.appendChild(el("p", { class: "vte-plan-head" }, "Enoxaparin " + dose.mg + " mg daily for " + dur + (sc.total >= 4 ? " (specialist to decide)" : "")));
      var w = String(values.matWeight).trim();
      // VA 30 Dec 15:43: the dose uses the weight rounded to the nearest whole kg; show what was used.
      var wUsed = String(dose.kg) === w ? dose.kg + " kg" : dose.kg + " kg (entered " + w + ")";
      head.appendChild(el("p", { class: "vte-plan-sub" }, "Weight " + wUsed + (session.demo && w === "66.6" ? " (DUMMY)" : "") + " · band " + VTE.band(w) + (dose.formula ? " · " + dose.formula : "")));
    } else {
      head.appendChild(el("p", { class: "vte-plan-head" }, "Enoxaparin dose for " + dur + (sc.total >= 4 ? " (specialist to decide)" : "")));
      head.appendChild(el("p", { class: "vte-plan-sub" }, "Enter the maternal weight to calculate the dose."));
    }
    res.appendChild(head);
    res.appendChild(el("p", { class: "vte-ref-label" }, "KKM 2017 reference (as printed):"));
    VTE.recommendations(sc.total).forEach(function (r) {
      res.appendChild(el("p", { class: "vte-rec-label" }, "Postnatal, score " + r.score + ":"));
      res.appendChild(el("p", { class: "vte-rec" }, r.text));
    });
    res.appendChild(el("p", { class: "vte-counsel" }, VTE.COUNSELLING));
    var fd = $("finishDateHint");
    if (fd) {
      fd.textContent = "";
      if (E.finishedNextDay(values) && E.parseDate(values.opDate)) {
        var d = E.parseDate(values.opDate);
        var nd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
        fd.textContent = "Finished after midnight: finish date " + E.fmtDate(nd.getFullYear() + "-" + String(nd.getMonth() + 1).padStart(2, "0") + "-" + String(nd.getDate()).padStart(2, "0")) + " (the day after the operation date, automatic)";
      }
    }
  }

  // VA 30 Dec 16:02 item 13: enoxaparin start is calculated and locked.
  function syncEnoxStart() {
    var es = E.enoxStart(values);
    if ("enoxTime" in values) values.enoxTime = es ? es.time : "";
    if ("enoxDate" in values) values.enoxDate = es ? es.iso : "";
    var ti = $("in_enoxTime"), di = $("in_enoxDate");
    if (ti) ti.value = es ? es.time : "";
    if (di) di.value = es ? es.iso : "";
    var h = $("enoxStartHint");
    if (h) h.textContent = es ? "Automatic: " + es.text + (es.delayed ? " (6 hours after finishing is after 17:00, so the next morning)" : "") : "Calculated from the operation date and finish time.";
  }

  // Display text for choices. The stored value, and so the note wording, is unchanged.
  // VA 30 Dec 15:00: no acronyms in UI labels. Options that are verbatim template wording
  // (drug names, suture names) are shown as written.
  var OPTION_DISPLAY = {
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
  // VA 30 Dec 16:02 item 9: liquor shown in full words (no acronyms); the note prints the stored full text.
  var LIQUOR_DISPLAY = {
    "Clear liquor": "Clear",
    "Light meconium-stained liquor": "Light meconium-stained",
    "Moderate meconium-stained liquor": "Moderate meconium-stained",
    "Thick meconium-stained liquor": "Thick meconium-stained"
  };
  function displayOption(o) { return LIQUOR_DISPLAY[o] || OPTION_DISPLAY[o] || (TAPI.SUTURE_DISPLAY && TAPI.SUTURE_DISPLAY[o]) || o; }

  function setValue(id, v) {
    values[id] = v;
    E.noteEdit(session, values);
    updateDemo();
  }

  function renderForm() {
    var form = $("noteForm");
    form.textContent = "";
    tpl.sections.forEach(function (s) {
      var g = el("fieldset", { class: "group" });
      g.appendChild(el("legend", null, ""));
      g.lastChild.remove();
      g.appendChild(el("h2", null, s.title));
      if (s.note) g.appendChild(el("p", { class: "note" }, s.note));
      s.fields.forEach(function (f) { g.appendChild(control(f)); });
      form.appendChild(g);
    });
    $("tplSource").textContent = "Wording follows: " + tpl.source;
    refreshVisibility();
    updateHpeLock();
    updateVte();
  }

  function refreshVisibility() {
    syncEnoxStart();
    var restField = E.allFields(tpl).filter(function (f) { return f.id === "rest"; })[0];
    var restBox = $("fld_rest");
    if (restField && restBox) {
      Array.prototype.forEach.call(restBox.querySelectorAll('input[name="rest"]'), function (inp) {
        var opt = restField.options[+inp.value];
        if (opt === undefined || !inp.nextSibling) return;
        var text = displayOption(opt).replace(/\{(\w+)(?:\|\w+)?\}/g, "…");
        if (values.anaesthesia !== "Spinal Anaesthesia") text = text.replace(/ \(after spinal\)$/, "");
        inp.nextSibling.textContent = text;
      });
    }
    var nextBox = $("nextPregLocked");
    if (nextBox) {
      var pregnancy = E.nextPregnancy(tpl, values);
      nextBox.textContent = pregnancy ? "Next pregnancy (locked, set by abdomen history): " + pregnancy : "";
      nextBox.hidden = !pregnancy;
    }
    var doseBox = $("enoxDoseResult");
    if (doseBox) {
      var dose = VTE.dose(values.matWeight);
      doseBox.textContent = dose ? "Enoxaparin dose (automatic, weight used " + dose.kg + " kg): " + dose.text : "Enoxaparin dose: enter a valid weight.";
    }
    var chip = $("stoChip");
    if (chip) {
      var sto = E.needsSTO(values);
      chip.hidden = !sto;
      chip.textContent = sto ? (E.stoRange(values) ? "Locked: Removal of skin sutures on day 12–14 (" + E.stoRange(values) + ")" : "Locked: Removal of skin sutures on day 12–14. Enter the operation date.") : "";
    }
    var anLabel = document.querySelector('label[for="in_anaesTime"]');
    if (anLabel) {
      var anField = E.allFields(tpl).filter(function (f) { return f.id === "anaesTime"; })[0];
      anLabel.textContent = E.fieldLabel(tpl, anField, values);
    }
    E.allFields(tpl).forEach(function (f) {
      if (f.id === "sutures" || f.id === "stoDate" || f.id === "nextPreg") {
        var sw = $("fld_" + f.id);
        if (sw) sw.hidden = !E.isVisible(f, values);
        return;
      }
      if (!f.showIf) return;
      var w = $("fld_" + f.id);
      if (w) w.hidden = !E.isVisible(f, values);
    });
  }

  function btlDone() { return !!tpl.btlAlways || values.btl === "yes"; }
  function updateHpeLock() {
    var lk = $("hpeLock");
    if (!lk) return;
    lk.textContent = btlDone()
      ? "Plan will include (locked, cannot be removed while Bilateral Tubal Ligation is done): To trace histopathological examination report of right and left fallopian tube / To call patient if result abnormal"
      : "Tick only if Bilateral Tubal Ligation was done. The plan then adds the histopathological examination tracing line and the call-back line.";
  }

  function updateDemo() {
    $("demoStrip").hidden = !session.demo;
    document.body.classList.toggle("demo", session.demo);
  }

  // Any change after generating hides the old note, so a stale note can't be copied.
  function invalidate() {
    if (lastNote) {
      lastNote = null;
      $("output").hidden = true;
      $("copyStatus").textContent = "";
      $("noteText").textContent = $("printText").textContent = $("copyFallback").value = "";
    }
    updateSave();
  }

  function clearMarks() {
    Array.prototype.forEach.call(document.querySelectorAll(".field.invalid"), function (w) {
      w.classList.remove("invalid");
      var e = w.querySelector(".err");
      if (e) e.remove();
    });
    $("problems").hidden = true;
    $("problems").textContent = "";
  }

  function showProblems(res) {
    clearMarks();
    var box = $("problems");
    box.className = "problems errors";
    box.appendChild(el("strong", null, "Cannot generate yet. Fix " + res.errors.length + (res.errors.length === 1 ? " item:" : " items:")));
    var ul = el("ul");
    res.errors.forEach(function (er) {
      var li = el("li");
      var a = el("a", { href: "#fld_" + er.field }, er.msg);
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var w = $("fld_" + er.field);
        if (!w) return;
        w.scrollIntoView({ block: "center" });
        var inp = w.querySelector("input, select, textarea");
        if (inp) inp.focus();
      });
      li.appendChild(a);
      ul.appendChild(li);
      var w = $("fld_" + er.field);
      if (w) { w.classList.add("invalid"); w.appendChild(el("p", { class: "err" }, er.msg)); }
    });
    box.appendChild(ul);
    box.hidden = false;
    box.scrollIntoView({ block: "start" });
  }

  function showNote(res) {
    clearMarks();
    var demo = session.demo || E.looksDummy(values);
    if (demo) session.demo = true;
    updateDemo();
    var text = E.noteText(tpl, values, demo);
    lastNote = { text: text, demo: demo };
    $("noteText").textContent = bodyText(lastNote);
    $("hpeNote").hidden = !btlDone();
    $("hpeNote").textContent = btlDone() ? "Bilateral Tubal Ligation done: the histopathological examination tracing line and the call-back line are locked in the plan." : "";
    $("bannerTop").hidden = !demo;
    $("bannerBottom").hidden = !demo;
    var wb = $("outWarn");
    wb.textContent = "";
    if (res.warnings.length) {
      wb.appendChild(el("strong", null, "Check before using:"));
      var ul = el("ul");
      res.warnings.forEach(function (w) { ul.appendChild(el("li", null, w.msg)); });
      wb.appendChild(ul);
      wb.hidden = false;
    } else wb.hidden = true;
    $("copyStatus").textContent = "";
    $("copyFallback").hidden = true;
    $("copyFallbackLabel").hidden = true;
    $("output").hidden = false;
    $("saveC20Status").textContent = "";
    updateSave();
    $("output").scrollIntoView({ block: "start" });
  }

  $("btnGenerate").addEventListener("click", function () {
    E.noteEdit(session, values);
    var res = E.validate(tpl, values, new Date());
    if (!res.ok) { invalidate(); showProblems(res); return; }
    showNote(res);
  });

  // Text that goes to the clipboard or printer. Re-checks the demo flag at the moment of copying/printing.
  // The screen and print views show the banner as elements above and below the note,
  // so the note body is shown without the banner lines (no duplicates). Copy uses the full text.
  function bodyText(n) {
    if (!n.demo) return n.text;
    var lines = n.text.split("\n");
    if (lines[0] === E.DEMO_BANNER) lines = lines.slice(2);
    if (lines[lines.length - 1] === E.DEMO_BANNER) lines = lines.slice(0, -2);
    return lines.join("\n");
  }

  function outputText() {
    if (!lastNote) return null;
    var demo = lastNote.demo || session.demo || E.looksDummy(values);
    if (demo && !lastNote.demo) { lastNote.demo = true; lastNote.text = E.noteText(tpl, values, true); $("noteText").textContent = bodyText(lastNote); }
    if (lastNote.demo) { $("bannerTop").hidden = false; $("bannerBottom").hidden = false; }
    return lastNote;
  }

  $("btnCopy").addEventListener("click", function () {
    var n = outputText();
    if (!n) return;
    var done = function () { $("copyStatus").textContent = n.demo ? "Practice note copied (marked as dummy data)." : "Note copied."; };
    var fail = function () {
      var ta = $("copyFallback");
      ta.value = n.text;
      ta.hidden = false;
      $("copyFallbackLabel").hidden = false;
      ta.focus(); ta.select();
      $("copyStatus").textContent = "Copy did not work automatically. Select the text below and copy it.";
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(n.text).then(done, fail);
    else fail();
  });

  function preparePrint() {
    var n = outputText();
    if (!n) return false;
    $("printText").textContent = bodyText(n);
    $("printArea").classList.toggle("real", !n.demo);
    return true;
  }
  $("btnPrint").addEventListener("click", function () {
    if (preparePrint()) window.print();
  });
  window.addEventListener("beforeprint", function () { preparePrint(); });


  // ---------- Save to C20 (VA 30 Dec 14:57: "Needs to go into first build") ----------
  // Real notes only. The passcode is read at the tap, cleared at once, and never stored.
  // The only network request the app can make is this POST, to the configured URL, after the tap.
  var saveBusy = false;
  function c20Url() {
    var u = String(CFG.C20_SAVE_URL || "").trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u) ? u : "";
  }
  function saveBlockedByDemo() {
    if (session.demo || E.looksDummy(values)) return true;
    if (!lastNote || lastNote.demo) return true;
    var n = String(values.name || "").trim().toUpperCase();
    if (n === E.DEMO_NAME) return true;
    var ic = String(values.ic || "");
    var d = ic.replace(/\D/g, "");
    if (d.length === 12 && /^0+$/.test(d)) return true;
    if (/DEMO/i.test(ic)) return true;
    if (lastNote.text.indexOf(E.DEMO_BANNER) >= 0) return true;
    return false;
  }
  function updateSave() {
    var box = $("saveC20");
    if (!box) return;
    var show = !!lastNote && !$("output").hidden && !saveBlockedByDemo();
    box.hidden = !show;
    var btn = $("btnSaveC20");
    var pass = $("c20Pass");
    if (!show) {
      btn.disabled = true;
      pass.disabled = true;
      pass.value = "";
      $("saveC20Status").textContent = "";
      return;
    }
    pass.disabled = false;
    var url = c20Url();
    btn.disabled = saveBusy || !url;
    btn.textContent = url ? "Save to C20" : "Save to C20 (not configured)";
    if (!url && !$("saveC20Status").textContent) $("saveC20Status").textContent = "Save to C20 is not configured.";
  }
  function procedureFor() { return tpl.id; }
  var C20_MESSAGES = {
    unauthorized: "Wrong passcode. After 5 wrong tries in 15 minutes, saving locks for 15 minutes.",
    locked: "Saving is locked for 15 minutes after 5 wrong passcodes. Try again later.",
    demo_rejected: "This looks like practice or dummy data, so it was not saved.",
    bad_request: "The note details were not accepted (check name, ID type and ID format).",
    rate_limited: "Too many save attempts. Wait and try again later.",
    not_configured: "The save service is not set up. Nothing saved.",
    error: "Server error; nothing saved.",
    network: "Could not reach the save service (network). Nothing saved.",
    unknown_response: "The save service gave an unrecognised response. Nothing was confirmed as saved."
  };
  function c20Failure(code) {
    var safe = typeof code === "string" && Object.prototype.hasOwnProperty.call(C20_MESSAGES, code) ? code : "unknown_response";
    return C20_MESSAGES[safe] + " [" + safe + "] Copy or print the note if you still need it.";
  }

  $("btnSaveC20").addEventListener("click", function () {
    var pass = $("c20Pass");
    var code = pass.value.trim();
    pass.value = "";
    if (saveBusy || saveBlockedByDemo() || !lastNote) { updateSave(); return; }
    var url = c20Url();
    if (!url) { updateSave(); return; }
    if (!code) { $("saveC20Status").textContent = "Type the passcode before saving."; return; }
    var note = lastNote;
    var payload = {
      v: 1,
      passcode: code,
      templateId: procedureFor(),
      opDate: String(values.opDate || ""),
      name: String(values.name || "").trim(),
      idType: String(values.idType || "IC"),
      id: (function () {
        var raw = String(values.ic || "").trim();
        var d = raw.replace(/\D/g, "");
        if (String(values.idType || "IC") === "IC" && d.length === 12) return d.slice(0, 6) + "-" + d.slice(6, 8) + "-" + d.slice(8);
        return raw;
      })(),
      note: note.text
    };
    code = null;
    saveBusy = true;
    $("btnSaveC20").disabled = true;
    $("saveC20Status").textContent = "Saving…";
    var finish = function (msg) {
      saveBusy = false;
      pass.value = "";
      $("saveC20Status").textContent = msg;
      updateSave();
      $("saveC20Status").textContent = msg;
    };
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      credentials: "omit",
      redirect: "follow",
      referrerPolicy: "no-referrer",
      cache: "no-store"
    }).then(function (r) { return r.json(); }).then(function (j) {
      payload.passcode = "";
      if (j && j.ok === true && typeof j.docName === "string" && j.docName) finish("Saved to C20: " + j.docName);
      else if (j && j.ok === false) finish(c20Failure(j.code));
      else finish(c20Failure("unknown_response"));
    }, function () { payload.passcode = ""; finish(c20Failure("network")); });
  });

  function resetAll(keepTemplate) {
    E.newPatient(session);
    if (!keepTemplate) { tpl = defaultTemplate; sel.value = tpl.id; }
    values = E.blankValues(tpl);
    lastNote = null;
    renderForm();
    clearMarks();
    $("output").hidden = true;
    $("noteText").textContent = "";
    $("printText").textContent = "";
    $("copyFallback").value = "";
    $("copyStatus").textContent = "";
    $("bannerTop").hidden = true;
    $("bannerBottom").hidden = true;
    updateDemo();
    updateSave();
    window.scrollTo(0, 0);
  }

  $("btnNew").addEventListener("click", function () {
    if (window.confirm("Start a new patient? Every field will be cleared.")) resetAll(false);
  });

  sel.addEventListener("change", function () {
    var next = E.templateById(sel.value);
    if (!next) return;
    var base = E.blankValues(tpl);
      var dirty = Object.keys(base).some(function (k) { return String(values[k] || "") !== String(base[k] || ""); });
    if (dirty && !window.confirm("Change template? Every field will be cleared.")) { sel.value = tpl.id; return; }
    // Changing template clears all fields. The demo flag is kept unless New patient is pressed.
    tpl = next;
    values = E.blankValues(tpl);
    invalidate();
    lastNote = null;
    $("output").hidden = true;
    renderForm();
    clearMarks();
  });

  $("btnSample").addEventListener("click", function () {
    E.loadSample(session);
    values = E.sampleValues(tpl);
    invalidate();
    values.opDate = todayISO();
    syncEnoxStart();
    lastNote = null;
    $("output").hidden = true;
    renderForm();
    clearMarks();
    updateDemo();
    window.scrollTo(0, 0);
  });

  // ---------- home and pages ----------
  var currentPage = "home";
  var scrollPositions = {};
  var pageViews = { note: "viewNote", learn: "viewLearn", checklist: "viewChecklist" };

  function showPage(page, focus) {
    if (page !== "home" && !Object.prototype.hasOwnProperty.call(pageViews, page)) page = "home";
    currentPage = page;
    document.body.setAttribute("data-page", page);
    document.querySelector(".skip").setAttribute("href", page === "home" ? "#viewHome" : "#main");
    $("viewHome").hidden = page !== "home";
    Object.keys(pageViews).forEach(function (key) {
      $(pageViews[key]).hidden = key !== page;
    });
    $("pageName").textContent = page === "home" ? "" : PAGES.PAGE_NAMES[page];
    window.scrollTo(0, page === "home" ? 0 : (scrollPositions[page] || 0));
    if (focus) {
      var target = page === "home" ? $("homeTitle") : $(pageViews[page]);
      target.focus({ preventScroll: true });
    }
  }

  function openPage(page) {
    scrollPositions.home = window.scrollY;
    if (window.history && window.history.pushState && window.history.state !== null) {
      window.history.pushState({ kanonPage: page }, "");
    } else if (window.history && window.history.pushState) {
      window.history.replaceState({ kanonPage: "home" }, "");
      window.history.pushState({ kanonPage: page }, "");
    }
    showPage(page, true);
  }

  function goHome() {
    scrollPositions[currentPage] = window.scrollY;
    if (window.history && window.history.state && window.history.state.kanonPage && window.history.state.kanonPage !== "home") {
      window.history.back();
    } else {
      showPage("home", true);
    }
  }

  Object.keys(PAGES.PAGE_NAMES).forEach(function (key) {
    var button = el("button", { type: "button", class: "home-button", "data-page-target": key, "aria-controls": pageViews[key] });
    button.appendChild(el("span", null, PAGES.PAGE_NAMES[key]));
    button.addEventListener("click", function () { openPage(key); });
    $("homeMenu").appendChild(button);
  });
  $("btnHome").addEventListener("click", goHome);

  if (window.history && window.history.replaceState) {
    window.history.replaceState({ kanonPage: "home" }, "");
    window.addEventListener("popstate", function (ev) {
      scrollPositions[currentPage] = window.scrollY;
      showPage(ev.state && ev.state.kanonPage ? ev.state.kanonPage : "home", true);
    });
  }

  // ---------- education and checklist ----------
  $("learnIntro").textContent = PAGES.BASICS.intro;
  $("learnTitle").textContent = PAGES.BASICS.title;
  PAGES.BASICS.steps.forEach(function (step) {
    var card = el("section", { class: "group learn-card" });
    card.appendChild(el("h3", null, step.title));
    var ul = el("ul");
    step.points.forEach(function (point) {
      var li = el("li");
      li.appendChild(el("strong", null, point.role));
      li.appendChild(el("span", null, " " + point.text + " "));
      li.appendChild(el("span", { class: "learn-source" }, point.source));
      ul.appendChild(li);
    });
    card.appendChild(ul);
    $("learnBody").appendChild(card);
  });

  $("viewChecklist").appendChild(el("h2", { class: "learn-title", id: "checklistTitle" }, PAGES.CHECKLIST.title));
  PAGES.CHECKLIST.sections.forEach(function (section) {
    var card = el("section", { class: "group checklist-card" });
    card.appendChild(el("h3", null, section.title));
    var ul = el("ul");
    section.items.forEach(function (item) { ul.appendChild(el("li", null, item)); });
    card.appendChild(ul);
    $("viewChecklist").appendChild(card);
  });

  sel.value = tpl.id;
  renderForm();
  updateDemo();

  // Exposed for automated tests only (in-memory).
  window.__opnote = { session: function () { return session; }, values: function () { return values; }, lastNote: function () { return lastNote; }, preparePrint: preparePrint };
})();
