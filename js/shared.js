/* PROTOTYPE: throwaway UI exploration for bund-finanzfluss
   Shared helpers: formatting, prototype badge, chart bootstrapping, tree lookup. */

(function () {
  "use strict";

  var APOS = "'";

  function group(value) {
    var n = Math.round(Math.abs(value));
    var s = String(n);
    var out = "";
    var count = 0;
    for (var i = s.length - 1; i >= 0; i--) {
      out = s[i] + out;
      count++;
      if (count % 3 === 0 && i > 0) out = APOS + out;
    }
    return (value < 0 ? "-" : "") + out;
  }

  function meta() {
    return BUDGET.meta;
  }

  function mio(value) {
    return group(value) + " Mio. CHF";
  }

  function mrd(value) {
    return (value / 1000).toFixed(1) + " Mrd. CHF";
  }

  function pct(part, whole) {
    if (!whole) return "0%";
    return ((part / whole) * 100).toFixed(1) + "%";
  }

  function signedMio(value) {
    var sign = value > 0 ? "+" : value < 0 ? "-" : "";
    return sign + group(Math.abs(value)) + " Mio. CHF";
  }

  function truncate(text, max) {
    return text.length > max ? text.slice(0, max - 1) + "…" : text;
  }

  function badge() {
    return '<span class="proto-badge">Prototyp</span>';
  }

  function hasEcharts() {
    return typeof window.echarts !== "undefined" && !!window.echarts.init;
  }

  function missingChart(host, height) {
    host.style.minHeight = (height || 240) + "px";
    host.innerHTML =
      '<div class="chart-missing">' +
      "<strong>Diagramm nicht verfügbar</strong>" +
      "<span>Die Chart-Bibliothek (ECharts) konnte nicht vom CDN geladen werden.</span>" +
      "<span>Die Daten liegen lokal in <code>data/budget.js</code>.</span>" +
      "</div>";
    return null;
  }

  function chart(host, height) {
    if (!hasEcharts()) return missingChart(host, height);
    var instance = window.echarts.init(host, null, { renderer: "canvas" });
    var resize = function () {
      instance.resize();
    };
    window.addEventListener("resize", resize);
    return instance;
  }

  function findGroup(side, name) {
    for (var i = 0; i < side.children.length; i++) {
      if (side.children[i].name === name) return side.children[i];
    }
    return null;
  }

  function childrenOf(side, parentName) {
    var parent = findGroup(side, parentName);
    return parent && parent.children ? parent.children : [];
  }

  window.PROTO = {
    group: group,
    mio: mio,
    mrd: mrd,
    pct: pct,
    signedMio: signedMio,
    truncate: truncate,
    badge: badge,
    hasEcharts: hasEcharts,
    chart: chart,
    findGroup: findGroup,
    childrenOf: childrenOf,
    meta: meta,
  };
})();
