// PROTOTYPE: throwaway UI exploration for bund-finanzfluss
// Variante C — "Storytelling": mobilfirst, vertikaler Fluss, drei grosse
// Kennzahlen, vereinfachtes Sankey (Top 6 + Übrige), Details auf Knopfdruck.

(function () {
  "use strict";

  var P = window.PROTO;
  var TOP_N = 6;

  var INCOME_COLORS = ["#1f7a6a", "#2b937f", "#43a88f", "#63b9a0", "#86c7b3", "#a9d5c5", "#5c6f72"];
  var EXPENSE_COLORS = ["#c4553f", "#cf6d4f", "#d88a63", "#e0a37a", "#e8bb95", "#efd1b0", "#5c6f72"];

  function simplify(side) {
    var top = side.children.slice(0, TOP_N).map(function (item, index) {
      return { name: item.name, value: item.value, colorIndex: index };
    });
    var rest = side.children.slice(TOP_N);
    if (rest.length) {
      top.push({
        name: "Übrige (" + rest.length + ")",
        value: Math.round(rest.reduce(function (sum, item) { return sum + item.value; }, 0) * 10) / 10,
        colorIndex: TOP_N,
      });
    }
    return top;
  }

  function buildOption(width) {
    width = width || 760;
    var narrow = width < 620;
    var labelWidth = narrow ? 78 : 108;
    var margin = labelWidth + 8;
    var truncLen = narrow ? 15 : 22;
    var nodes = [];
    var links = [];

    function add(items, kind, colors) {
      items.forEach(function (item) {
        nodes.push({
          name: kind + "|" + item.name,
          value: item.value,
          disp: item.name,
          kind: kind,
          total: kind === "income" ? BUDGET.totals.income : BUDGET.totals.expenses,
          itemStyle: { color: colors[item.colorIndex % colors.length], borderWidth: 0 },
          label: {
            position: kind === "income" ? "left" : "right",
            align: kind === "income" ? "right" : "left",
            padding: kind === "income" ? [0, 0, 0, 9] : [0, 9, 0, 0],
            width: labelWidth,
            overflow: "truncate",
            fontSize: narrow ? 9 : 10.5,
            color: "#dfe9e6",
            lineHeight: 13,
            formatter: function () {
              return P.truncate(item.name, truncLen) + "\n" + P.group(item.value);
            },
          },
        });
        links.push(
          kind === "income"
            ? { source: kind + "|" + item.name, target: "bund", value: item.value }
            : { source: "bund", target: kind + "|" + item.name, value: item.value }
        );
      });
    }

    add(simplify(BUDGET.income), "income", INCOME_COLORS);
    add(simplify(BUDGET.expenses), "expense", EXPENSE_COLORS);

    nodes.push({
      name: "bund",
      disp: "Bund",
      kind: "bund",
      itemStyle: { color: "#f2c14e", borderWidth: 0 },
      label: {
        position: "inside",
        rotate: 90,
        color: "#0e1c1f",
        fontSize: 11,
        fontWeight: 700,
        formatter: "Bund",
      },
    });

    return {
      animationDuration: 500,
      tooltip: {
        trigger: "item",
        backgroundColor: "#f2c14e",
        borderWidth: 0,
        padding: [8, 11],
        textStyle: { color: "#0e1c1f", fontSize: 12 },
        formatter: function (p) {
          if (p.dataType === "edge") return P.mio(p.data.value);
          if (p.data.kind === "bund") return "Bund";
          return (
            "<b>" +
            p.data.disp +
            "</b><br>" +
            P.mio(p.data.value) +
            "<br>" +
            P.pct(p.data.value, p.data.total) +
            " der " +
            (p.data.kind === "income" ? "Einnahmen" : "Ausgaben")
          );
        },
      },
      series: [
        {
          type: "sankey",
          left: margin,
          right: margin,
          top: 10,
          bottom: 10,
          nodeWidth: 13,
          nodeGap: 27,
          nodeAlign: "justify",
          layoutIterations: 32,
          draggable: false,
          emphasis: { focus: "adjacency" },
          data: nodes,
          links: links,
          lineStyle: { color: "gradient", opacity: 0.3, curveness: 0.55 },
        },
      ],
    };
  }

  function detailBlock(side, kind) {
    var total = kind === "income" ? BUDGET.totals.income : BUDGET.totals.expenses;
    var rows = side.children
      .map(function (group) {
        var children = group.children || [];
        var head =
          '<div class="vc-detail__head">' +
          '<span class="vc-detail__name">' +
          group.name +
          "</span>" +
          '<span class="vc-detail__amount">' +
          P.group(group.value) +
          "</span>" +
          "</div>";
        if (!children.length) {
          return '<li class="vc-detail">' + head + '<p class="vc-detail__leaf">tiefste Ebene</p></li>';
        }
        var childRows = children
          .map(function (child) {
            var width = Math.max(1, (child.value / group.value) * 100);
            return (
              '<li class="vc-sub">' +
              '<span class="vc-sub__name">' +
              child.name +
              "</span>" +
              '<span class="vc-sub__track"><span style="width:' +
              width.toFixed(1) +
              '%"></span></span>' +
              '<span class="vc-sub__amount">' +
              P.group(child.value) +
              "</span>" +
              "</li>"
            );
          })
          .join("");
        return (
          '<li class="vc-detail">' +
          head +
          '<ul class="vc-sublist">' +
          childRows +
          "</ul>" +
          "</li>"
        );
      })
      .join("");

    return (
      '<section class="vc-detail-block">' +
      '<div class="vc-detail-block__head"><h3>' +
      (kind === "income" ? "Einnahmen" : "Ausgaben") +
      "</h3><span>" +
      P.mio(total) +
      "</span></div>" +
      '<ul class="vc-detail-list">' +
      rows +
      "</ul>" +
      "</section>"
    );
  }

  function init(container) {
    container.innerHTML =
      '<div class="vc-root">' +
      '  <article class="vc-article">' +
      "    <header class=\"vc-head\">" +
      '      <div class="vc-head__line"><span class="vc-eyebrow">Staatsrechnung 2025</span>' +
      P.badge() +
      "</div>" +
      "      <h1>Das Geld des Bundes, in einem Bild</h1>" +
      '      <p class="vc-lede">Rund 87.8 Milliarden Franken hat der Bund 2025 eingenommen, ' +
      "87.6 Milliarden ausgegeben. Woher das Geld kommt und wohin es geht.</p>" +
      "    </header>" +
      '    <section class="vc-numbers" aria-label="Kennzahlen 2025">' +
      '      <div class="vc-number"><span class="vc-number__label">Einnahmen 2025</span>' +
      '<span class="vc-number__value">' + P.mrd(BUDGET.totals.income) + "</span></div>" +
      '      <div class="vc-number"><span class="vc-number__label">Ausgaben 2025</span>' +
      '<span class="vc-number__value">' + P.mrd(BUDGET.totals.expenses) + "</span></div>" +
      '      <div class="vc-number vc-number--saldo"><span class="vc-number__label">Saldo</span>' +
      '<span class="vc-number__value">' + P.signedMio(BUDGET.totals.saldo) + "</span></div>" +
      "    </section>" +
      '    <section class="vc-figure">' +
      "      <h2>Wohin es fliesst</h2>" +
      '      <div class="vc-chart" id="vc-chart"></div>' +
      '      <p class="vc-caption">Die sechs grössten Konten pro Seite. Der Rest ist zu «Übrige» zusammengefasst. Werte in Mio. CHF.</p>' +
      "    </section>" +
      '    <section class="vc-details">' +
      '      <button class="vc-toggle" id="vc-toggle" type="button" aria-expanded="false">' +
      "        <span>Details einblenden</span><span class=\"vc-toggle__icon\" aria-hidden=\"true\">+</span>" +
      "      </button>" +
      '      <div class="vc-details__body" id="vc-details" hidden>' +
      detailBlock(BUDGET.income, "income") +
      detailBlock(BUDGET.expenses, "expense") +
      "      </div>" +
      "    </section>" +
      '    <footer class="vc-foot">Quelle: ' +
      BUDGET.meta.source +
      " · " +
      BUDGET.meta.label +
      "</footer>" +
      "  </article>" +
      "</div>";

    var chartEl = container.querySelector("#vc-chart");
    var toggle = container.querySelector("#vc-toggle");
    var details = container.querySelector("#vc-details");

    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.querySelector("span").textContent = open ? "Details einblenden" : "Details ausblenden";
      toggle.querySelector(".vc-toggle__icon").textContent = open ? "+" : "−";
      details.hidden = open;
    });

    var instance = P.chart(chartEl, 420);
    var lastWidth = 0;
    if (instance) {
      lastWidth = chartEl.clientWidth || 760;
      instance.setOption(buildOption(lastWidth), true);
      instance.resize();
      window.addEventListener("resize", function () {
        var w = chartEl.clientWidth || 0;
        if (Math.abs(w - lastWidth) > 80) {
          lastWidth = w;
          instance.setOption(buildOption(lastWidth), true);
          instance.resize();
        }
      });
    }
  }

  window.Variants = window.Variants || {};
  window.Variants.C = { name: "Storytelling", init: init };
})();
