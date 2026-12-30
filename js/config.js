// Display name lives here only.
(function (root) {
  var CONFIG = {
    APP_NAME: "Kanon",
    APP_VERSION: "v0.1 local",
    FOOTER: "For checking only. Check every line against the patient's notes and the handwritten OT note before you file it."
  };
  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
  else root.OPNOTE_CONFIG = CONFIG;
})(typeof self !== "undefined" ? self : this);
