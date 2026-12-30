// Display name lives here only.
(function (root) {
  var CONFIG = {
    APP_NAME: "Kanon",
    APP_VERSION: "v0.1 local",
    // Save to C20 (VA 30 Dec 14:57). Paste the Apps Script web app URL here, for example:
    // "https://script.google.com/macros/s/DEPLOYMENT_ID/exec"
    // Leave empty until deployed: the button then shows "not configured" and sends nothing.
    C20_SAVE_URL: "",
    FOOTER: "For checking only. Check every line against the patient's notes and the handwritten OT note before you file it."
  };
  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
  else root.OPNOTE_CONFIG = CONFIG;
})(typeof self !== "undefined" ? self : this);
