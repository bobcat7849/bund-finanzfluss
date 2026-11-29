// PROTOTYPE: throwaway UI exploration for bund-finanzfluss
// Bootstrap: read ?variant, mount the variant, wire the floating switcher.

(function () {
  "use strict";

  var app = document.getElementById("app");

  function normalise(value) {
    var key = String(value || "A").toUpperCase();
    return window.Variants && window.Variants[key] ? key : "A";
  }

  function mount(key) {
    var variant = window.Variants && window.Variants[key];
    if (!variant) {
      app.innerHTML = '<p style="padding:24px">Variante nicht gefunden.</p>';
      return;
    }
    app.innerHTML = "";
    try {
      variant.init(app);
    } catch (err) {
      console.error(err);
      app.innerHTML =
        '<div class="chart-missing"><strong>Variante ' +
        key +
        " konnte nicht gerendert werden</strong><span>" +
        String(err && err.message ? err.message : err) +
        "</span></div>";
    }
  }

  var params = new URLSearchParams(window.location.search);
  var current = normalise(params.get("variant"));

  window.PrototypeSwitcher.mount(current);
  window.addEventListener("prototype:variant", function (event) {
    mount(event.detail);
  });
  mount(current);
})();
