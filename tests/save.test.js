// Save to C20 messages. Runs the actual save handler with a mocked network.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const E = require("../js/engine.js");

const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");

async function save(response, passcode) {
  const els = {};
  const $ = id => els[id] || (els[id] = {
    value: "", textContent: "", hidden: false, disabled: false,
    addEventListener(ev, fn) { this[ev] = fn; }
  });
  const tpl = E.templateById("dept-lscs");
  const values = Object.assign(E.sampleValues(tpl), {
    name: "KANON TEST", idType: "Other ID", ic: "TEST0001", rn: "TEST0001", opDate: "2026-12-30"
  });
  const posts = [];
  const ctx = {
    $, E, tpl, values, session: E.createSession(),
    lastNote: { text: E.noteText(tpl, values, false), demo: false },
    CFG: { C20_SAVE_URL: "https://script.google.com/macros/s/TESTDEPLOYMENT/exec" },
    fetch: (url, opts) => {
      posts.push(JSON.parse(opts.body));
      if (response === "network") return Promise.reject(new Error("KANON TEST TEST0001"));
      return Promise.resolve({
        json: () => response === "non-json"
          ? Promise.reject(new SyntaxError("KANON TEST TEST0001"))
          : Promise.resolve(response)
      });
    }
  };
  const a = app.indexOf("  // ---------- Save to C20");
  const b = app.indexOf("  function resetAll(keepTemplate)", a);
  assert.ok(a >= 0 && b > a);
  vm.createContext(ctx);
  vm.runInContext(app.slice(a, b), ctx);
  $("c20Pass").value = passcode === undefined ? "typed-passcode" : passcode;
  $("btnSaveC20").click();
  await new Promise(r => setImmediate(r));
  assert.equal($("c20Pass").value, "");
  return { status: $("saveC20Status").textContent, posts, disabled: $("btnSaveC20").disabled };
}

const cases = {
  unauthorized: "Wrong passcode. After 5 wrong tries in 15 minutes, saving locks for 15 minutes.",
  locked: "Saving is locked for 15 minutes after 5 wrong passcodes. Try again later.",
  demo_rejected: "This looks like practice or dummy data, so it was not saved.",
  bad_request: "The note details were not accepted (check name, ID type and ID format).",
  rate_limited: "Too many save attempts. Wait and try again later.",
  not_configured: "The save service is not set up. Nothing saved.",
  error: "Server error; nothing saved."
};
for (const [code, message] of Object.entries(cases)) {
  test("save failure maps " + code + " to its message and keeps the copy/print fallback", async () => {
    const r = await save({ ok: false, code, message: "KANON TEST TEST0001" });
    assert.ok(r.status.startsWith(message + " [" + code + "]"), r.status);
    assert.match(r.status, /Copy or print the note/);
    assert.doesNotMatch(r.status, /KANON TEST|TEST0001|typed-passcode/);
    assert.equal(r.disabled, false);
    assert.equal(r.posts.length, 1);
  });
}

for (const kind of ["network", "non-json"]) {
  test("save failure maps " + kind + " to network message", async () => {
    const r = await save(kind);
    assert.equal(r.status, "Could not reach the save service (network). Nothing saved. [network] Copy or print the note if you still need it.");
    assert.equal(r.disabled, false);
  });
}

test("unrecognised save responses never display server-supplied values", async () => {
  const responses = [
    null, [], {}, { ok: true }, { ok: false },
    { ok: false, code: "KANON TEST TEST0001" },
    { ok: false, code: "__proto__" },
    { ok: false, code: "constructor" },
    { ok: false, code: "toString" },
    { ok: false, code: { name: "KANON TEST" } },
    { ok: "false", code: "unauthorized" }
  ];
  for (const response of responses) {
    const r = await save(response);
    assert.match(r.status, /\[unknown_response\]/);
    assert.match(r.status, /Copy or print the note/);
    assert.doesNotMatch(r.status, /KANON TEST|TEST0001|__proto__|constructor|toString/);
  }
});

test("save trims the passcode, preserves case and internal spaces, and rejects whitespace only", async () => {
  const r = await save({ ok: true, docName: "Saved document" }, " \tTyped Passcode\n ");
  assert.equal(r.posts[0].passcode, "Typed Passcode");
  assert.equal(r.status, "Saved to C20: Saved document");
  assert.deepEqual(Object.keys(r.posts[0]), ["v", "passcode", "templateId", "opDate", "name", "idType", "id", "note"]);
  assert.equal(r.posts[0].idType, "Other ID");
  const empty = await save({ ok: true, docName: "Saved document" }, " \t\n ");
  assert.equal(empty.posts.length, 0);
  assert.equal(empty.status, "Type the passcode before saving.");
});
