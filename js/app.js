// UI. Holds form state in memory only. No browser storage, cookies or network.
(function () {
  "use strict";
  var CFG = window.OPNOTE_CONFIG, TAPI = window.OPNOTE_TEMPLATES, E = window.OPNOTE_ENGINE, EDU = window.OPNOTE_EDUCATION;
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
    if (f.type === "checkbox") {
      var cl = el("label", { class: "choice" });
      var cb = el("input", { type: "checkbox", id: id, autocomplete: "off", "data-input": f.id });
      cb.checked = f.fixed ? true : values[f.id] === "yes";
      if (f.fixed) { cb.disabled = true; values[f.id] = "yes"; }
      cb.addEventListener("change", function () { setValue(f.id, cb.checked ? "yes" : ""); invalidate(); updateHpeLock(); });
      cl.appendChild(cb);
      cl.appendChild(el("span", null, f.label + (f.fixed ? " (this template is LSCS with BTL)" : "")));
      wrap.appendChild(cl);
      var lk = el("p", { class: "hint hpe-lock", id: "hpeLock" });
      wrap.appendChild(lk);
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
      input.appendChild(el("option", { value: "" }, "Choose…"));
      f.options.forEach(function (o) { input.appendChild(el("option", { value: o }, o)); });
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
    input.addEventListener(ev, function () { setValue(f.id, input.value); refreshVisibility(); invalidate(); });
    if (ev !== "change") input.addEventListener("change", function () { setValue(f.id, input.value); invalidate(); });
    if (f.unit) {
      var wu = el("div", { class: "with-unit" });
      wu.appendChild(input);
      wu.appendChild(el("span", { class: "unit" }, f.unit));
      wrap.appendChild(wu);
    } else wrap.appendChild(input);
    return wrap;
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
  }

  function refreshVisibility() {
    E.allFields(tpl).forEach(function (f) {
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
    $("hpeNote").hidden = !btlDone();
    $("hpeNote").textContent = btlDone() ? "BTL done: the HPE tracing line is locked in the plan." : "";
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
    var dirty = E.allFields(tpl).some(function (f) { var b = E.blankValues(tpl)[f.id]; return String(values[f.id] || "") !== String(b || ""); });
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
    if ("woundDate" in values) values.woundDate = todayISO();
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
