// PROTOTYPE: throwaway UI exploration for bund-finanzfluss
// Variante B — "Kontenblick": zwei Spalten wie ein Rechnungsblatt.
// Links ein kompaktes, statisches Sankey (nur oberste Ebene); ein Klick auf
// einen Knoten öffnet rechts die Unterebenen als Balkenliste.

(function () {
  "use strict";

  var P = window.PROTO;

  var INK = "#1c1a15";
  var INCOME_COLORS = ["#2f5846", "#3f7159", "#54866b", "#6f9a7e", "#8aab93", "#a4bdaa"];
  var EXPENSE_COLORS = ["#7d2b20", "#96392a", "#ad5038", "#bd6a4d", "#c98466", "#d3a084"];

  function option(selected, width) {
    width = width || 800;
    var compact = width < 520;
    var labelWidth = compact ? 78 : 108;
    var margin = labelWidth + 10;
    var truncLen = compact ? 13 : 19;
    var nodes = [];
    var links = [];

    function add(side, kind, colors) {
      side.children.forEach(function (item, index) {
        var active = selected && selected.kind === kind && selected.name === item.name;
        var dimmed = selected && !active;
        nodes.push({
          name: kind + "|" + item.name,
          value: item.value,
          disp: item.name,
          kind: kind,
          hasChildren: !!(item.children && item.children.length),
          itemStyle: {
            color: colors[index % colors.length],
            borderColor: active ? INK : "transparent",
            borderWidth: active ? 2 : 0,
            opacity: dimmed ? 0.55 : 1,
          },
          label: {
            fontSize: active ? 12 : 11,
            fontWeight: active ? 700 : 400,
            color: INK,
            padding: kind === "income" ? [0, 0, 0, 9] : [0, 9, 0, 0],
            formatter: function () {
              return P.truncate(item.name, truncLen);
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

    add(BUDGET.income, "income", INCOME_COLORS);
    add(BUDGET.expenses, "expense", EXPENSE_COLORS);

    nodes.push({
      name: "bund",
      disp: "Bund",
      kind: "bund",
      total: BUDGET.totals.expenses,
      itemStyle: { color: INK, borderWidth: 0 },
      label: {
        position: "inside",
        rotate: 90,
        color: "#f4efe3",
        fontSize: 11,
        fontWeight: 600,
        formatter: "Bund",
      },
    });

    return {
      animationDuration: 300,
      tooltip: {
        trigger: "item",
        backgroundColor: "#1c1a15",
        borderWidth: 0,
        padding: [7, 10],
        textStyle: { color: "#f4efe3", fontSize: 11 },
        formatter: function (p) {
          if (p.dataType === "edge") return P.mio(p.data.value);
          if (p.data.kind === "bund") return "Bund";
          return p.data.disp + "<br>" + P.mio(p.data.value);
        },
      },
      series: [
        {
          type: "sankey",
          left: margin,
          right: margin,
          top: 8,
          bottom: 8,
          nodeWidth: 11,
          nodeGap: 16,
          nodeAlign: "justify",
          layoutIterations: 24,
          draggable: false,
          emphasis: { focus: "adjacency" },
          data: nodes,
          links: links,
          label: { overflow: "truncate", width: labelWidth },
          lineStyle: { color: "gradient", opacity: 0.22, curveness: 0.45 },
        },
      ],
    };
  }

  function rowsHtml(rows, kind, total, withBars) {
    return rows
      .map(function (item) {
        var share = P.pct(item.value, total);
        return (
          '<button class="vb-row' +
          (withBars ? " vb-row--bars" : "") +
          '" type="button" data-kind="' +
          kind +
          '" data-name="' +
          item.name.replace(/"/g, "&quot;") +
          '">' +
          '<span class="vb-row__name">' +
          item.name +
          "</span>" +
          (withBars
            ? '<span class="vb-row__track"><span class="vb-row__fill" style="width:' +
              Math.max(1.5, (item.value / total) * 100).toFixed(2) +
              '%"></span></span>'
            : "") +
          '<span class="vb-row__share">' +
          share +
          "</span>" +
          '<span class="vb-row__amount">' +
          P.group(item.value) +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function overviewPanel() {
    return (
      '<div class="vb-panel__head">' +
      '<p class="vb-kicker">Kontenübersicht</p>' +
      '<h2>Einnahmen und Ausgaben</h2>' +
      '<p class="vb-sub">Staatsrechnung 2025, oberste Ebene. Klick auf ein Konto zeigt die Unterebenen.</p>' +
      "</div>" +
      '<div class="vb-group">' +
      '<div class="vb-group__head"><h3>Einnahmen</h3><span>' +
      P.mio(BUDGET.totals.income) +
      "</span></div>" +
      rowsHtml(BUDGET.income.children, "income", BUDGET.totals.income, false) +
      "</div>" +
      '<div class="vb-group">' +
      '<div class="vb-group__head"><h3>Ausgaben</h3><span>' +
      P.mio(BUDGET.totals.expenses) +
      "</span></div>" +
      rowsHtml(BUDGET.expenses.children, "expense", BUDGET.totals.expenses, false) +
      "</div>"
    );
  }

  function detailPanel(kind, name) {
    var side = kind === "income" ? BUDGET.income : BUDGET.expenses;
    var group = P.findGroup(side, name);
    if (!group) return overviewPanel();

    var total = kind === "income" ? BUDGET.totals.income : BUDGET.totals.expenses;
    var levelName = kind === "income" ? "Einnahmeart" : "Aufgabengebiet";
    var children = group.children || [];
    var body;

    if (children.length) {
      body =
        '<div class="vb-group vb-group--' +
        kind +
        '">' +
        '<div class="vb-group__head"><h3>Unterebene</h3><span>' +
        children.length +
        " Konten</span></div>" +
        rowsHtml(children, kind, group.value, true) +
        "</div>";
    } else {
      body =
        '<p class="vb-empty">Für dieses Konto enthält der OGD-Datensatz keine weitere Gliederung. ' +
        "Es ist die tiefste Ebene.</p>";
    }

    return (
      '<div class="vb-panel__head">' +
      '<button class="vb-back" type="button" data-action="overview">&#8592; Alle Konten</button>' +
      '<p class="vb-kicker">' +
      levelName +
      "</p>" +
      "<h2>" +
      group.name +
      "</h2>" +
      '<p class="vb-sub">' +
      P.mio(group.value) +
      " · " +
      P.pct(group.value, total) +
      " der " +
      (kind === "income" ? "Einnahmen" : "Ausgaben") +
      "</p>" +
      "</div>" +
      body
    );
  }

  function init(container) {
    var selected = null;

    container.innerHTML =
      '<div class="vb-root">' +
      '  <header class="vb-masthead">' +
      '    <div class="vb-masthead__line">' +
      '      <p class="vb-kicker">Bundesfinanzen · Staatsrechnung 2025</p>' +
      "      " +
      P.badge() +
      "    </div>" +
      "    <h1>Der Bundeshaushalt auf zwei Blättern</h1>" +
      '    <table class="vb-statement">' +
      "      <tbody>" +
      '        <tr><th scope="row">Einnahmen</th><td>' +
      P.group(BUDGET.totals.income) +
      '</td><td class="vb-statement__unit">Mio. CHF</td></tr>' +
      '        <tr><th scope="row">Ausgaben</th><td>' +
      P.group(BUDGET.totals.expenses) +
      '</td><td class="vb-statement__unit">Mio. CHF</td></tr>' +
      '        <tr class="vb-statement__saldo"><th scope="row">Saldo</th><td>' +
      (BUDGET.totals.saldo > 0 ? "+" : "") +
      P.group(BUDGET.totals.saldo) +
      '</td><td class="vb-statement__unit">Mio. CHF</td></tr>' +
      "      </tbody>" +
      "    </table>" +
      "  </header>" +
      '  <main class="vb-main">' +
      '    <section class="vb-left">' +
      '      <div class="vb-left__head"><h2>Aufbau</h2><span>oben: Einnahmen · unten: Ausgaben</span></div>' +
      '      <div class="vb-chart" id="vb-chart"></div>' +
      '      <p class="vb-note">Einnahmen links, Ausgaben rechts. Knoten anklicken, um rechts die Unterebenen zu sehen.</p>' +
      "    </section>" +
      '    <section class="vb-panel" id="vb-panel" aria-live="polite"></section>' +
      "  </main>" +
      '  <footer class="vb-foot">Quelle: ' +
      BUDGET.meta.source +
      " · Werte in Mio. CHF, gerundet</footer>" +
      "</div>";

    var chartEl = container.querySelector("#vb-chart");
    var panelEl = container.querySelector("#vb-panel");
    var instance = P.chart(chartEl, 440);
    var lastWidth = 0;

    function renderPanel() {
      panelEl.innerHTML = selected
        ? detailPanel(selected.kind, selected.name)
        : overviewPanel();
    }

    function paint() {
      if (instance) {
        lastWidth = chartEl.clientWidth || lastWidth || 800;
        instance.setOption(option(selected, lastWidth), true);
        instance.resize();
      }
      renderPanel();
    }

    if (instance) {
      window.addEventListener("resize", function () {
        if (Math.abs((chartEl.clientWidth || 0) - lastWidth) > 80) paint();
      });
    }

    function select(kind, name) {
      if (!name) {
        selected = null;
      } else if (selected && selected.kind === kind && selected.name === name) {
        selected = null;
      } else {
        selected = { kind: kind, name: name };
      }
      paint();
    }

    if (instance) {
      instance.on("click", function (params) {
        if (params.dataType !== "node" || !params.data) return;
        var d = params.data;
        if (d.kind === "bund") {
          select(null, null);
          return;
        }
        select(d.kind, d.disp);
      });
    }

    panelEl.addEventListener("click", function (event) {
      var action = event.target.closest("[data-action='overview']");
      if (action) {
        select(null, null);
        return;
      }
      var row = event.target.closest(".vb-row");
      if (row) select(row.getAttribute("data-kind"), row.getAttribute("data-name"));
    });

    paint();
  }

  window.Variants = window.Variants || {};
  window.Variants.B = { name: "Kontenblick", init: init };
})();
