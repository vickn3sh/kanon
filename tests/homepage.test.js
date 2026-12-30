// Exercises the actual index.html structure and application startup with a minimal DOM.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

function decode(s) {
  return s.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[k]);
}

function start() {
  class Node {
    constructor(tag, text) {
      this.tagName = tag.toUpperCase();
      this.attrs = {};
      this.children = [];
      this.parentNode = null;
      this.listeners = {};
      this.value = "";
      this._text = text || "";
      const node = this;
      this.classList = {
        add(c) { const s = new Set(node.getAttribute("class").split(/\s+/).filter(Boolean)); s.add(c); node.setAttribute("class", [...s].join(" ")); },
        remove(c) { const s = new Set(node.getAttribute("class").split(/\s+/).filter(Boolean)); s.delete(c); node.setAttribute("class", [...s].join(" ")); },
        toggle(c, on) { if (on) this.add(c); else this.remove(c); }
      };
    }
    get id() { return this.attrs.id; }
    get hidden() { return Object.prototype.hasOwnProperty.call(this.attrs, "hidden"); }
    set hidden(v) { if (v) this.attrs.hidden = ""; else delete this.attrs.hidden; }
    get lastChild() { return this.children[this.children.length - 1]; }
    get textContent() { return this.tagName === "#TEXT" ? this._text : this.children.map(c => c.textContent).join(""); }
    set textContent(v) { this.children = []; if (String(v) !== "") this.appendChild(new Node("#text", String(v))); }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === "value") this.value = String(v);
      if (k === "hidden") this._hidden = true;
    }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : (k === "class" ? "" : null); }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    addEventListener(k, fn) { (this.listeners[k] || (this.listeners[k] = [])).push(fn); }
    click() { (this.listeners.click || []).forEach(fn => fn({ target: this })); }
    focus() {}
    scrollIntoView() {}
    all() { return this.children.flatMap(c => [c, ...c.all()]); }
    querySelectorAll(selector) {
      const matches = (n, part) => {
        if (n.tagName === "#TEXT") return false;
        const tokens = part.trim().match(/^[a-zA-Z][\w-]*|#[\w-]+|\.[\w-]+|\[[^\]]+\]/g) || [];
        return tokens.every(t => {
          if (t[0] === "#") return n.id === t.slice(1);
          if (t[0] === ".") return n.getAttribute("class").split(/\s+/).includes(t.slice(1));
          if (t[0] === "[") {
            const m = t.slice(1, -1).match(/^([^=]+)(?:="([^"]*)")?$/);
            return m[2] === undefined ? n.getAttribute(m[1]) !== null : n.getAttribute(m[1]) === m[2];
          }
          return n.tagName === partTag(t);
        });
      };
      const partTag = t => t.toUpperCase();
      return this.all().filter(n => selector.split(",").some(s => matches(n, s)));
    }
    querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  }

  const root = new Node("document");
  const stack = [root];
  const voids = new Set(["meta", "link", "img", "input", "br", "hr"]);
  const html = read("index.html").replace(/<!--[\s\S]*?-->/g, "").replace(/<!doctype[^>]*>/i, "");
  for (const token of html.match(/<[^>]+>|[^<]+/g)) {
    if (token.startsWith("</")) { stack.pop(); continue; }
    if (token.startsWith("<")) {
      const tag = token.match(/^<([\w-]+)/)[1];
      const n = new Node(tag);
      for (const m of token.slice(tag.length + 1, -1).matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) n.setAttribute(m[1], decode(m[2] || ""));
      stack[stack.length - 1].appendChild(n);
      if (!voids.has(tag)) stack.push(n);
    } else stack[stack.length - 1].appendChild(new Node("#text", decode(token)));
  }
  const body = root.querySelector("body");
  const document = {
    body, title: "",
    createElement: tag => new Node(tag),
    getElementById: id => root.all().find(n => n.id === id) || null,
    querySelector: s => root.querySelector(s),
    querySelectorAll: s => root.querySelectorAll(s)
  };
  const window = { addEventListener() {}, scrollTo() {}, scrollY: 0, confirm: () => true };
  window.window = window;
  const ctx = vm.createContext({ window, self: window, document, navigator: {}, console });
  for (const script of root.querySelectorAll("script")) {
    vm.runInContext(read(script.getAttribute("src")), ctx, { filename: script.getAttribute("src") });
  }
  return { root, document, window, $: document.getElementById };
}

