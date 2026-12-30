// UI. Holds form state in memory only. No browser storage, cookies or network.
(function () {
  "use strict";
  var CFG = window.OPNOTE_CONFIG, TAPI = window.OPNOTE_TEMPLATES, E = window.OPNOTE_ENGINE, EDU = window.OPNOTE_EDUCATION, VTE = window.OPNOTE_VTE;
  var $ = function (id) { return document.getElementById(id); };

  var session = E.createSession();
  var tpl = TAPI.TEMPLATES[0];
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
  TAPI.TEMPLATES.forEach(function (t) {
    sel.appendChild(el("option", { value: t.id }, t.group + " – " + t.name));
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
      cl.appendChild(el("span", null, f.label + (f.fixed ? " (this template is LSCS with BTL)" : "")));
      wrap.appendChild(cl);
      if (f.id === "salp") wrap.appendChild(el("p", { class: "hint hpe-lock", id: "salpLock" }));
      if (f.id === "btl") {
        var lk = el("p", { class: "hint hpe-lock", id: "hpeLock" });
        wrap.appendChild(lk);
      }
      if (f.id === "finishNextDay") {
        var fd = el("p", { class: "hint", id: "finishDateHint" });
        wrap.appendChild(fd);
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
        lab.appendChild(el("span", null, opt.replace(/\{(\w+)(?:\|\w+)?\}/g, "…")));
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
        var classification = ["utSuture", "rectus", "subcut", "deptSubcut", "skin"].indexOf(f.id) >= 0 && o !== "Not closed"
          ? (E.SUTURE_CLASS[o] ? " (" + E.SUTURE_CLASS[o] + ")" : " (classification not stated)") : "";
        input.appendChild(el("option", { value: o }, o + classification));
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
    var ev = (f.type === "select" || f.type === "date" || f.type === "time") ? "change" : "input";
    input.addEventListener(ev, function () { setValue(f.id, input.value); refreshVisibility(); invalidate(); updateVte(); });
    if (ev !== "change") input.addEventListener("change", function () { setValue(f.id, input.value); invalidate(); });
    if (f.unit) {
      var wu = el("div", { class: "with-unit" });
      wu.appendChild(input);
      wu.appendChild(el("span", { class: "unit" }, f.unit));
      wrap.appendChild(wu);
    } else wrap.appendChild(input);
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
    VTE.recommendations(sc.total).forEach(function (r) {
      res.appendChild(el("p", { class: "vte-rec-label" }, "Postnatal, score " + r.score + ":"));
      res.appendChild(el("p", { class: "vte-rec" }, r.text));
    });
    res.appendChild(el("p", { class: "vte-counsel" }, VTE.COUNSELLING));
    var fd = $("finishDateHint");
    if (fd) {
      fd.textContent = "";
      if (values.finishNextDay === "yes" && E.parseDate(values.opDate)) {
        var d = E.parseDate(values.opDate);
        var nd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
        fd.textContent = "Finish date: " + E.fmtDate(nd.getFullYear() + "-" + String(nd.getMonth() + 1).padStart(2, "0") + "-" + String(nd.getDate()).padStart(2, "0")) + " (the day after the operation date)";
      }
    }
  }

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
    if (typeof updateHpeLock === "function" && $("salpLock")) updateHpeLock();
    var nextBox = $("nextPregLocked");
    if (nextBox) {
      var pregnancy = E.nextPregnancy(tpl, values);
      nextBox.textContent = pregnancy ? "Next pregnancy (locked, set by abdomen history): " + pregnancy : "";
      nextBox.hidden = !pregnancy;
    }
    var doseBox = $("enoxDoseResult");
    if (doseBox) {
      var dose = VTE.dose(values.matWeight);
      doseBox.textContent = dose ? "Enoxaparin dose (automatic): " + dose.text : "Enoxaparin dose: enter a valid weight.";
    }
    var chip = $("stoChip");
    if (chip) {
      var sto = E.needsSTO(values);
      chip.hidden = !sto;
      chip.textContent = sto ? (E.stoRange(values) ? "Locked: STO on " + E.stoRange(values) : "Locked: STO on days 12–14. Enter the operation date.") : "";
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
    var sl = $("salpLock");
    if (sl) {
      sl.textContent = values.salp === "yes"
        ? (E.salpLine(values) ? "Plan will include (locked, cannot be removed while salpingectomy is done): " + E.salpLine(values) : "Select the side. The plan then adds a locked HPE tracing line.")
        : "";
      sl.hidden = values.salp !== "yes";
    }
    var lk = $("hpeLock");
    if (!lk) return;
    lk.textContent = btlDone()
      ? "Plan will include (locked, cannot be removed while BTL is done): To trace HPE of right and left fallopian tube report"
      : "Tick only if bilateral tubal ligation was done. The plan then adds the HPE tracing line.";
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
    $("hpeNote").hidden = !btlDone() && !E.salpLine(values);
    $("hpeNote").textContent = [
      btlDone() ? "BTL done: the HPE tracing line is locked in the plan." : "",
      E.salpLine(values) ? "Salpingectomy done: the salpingectomy HPE tracing line is locked in the plan." : ""
    ].filter(Boolean).join(" ");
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

  function resetAll(keepTemplate) {
    E.newPatient(session);
    if (!keepTemplate) { tpl = TAPI.TEMPLATES[0]; sel.value = tpl.id; }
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
    if ("enoxDate" in values) values.enoxDate = todayISO();
    lastNote = null;
    $("output").hidden = true;
    renderForm();
    clearMarks();
    updateDemo();
    window.scrollTo(0, 0);
  });

  // ---------- tabs ----------
  function showTab(learn) {
    $("viewLearn").hidden = !learn;
    $("viewNote").hidden = learn;
    $("tabLearn").setAttribute("aria-selected", learn ? "true" : "false");
    $("tabNote").setAttribute("aria-selected", learn ? "false" : "true");
    window.scrollTo(0, 0);
  }
  $("tabLearn").addEventListener("click", function () { showTab(true); });
  $("tabNote").addEventListener("click", function () { showTab(false); });

  // ---------- education ----------
  EDU.forEach(function (c) {
    var card = el("section", { class: "group learn-card" });
    card.appendChild(el("h3", null, c.title));
    card.appendChild(el("p", { class: "cite" }, c.cite));
    var ul = el("ul");
    c.points.forEach(function (p) { ul.appendChild(el("li", null, p)); });
    card.appendChild(ul);
    $("learnBody").appendChild(card);
  });

  sel.value = tpl.id;
  renderForm();
  updateDemo();

  // Exposed for automated tests only (in-memory).
  window.__opnote = { session: function () { return session; }, values: function () { return values; }, lastNote: function () { return lastNote; }, preparePrint: preparePrint };
})();