test("home renders three buttons and each page returns home", () => {
  const a = start();
  assert.equal(a.document.body.getAttribute("data-page"), "home");
  assert.equal(a.$("viewHome").hidden, false);
  for (const id of ["viewNote", "viewLearn", "viewChecklist"]) assert.equal(a.$(id).hidden, true);
  const buttons = a.$("homeMenu").querySelectorAll("button");
  assert.deepEqual(buttons.map(b => b.textContent), ["Write Op Note", "Caesarean Basics", "Theatre Checklist"]);
  const views = ["viewNote", "viewLearn", "viewChecklist"];
  buttons.forEach((b, i) => {
    b.click();
    views.forEach((id, j) => assert.equal(a.$(id).hidden, i !== j));
    assert.equal(a.$("viewHome").hidden, true);
    a.$("btnHome").click();
    assert.equal(a.$("viewHome").hidden, false);
  });
  for (const id of ["viewHome", "viewNote", "viewLearn", "viewChecklist", "btnHome"]) {
    assert.doesNotMatch(a.$(id).textContent, /\p{Extended_Pictographic}|[\u2190-\u21ff\u203a]/u);
  }
});

test("default template is COTDS Lower segment caesarean section, including New patient", () => {
  const a = start();
  assert.equal(a.$("tplSelect").value, "cotds-lscs");
  const option = a.$("tplSelect").querySelectorAll("option").find(o => o.value === "cotds-lscs");
  assert.equal(option.textContent, "COTDS – Lower segment caesarean section");
  assert.equal(a.$("tplSource").textContent, "Wording follows: COTDS Templates / VA / 000000 - COTDS Template - LSCS");
  a.$("btnNew").click();
  assert.equal(a.$("tplSelect").value, "cotds-lscs");
});

test("checklist text matches the owner's source", () => {
  const a = start();
  const view = a.$("viewChecklist");
  const expected = {
    title: "House Officer Checklist Around a Caesarean",
    sections: ["Before theatre", "In theatre (as assistant)"],
    items: [
      "Check that signed informed consent is present",
      "Dilute antibiotics",
      "Insert Foley catheter (elective)",
      "Perform Time Out before skin incision.",
      "Scrub in",
      "Prepare op notes"
    ]
  };
  assert.equal(view.querySelector("h2").textContent, expected.title);
  assert.deepEqual(view.querySelectorAll("h3").map(n => n.textContent), expected.sections);
  assert.deepEqual(view.querySelectorAll("li").map(n => n.textContent), expected.items);
  assert.equal(view.textContent, expected.title + expected.sections[0] + expected.items[0] + expected.sections[1] + expected.items.slice(1).join(""));

  const source = path.join(ROOT, "..", "va_edits", "part1_top_VA_20261230_1707.txt");
  if (fs.existsSync(source)) {
    const lines = fs.readFileSync(source, "utf8").split(/\r?\n/).map(l => l.trim().replace(/\s+/g, " "));
    const normal = s => s.toLowerCase().replace(/\s+/g, " ").trim();
    assert.equal(normal(expected.title), normal(lines[0]));
    const items = lines.filter(l => l.startsWith("-")).map(l => normal(l.replace(/^-\s*/, "")));
    assert.deepEqual(expected.items.map(normal), items);
    assert.deepEqual(expected.sections.map(normal), ["before theatre", "in theatre (as assistant)"]);
    assert.ok(lines.includes("BEFORE THEATRE") && lines.includes("IN THEATRE (AS ASSISTANT)"));
  }
});

test("Caesarean Basics contains the 12 steps and sourced text, excluding the Open list", () => {
  const a = start();
  const view = a.$("viewLearn");
  assert.equal(view.children.filter(c => c.tagName !== "#TEXT" || c.textContent.trim())[0].textContent, "Educational summary. Follow your supervisor and department protocol.");
  assert.equal(view.querySelector("h2").textContent, "How a caesarean section is done (assistant's view)");
  const cards = view.querySelectorAll(".learn-card");
  assert.equal(cards.length, 12);
  cards.forEach((c, i) => {
    assert.ok(c.querySelector("h3").textContent.startsWith((i + 1) + ". "));
    c.querySelectorAll("li").forEach(li => assert.match(li.querySelector(".learn-source").textContent, /^\[(Manual|Kanon rule).*\]$/));
  });
  assert.doesNotMatch(view.textContent + read("js/pages.js"), /Open list|Differences from manual|Kanon education tab|Draft for review/);

  const source = path.join(ROOT, "..", "education_draft_v2.md");
  if (fs.existsSync(source)) {
    const part = fs.readFileSync(source, "utf8").split("## Part 2 — ")[1].split("\n## ")[0];
    const expected = part.split(/\r?\n/).filter(l => l.startsWith("### ") || l.startsWith("- ")).map(l => l.replace(/^### |^- /, "").replace(/\*\*/g, ""));
    const actual = cards.flatMap(c => [c.querySelector("h3").textContent, ...c.querySelectorAll("li").map(l => l.textContent)]);
    assert.deepEqual(actual, expected);
  }
});
