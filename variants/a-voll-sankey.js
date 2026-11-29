// PROTOTYPE: throwaway UI exploration for bund-finanzfluss
// Variante A — "Voll-Sankey": Einnahmen links, Bund in der Mitte, Ausgaben rechts.
// Alle Einnahmen-Labels stehen in einer Spalte am linken Rand. Zweckgebundene
// Bänder laufen in einem Zug vom linken Einnahmenknoten zum Ziel am rechten Rand
// (keine Zwischenknoten) und tragen ihren Namen ebenfalls am linken Rand.
// Klick auf einen Knoten = Fokus; bei Ausgaben bleiben nur die beteiligten
// Steuern links und die Unterebene rechts. Brotkrumen führen zurück.

(function () {
  "use strict";

  var P = window.PROTO;

  var PALETTE = [
    "#0f5c6b",
    "#1d7f8c",
    "#2f9e8f",
    "#57a95b",
    "#8db04a",
    "#c9a227",
    "#d9822b",
    "#d95f4b",
    "#b74d6b",
    "#7a5a9e",
    "#4b6f9e",
    "#6d7b86",
  ];

  var EARMARK_NODE = "#c98a12";
  var EARMARK_NODE_DARK = "#7c5104";
  var EARMARK_LINK = "#d9a441";
  var SUMMARY_NODE = "#95a3a7";
  var RESIDUAL_INCOME = "Übrige Einnahmen";

  var lastBands = [];
  var lastIncome = [];
  var lastRight = [];
  var lastBandView = { maxWidth: 150, narrow: false, step: 20 };
  var lastRightView = { maxWidth: 200, narrow: false };

  function shade(hex, t) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    r = Math.round(r + (255 - r) * t);
    g = Math.round(g + (255 - g) * t);
    b = Math.round(b + (255 - b) * t);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function add(a, b) {
    return Math.round(((a || 0) + b) * 10) / 10;
  }

  function amountShort(value) {
    return value >= 1000 ? (value / 1000).toFixed(1) + " Mrd." : P.group(value) + " Mio.";
  }

  function labelAmount(value) {
    return amountShort(value);
  }

  function metrics(width) {
    width = width || 1000;
    var labelWidth = Math.round(Math.min(210, Math.max(92, width * 0.18)));
    return {
      width: width,
      labelWidth: labelWidth,
      truncLen: labelWidth < 130 ? 16 : 26,
      narrow: labelWidth < 130,
      leftMargin: Math.round(Math.min(230, Math.max(120, width * 0.16))),
      rightMargin: labelWidth + 14,
    };
  }

  function sourceSpan(rule) {
    return (
      '<span style="border-bottom:1px dotted rgba(255,255,255,.45);cursor:help" title="' +
      rule.sourceUrl +
      '">' +
      rule.source +
      "</span>"
    );
  }

  function legalSpan(rule) {
    return (
      '<span style="border-bottom:1px dotted rgba(255,255,255,.35);cursor:help" title="' +
      rule.legalUrl +
      '">' +
      rule.legal +
      "</span>"
    );
  }

  function sourcesHtml(rules) {
    var seen = {};
    var out = [];
    rules.forEach(function (rule) {
      if (seen[rule.sourceUrl]) return;
      seen[rule.sourceUrl] = true;
      out.push(sourceSpan(rule));
    });
    return out.join("<br>");
  }

  function focusLabel(text, narrow) {
    return {
      position: "top",
      align: "center",
      distance: 8,
      color: "#0d1f26",
      backgroundColor: "rgba(255,255,255,0.95)",
      padding: [3, 7],
      borderRadius: 3,
      fontSize: 12,
      fontWeight: 700,
      width: narrow ? 150 : 220,
      overflow: "truncate",
      formatter: text,
    };
  }

  function fullGroupOf(side, name) {
    for (var i = 0; i < side.children.length; i++) {
      var group = side.children[i];
      if (group.name === name) return group;
      if (
        group.children &&
        group.children.some(function (child) {
          return child.name === name;
        })
      ) {
        return group;
      }
    }
    return null;
  }

  function computeBands() {
    var bands = [];
    var index = {};
    var outBySource = {};
    var byExpense = {};
    (BUDGET.earmarks || []).forEach(function (rule) {
      var source = fullGroupOf(BUDGET.income, rule.tax);
      var target = fullGroupOf(BUDGET.expenses, rule.expense);
      if (!source || !target) return;
      var key = source.name + "||" + rule.purpose + "||" + target.name;
      if (!index[key]) {
        index[key] = {
          source: source.name,
          target: target.name,
          purpose: rule.purpose,
          purposeLabel: rule.purposeLabel,
          binding: rule.binding || "Zweckbindung",
          amount: 0,
          rules: [],
        };
        bands.push(index[key]);
      }
      index[key].amount = add(index[key].amount, rule.amount);
      index[key].rules.push(rule);
      outBySource[source.name] = add(outBySource[source.name], rule.amount);
      byExpense[target.name] = add(byExpense[target.name], rule.amount);
    });
    return { bands: bands, outBySource: outBySource, byExpense: byExpense };
  }

  function tooltipBase(formatter) {
    return {
      trigger: "item",
      backgroundColor: "#0d1f26",
      borderWidth: 0,
      padding: [9, 12],
      textStyle: { color: "#ffffff", fontSize: 12 },
      extraCssText: "border-radius:4px;box-shadow:0 8px 26px rgba(10,30,40,.3);max-width:340px",
      formatter: formatter,
    };
  }

  function seriesBase(nodes, links, m, gap) {
    return {
      type: "sankey",
      left: m.leftMargin,
      right: m.rightMargin,
      top: 26,
      bottom: 24,
      nodeWidth: 16,
      nodeGap: gap || 30,
      nodeAlign: "justify",
      layoutIterations: 24,
      draggable: false,
      emphasis: { focus: "adjacency" },
      data: nodes,
      links: links,
      label: { overflow: "truncate", width: m.labelWidth },
      lineStyle: { color: "gradient", opacity: 0.4, curveness: 0.5 },
    };
  }

  function bandTooltip(band) {
    var html =
      "<b>" +
      band.binding +
      ": " +
      band.purposeLabel +
      "</b><br>" +
      P.mio(band.amount) +
      ' <span style="opacity:.7">· ' +
      P.pct(band.amount, BUDGET.totals.income) +
      " der Einnahmen</span><br>";
    band.rules.forEach(function (rule) {
      html +=
        '<span style="opacity:.95">' +
        rule.base +
        " " +
        P.group(rule.amount) +
        ' <span style="opacity:.75">(' +
        P.pct(rule.amount, rule.baseValue) +
        ")</span> · " +
        rule.rule +
        "</span><br>";
    });
    html +=
      '<span style="font-size:11px">' +
      sourceSpan(band.rules[0]) +
      "<br>" +
      legalSpan(band.rules[0]) +
      "</span>";
    return html;
  }

  function incomeTooltipBase(node) {
    return (
      "<b>" +
      node.disp +
      "</b><br>" +
      P.mio(node.value) +
      "<br><span style='opacity:.75'>" +
      P.pct(node.value, node.total) +
      " der " +
      (node.kind === "income" ? "Einnahmen" : "Ausgaben") +
      "</span>"
    );
  }

  function buildOverview(width) {
    var m = metrics(width);
    var computed = computeBands();
    var bands = computed.bands;
    var outBySource = computed.outBySource;
    var byExpense = computed.byExpense;

    var nodes = [];
    var links = [];

    BUDGET.income.children.forEach(function (item, index) {
      nodes.push({
        name: "i|" + item.name,
        value: item.value,
        disp: item.name,
        kind: "income",
        depth: 0,
        total: BUDGET.totals.income,
        hasChildren: !!(item.children && item.children.length),
        itemStyle: { color: PALETTE[index % PALETTE.length], borderWidth: 0 },
        label: { show: false },
      });
      var toBund = Math.round((item.value - (outBySource[item.name] || 0)) * 10) / 10;
      if (toBund > 0.05) links.push({ source: "i|" + item.name, target: "bund", value: toBund });
    });

    BUDGET.expenses.children.forEach(function (item, index) {
      nodes.push({
        name: "e|" + item.name,
        value: item.value,
        disp: item.name,
        kind: "expense",
        depth: 2,
        total: BUDGET.totals.expenses,
        hasChildren: !!(item.children && item.children.length),
        itemStyle: { color: PALETTE[(index + 2) % PALETTE.length], borderWidth: 0 },
        label: { show: false },
      });
      var fromBund = Math.round((item.value - (byExpense[item.name] || 0)) * 10) / 10;
      if (fromBund > 0.05) links.push({ source: "bund", target: "e|" + item.name, value: fromBund });
    });

    nodes.push({
      name: "bund",
      disp: "Bund",
      kind: "bund",
      depth: 1,
      total: BUDGET.totals.income,
      itemStyle: { color: "#0d1f26", borderWidth: 0 },
      label: {
        position: "inside",
        rotate: 90,
        color: "#ffffff",
        fontSize: 12,
        fontWeight: 600,
        formatter: "Bund",
      },
    });

    bands.forEach(function (band) {
      links.push({
        source: "i|" + band.source,
        target: "e|" + band.target,
        value: band.amount,
        earmark: true,
        band: band,
        lineStyle: { color: EARMARK_LINK, opacity: 0.68, curveness: 0.55 },
      });
    });

    function nodeTooltip(node) {
      if (node.kind === "bund") {
        return (
          "<b>Bund</b><br>Einnahmen " +
          P.mio(BUDGET.totals.income) +
          "<br>Ausgaben " +
          P.mio(BUDGET.totals.expenses) +
          "<br><span style='opacity:.75'>davon zweckgebunden " +
          P.mio(BUDGET.earmarksTotal) +
          "</span><br><span style='opacity:.65'>Klick: zurück zur Übersicht</span>"
        );
      }
      var html = incomeTooltipBase(node);
      var ownBands = bands.filter(function (band) {
        return band.source === node.disp;
      });
      if (ownBands.length) {
        html +=
          "<br><span style='opacity:.9'>davon zweckgebunden: " +
          ownBands
            .map(function (band) {
              return P.group(band.amount) + " an " + band.purposeLabel;
            })
            .join(", ") +
          "</span>";
        html +=
          '<br><span style="font-size:11px">' +
          sourcesHtml(
            ownBands.reduce(function (all, band) {
              return all.concat(band.rules);
            }, [])
          ) +
          "</span>";
      }
      if (byExpense[node.disp]) {
        html +=
          "<br><span style='opacity:.9'>davon " +
          P.group(byExpense[node.disp]) +
          " zweckgebunden finanziert</span>";
      }
      if (node.hasChildren) html += "<br><span style='opacity:.65'>Klick: Fokus auf diesen Knoten</span>";
      return html;
    }

    function edgeTooltip(link) {
      if (link.band) return bandTooltip(link.band);
      return (
        '<span style="opacity:.75">' +
        String(link.source).slice(2) +
        " → " +
        String(link.target).slice(2) +
        "</span><br>" +
        P.mio(link.value)
      );
    }

    lastBands = bands;
    lastIncome = nodes
      .filter(function (node) {
        return node.kind === "income";
      })
      .map(function (node) {
        return {
          name: node.name,
          disp: node.disp,
          value: node.value,
          kind: node.kind,
          hasChildren: node.hasChildren,
          tooltip: nodeTooltip(node),
        };
      });
    lastBandView = { maxWidth: m.leftMargin - 12, narrow: m.narrow, step: 20 };
    lastRight = nodes
      .filter(function (node) {
        return node.kind === "expense";
      })
      .map(function (node) {
        return {
          name: node.name,
          label: node.kind === "summary" ? "Ausgaben" : node.disp,
          value: node.value,
          kind: node.kind,
          hasChildren: node.hasChildren,
          tooltip: nodeTooltip(node),
        };
      });
    lastRightView = { maxWidth: m.labelWidth + 4, narrow: m.narrow };

    return {
      bands: bands,
      option: {
        animationDuration: 420,
        animationEasing: "cubicOut",
        tooltip: tooltipBase(function (p) {
          if (p.dataType === "edge") return edgeTooltip(p.data);
          return nodeTooltip(p.data);
        }),
        series: [seriesBase(nodes, links, m)],
      },
    };
  }

  function buildExpenseFocus(focus, width) {
    var m = metrics(width);
    var group = P.findGroup(BUDGET.expenses, focus.name);
    var fiscal = P.findGroup(BUDGET.income, "Fiskaleinnahmen");
    if (!group || !group.children || !group.children.length || !fiscal || !fiscal.children) {
      return buildOverview(width);
    }

    var relevant = fiscal.children.filter(function (tax) {
      var rules = (BUDGET.earmarks || []).filter(function (rule) {
        return rule.tax === tax.name;
      });
      if (!rules.length) return true;
      return rules.some(function (rule) {
        return group.children.some(function (child) {
          return child.name === rule.expense;
        });
      });
    });

    var otherIncome = BUDGET.income.children
      .filter(function (g) {
        return g.name !== fiscal.name;
      })
      .reduce(function (sum, g) {
        return sum + g.value;
      }, 0);

    var incomeItems = relevant.map(function (tax) {
      return { name: tax.name, value: tax.value };
    });
    incomeItems.push({
      name: RESIDUAL_INCOME,
      value: Math.round(otherIncome * 10) / 10,
      residual: true,
    });

    var visible = {};
    incomeItems.forEach(function (item) {
      visible[item.name] = true;
    });

    var bands = [];
    var outBySource = {};
    var childEarmarks = {};

    (BUDGET.earmarks || []).forEach(function (rule) {
      if (!visible[rule.tax]) return;
      var childName = null;
      group.children.forEach(function (child) {
        if (child.name === rule.expense) childName = child.name;
      });
      if (!childName) return;
      bands.push({
        source: rule.tax,
        target: childName,
        purpose: rule.purpose,
        purposeLabel: rule.purposeLabel,
        binding: rule.binding || "Zweckbindung",
        amount: rule.amount,
        rules: [rule],
      });
      outBySource[rule.tax] = add(outBySource[rule.tax], rule.amount);
      childEarmarks[childName] = add(childEarmarks[childName], rule.amount);
    });

    var nodes = [];
    var links = [];
    var bundIn = 0;

    incomeItems.forEach(function (item, index) {
      var ownRules = (BUDGET.earmarks || []).filter(function (rule) {
        return rule.tax === item.name;
      });
      nodes.push({
        name: "i|" + item.name,
        value: item.value,
        disp: item.name,
        kind: "income",
        depth: 0,
        total: BUDGET.totals.income,
        residual: !!item.residual,
        earmarkRules: ownRules,
        itemStyle: {
          color: item.residual ? "#8a9a9e" : PALETTE[index % PALETTE.length],
          borderWidth: 0,
        },
        label: { show: false },
      });
      var toBund = Math.round((item.value - (outBySource[item.name] || 0)) * 10) / 10;
      if (toBund > 0.05) {
        links.push({ source: "i|" + item.name, target: "bund", value: toBund });
        bundIn = add(bundIn, toBund);
      }
    });

    var focusPool = Math.round(
      (group.value - group.children.reduce(function (sum, child) {
        return sum + (childEarmarks[child.name] || 0);
      }, 0)) * 10
    ) / 10;
    var hiddenRest = Math.round((bundIn - focusPool) * 10) / 10;

    nodes.push({
      name: "bund",
      disp: "Bund",
      kind: "bund",
      depth: 1,
      total: BUDGET.totals.income,
      itemStyle: { color: "#0d1f26", borderWidth: 0 },
      label: {
        position: "inside",
        rotate: 90,
        color: "#ffffff",
        fontSize: 12,
        fontWeight: 600,
        formatter: "Bund",
      },
    });

    if (hiddenRest > 0.05) {
      nodes.push({
        name: "h|rest",
        value: hiddenRest,
        disp: "Übrige Ausgaben (ausgeblendet)",
        kind: "hidden",
        depth: 2,
        itemStyle: { opacity: 0 },
        label: { show: false },
        silent: true,
      });
      links.push({
        source: "bund",
        target: "h|rest",
        value: hiddenRest,
        hidden: true,
        silent: true,
        lineStyle: { opacity: 0 },
      });
    }

    group.children.forEach(function (child, index) {
      nodes.push({
        name: "e|" + child.name,
        value: child.value,
        disp: child.name,
        kind: "expense",
        depth: 2,
        total: group.value,
        itemStyle: { color: PALETTE[(index + 2) % PALETTE.length], borderWidth: 0 },
        label: { show: false },
      });
      var fromBund = Math.round((child.value - (childEarmarks[child.name] || 0)) * 10) / 10;
      if (fromBund > 0.05) links.push({ source: "bund", target: "e|" + child.name, value: fromBund });
    });

    bands.forEach(function (band) {
      links.push({
        source: "i|" + band.source,
        target: "e|" + band.target,
        value: band.amount,
        earmark: true,
        band: band,
        lineStyle: { color: EARMARK_LINK, opacity: 0.68, curveness: 0.55 },
      });
    });

    function nodeTooltip(node) {
      if (node.kind === "hidden") return "";
      if (node.kind === "bund") {
        return (
          "<b>Bund</b><br>Einnahmen " +
          P.mio(BUDGET.totals.income) +
          "<br>Ausgaben " +
          P.mio(BUDGET.totals.expenses) +
          "<br><span style='opacity:.75'>Im Fokus ist nur " +
          group.name +
          " sichtbar; der Rest ist ausgeblendet.</span><br><span style='opacity:.65'>Klick: zurück zur Gesamtansicht</span>"
        );
      }
      var html = incomeTooltipBase(node);
      if (node.kind === "expense" && childEarmarks[node.disp]) {
        html +=
          "<br><span style='opacity:.9'>davon " +
          P.group(childEarmarks[node.disp]) +
          " zweckgebunden finanziert</span>";
      }
      if (node.kind === "income" && node.earmarkRules && node.earmarkRules.length) {
        html +=
          "<br><span style='opacity:.9'>davon zweckgebunden: " +
          node.earmarkRules
            .map(function (rule) {
              return P.group(rule.amount) + " an " + rule.purposeLabel;
            })
            .join(", ") +
          "</span>";
        html +=
          '<br><span style="font-size:11px">' +
          sourcesHtml(node.earmarkRules) +
          "</span>";
      }
      if (node.residual) {
        html += "<br><span style='opacity:.7'>Summe der übrigen Einnahmearten</span>";
      }
      return html;
    }

    function edgeTooltip(link) {
      if (link.hidden) return "";
      if (link.band) return bandTooltip(link.band);
      return (
        '<span style="opacity:.75">' +
        String(link.source).slice(2) +
        " → " +
        String(link.target).slice(2) +
        "</span><br>" +
        P.mio(link.value)
      );
    }

    lastBands = bands;
    lastIncome = nodes
      .filter(function (node) {
        return node.kind === "income";
      })
      .map(function (node) {
        return {
          name: node.name,
          disp: node.disp,
          value: node.value,
          kind: node.kind,
          hasChildren: node.hasChildren,
          tooltip: nodeTooltip(node),
        };
      });
    lastBandView = { maxWidth: m.leftMargin - 12, narrow: m.narrow, step: 20 };
    lastRight = nodes
      .filter(function (node) {
        return node.kind === "expense";
      })
      .map(function (node) {
        return {
          name: node.name,
          label: node.kind === "summary" ? "Ausgaben" : node.disp,
          value: node.value,
          kind: node.kind,
          hasChildren: node.hasChildren,
          tooltip: nodeTooltip(node),
        };
      });
    lastRightView = { maxWidth: m.labelWidth + 4, narrow: m.narrow };

    return {
      bands: bands,
      option: {
        animationDuration: 420,
        animationEasing: "cubicOut",
        tooltip: tooltipBase(function (p) {
          if (p.dataType === "edge") return edgeTooltip(p.data);
          return nodeTooltip(p.data);
        }),
        series: [seriesBase(nodes, links, m, 30)],
      },
    };
  }

  function buildIncomeFocus(focus, width) {
    var m = metrics(width);
    var group = P.findGroup(BUDGET.income, focus.name);
    if (!group || !group.children || !group.children.length) return buildOverview(width);

    var nodes = [];
    var links = [];

    group.children.forEach(function (child, index) {
      nodes.push({
        name: "i|" + child.name,
        value: child.value,
        disp: child.name,
        kind: "income",
        depth: 0,
        total: group.value,
        earmarkRules: (BUDGET.earmarks || []).filter(function (rule) {
          return rule.tax === child.name;
        }),
        itemStyle: { color: PALETTE[index % PALETTE.length], borderWidth: 0 },
        label: { show: false },
      });
      links.push({ source: "i|" + child.name, target: "f|" + group.name, value: child.value });
    });

    nodes.push({
      name: "f|" + group.name,
      value: group.value,
      disp: group.name,
      kind: "focus",
      depth: 1,
      total: BUDGET.totals.income,
      itemStyle: { color: "#0d1f26", borderWidth: 0 },
      label: focusLabel(group.name, m.narrow),
    });

    nodes.push({
      name: "s|Ausgaben",
      value: group.value,
      disp: "Ausgaben (Ausschnitt)",
      kind: "summary",
      depth: 2,
      total: group.value,
      note: "Rechnerischer Ausschnitt der Ausgaben in Höhe der fokussierten Einnahme. Die Ausgaben selbst sind hier nicht aufgeschlüsselt.",
      itemStyle: { color: SUMMARY_NODE, borderWidth: 0 },
      label: { show: false },
    });
    links.push({ source: "f|" + group.name, target: "s|Ausgaben", value: group.value });

    function nodeTooltip(node) {
      if (node.kind === "focus") {
        return (
          "<b>" +
          node.disp +
          "</b><br>" +
          P.mio(node.value) +
          "<br><span style='opacity:.75'>" +
          P.pct(node.value, node.total) +
          " der Einnahmen · " +
          group.children.length +
          " Steuerarten</span><br><span style='opacity:.65'>Klick: zurück zur Gesamtansicht</span>"
        );
      }
      var html = incomeTooltipBase(node);
      if (node.earmarkRules && node.earmarkRules.length) {
        html +=
          "<br><span style='opacity:.9'>davon zweckgebunden: " +
          node.earmarkRules
            .map(function (rule) {
              return P.group(rule.amount) + " an " + rule.purposeLabel;
            })
            .join(", ") +
          "</span>";
        html +=
          '<br><span style="font-size:11px">' +
          sourcesHtml(node.earmarkRules) +
          "</span>";
      }
      if (node.note) html += "<br><span style='opacity:.75'>" + node.note + "</span>";
      return html;
    }

    lastBands = [];
    lastIncome = nodes
      .filter(function (node) {
        return node.kind === "income";
      })
      .map(function (node) {
        return {
          name: node.name,
          disp: node.disp,
          value: node.value,
          kind: node.kind,
          hasChildren: node.hasChildren,
          tooltip: nodeTooltip(node),
        };
      });
    lastBandView = { maxWidth: m.leftMargin - 12, narrow: m.narrow, step: 20 };
    lastRight = nodes
      .filter(function (node) {
        return node.kind === "summary";
      })
      .map(function (node) {
        return {
          name: node.name,
          label: node.kind === "summary" ? "Ausgaben" : node.disp,
          value: node.value,
          kind: node.kind,
          hasChildren: node.hasChildren,
          tooltip: nodeTooltip(node),
        };
      });
    lastRightView = { maxWidth: m.labelWidth + 4, narrow: m.narrow };

    return {
      bands: [],
      option: {
        animationDuration: 420,
        animationEasing: "cubicOut",
        tooltip: tooltipBase(function (p) {
          if (p.dataType === "edge") {
            return (
              '<span style="opacity:.75">' +
              String(p.data.source).slice(2) +
              " → " +
              String(p.data.target).slice(2) +
              "</span><br>" +
              P.mio(p.data.value)
            );
          }
          return nodeTooltip(p.data);
        }),
        series: [seriesBase(nodes, links, m, 30)],
      },
    };
  }

  function crumbHtml(focus) {
    if (!focus) return '<span class="va-crumb">Ebene 1 · Aufgabengebiete und Einnahmearten</span>';
    var group = P.findGroup(focus.side === "income" ? BUDGET.income : BUDGET.expenses, focus.name);
    var total = focus.side === "income" ? BUDGET.totals.income : BUDGET.totals.expenses;
    var value = group ? group.value : 0;
    return (
      '<span class="va-crumb">' +
      '<span class="va-crumb__root">' +
      (focus.side === "income" ? "Einnahmen" : "Ausgaben") +
      "</span>" +
      '<span class="va-crumb__sep">›</span>' +
      "<strong>" +
      focus.name +
      "</strong>" +
      '<span class="va-scope">Ausschnitt ' +
      P.group(value) +
      " von " +
      P.group(total) +
      " · " +
      P.pct(value, total) +
      "</span>" +
      "</span>"
    );
  }

  function init(container) {
    var state = { focus: null };

    container.innerHTML =
      '<div class="va-root">' +
      '  <header class="va-head">' +
      '    <div class="va-kickerline">' +
      '      <p class="va-eyebrow">Bundesfinanzen · Staatsrechnung 2025</p>' +
      "      " +
      P.badge() +
      "    </div>" +
      "    <h1>Wohin fliesst das Bundesgeld?</h1>" +
      '    <dl class="va-figures">' +
      '      <div><dt>Einnahmen</dt><dd>' +
      P.mio(BUDGET.totals.income) +
      "</dd></div>" +
      '      <div><dt>Ausgaben</dt><dd>' +
      P.mio(BUDGET.totals.expenses) +
      "</dd></div>" +
      '      <div><dt>Saldo</dt><dd class="va-figures__saldo">' +
      P.signedMio(BUDGET.totals.saldo) +
      "</dd></div>" +
      "    </dl>" +
      "  </header>" +
      '  <div class="va-bar">' +
      '    <span class="va-crumbs" id="va-crumb"></span>' +
      '    <button class="va-back" id="va-back" type="button" hidden>&#8592; zurück</button>' +
      '    <span class="va-hint" id="va-hint">Klick auf einen Knoten = Fokus</span>' +
      "  </div>" +
      '  <div class="va-legend" id="va-legend">' +
      '    <span class="va-legend__band" aria-hidden="true"></span>' +
      "    <span><b>Gebundene Einnahmen:</b> " +
      P.group(BUDGET.earmarksTotal) +
      " Mio. CHF (" +
      P.pct(BUDGET.earmarksTotal, BUDGET.totals.income) +
      ") fliessen per Gesetz direkt an AHV, Kantone und Strassen – am Bundespool vorbei. Quellen in den Tooltips.</span>" +
      "  </div>" +
      '  <div class="va-chart-wrap" id="va-chart-wrap">' +
      '    <div class="va-chart" id="va-chart"></div>' +
      '    <div class="va-band-labels" id="va-band-labels" aria-hidden="true"></div>' +
      '    <div class="va-label-tip" id="va-label-tip" hidden></div>' +
      "  </div>" +
      '  <footer class="va-foot">Quelle: ' +
      BUDGET.meta.source +
      " · " +
      BUDGET.meta.label +
      " · Werte in Mio. CHF</footer>" +
      "</div>";

    var chartEl = container.querySelector("#va-chart");
    var wrapEl = container.querySelector("#va-chart-wrap");
    var labelsEl = container.querySelector("#va-band-labels");
    var tipEl = container.querySelector("#va-label-tip");
    var crumbEl = container.querySelector("#va-crumb");
    var backEl = container.querySelector("#va-back");
    var hintEl = container.querySelector("#va-hint");
    var legendEl = container.querySelector("#va-legend");
    var instance = P.chart(chartEl, 480);
    if (!instance) return;
    var lastWidth = 0;

    function hideTip() {
      tipEl.hidden = true;
    }

    function showTip(html, el) {
      tipEl.innerHTML = html;
      tipEl.hidden = false;
      var wrapW = wrapEl.clientWidth;
      var wrapH = wrapEl.clientHeight;
      var w = tipEl.offsetWidth;
      var h = tipEl.offsetHeight;
      var left;
      if (lastBandView.narrow) {
        left = 6;
      } else {
        left = el.offsetLeft + el.offsetWidth + 8;
        if (left + w > wrapW - 6) left = Math.max(6, el.offsetLeft - w - 8);
      }
      var top = lastBandView.narrow ? el.offsetTop + el.offsetHeight + 6 : el.offsetTop;
      if (top + h > wrapH - 6) top = Math.max(6, wrapH - h - 6);
      tipEl.style.left = left + "px";
      tipEl.style.top = top + "px";
      tipEl.style.maxWidth = Math.min(320, wrapW - 12) + "px";
    }

    function setHighlight(dataIndex, on) {
      if (dataIndex == null) return;
      instance.dispatchAction({
        type: on ? "highlight" : "downplay",
        seriesIndex: 0,
        dataIndex: dataIndex,
      });
    }

    function activateNode(node) {
      if (!node || !node.hasChildren || state.focus) return;
      if (node.kind !== "income" && node.kind !== "expense") return;
      state.focus = { side: node.kind, name: node.disp };
      paint();
    }

    function attachTip(el, html, node) {
      el.addEventListener("mouseenter", function () {
        showTip(html, el);
        if (node) setHighlight(node.dataIndex, true);
      });
      el.addEventListener("mouseleave", function () {
        hideTip();
        if (node) setHighlight(node.dataIndex, false);
      });
      el.addEventListener("click", function (event) {
        event.stopPropagation();
        if (node && node.hasChildren && !state.focus) {
          hideTip();
          activateNode(node);
        } else {
          showTip(html, el);
        }
      });
    }

    function placeLabels() {
      labelsEl.innerHTML = "";
      hideTip();
      var model = instance.getModel();
      var series = model && model.getSeriesByIndex(0);
      var graph = series && series.getGraph && series.getGraph();
      if (!graph || !series) return;
      var layoutInfo = series.layoutInfo || { x: 0, y: 0 };
      var data = series.getData();
      var entries = [];

      for (var i = 0; i < data.count(); i++) {
        var name = data.getName(i);
        if (!name || name.indexOf("i|") !== 0) continue;
        var layout = data.getItemLayout(i);
        if (!layout) continue;
        var info = null;
        for (var j = 0; j < lastIncome.length; j++) {
          if (lastIncome[j].name === name) {
            info = lastIncome[j];
            break;
          }
        }
        if (!info) continue;
        entries.push({
          kind: "income",
          y: layoutInfo.y + layout.y + layout.dy / 2,
          info: info,
          dataIndex: i,
        });
      }

      var bandGroups = {};
      graph.edges.forEach(function (edge) {
        var source = edge.node1 && data.getName(edge.node1.dataIndex);
        var target = edge.node2 && data.getName(edge.node2.dataIndex);
        if (!source || !target || source.indexOf("i|") !== 0 || target.indexOf("e|") !== 0) return;
        var band = null;
        for (var k = 0; k < lastBands.length; k++) {
          if ("i|" + lastBands[k].source === source && "e|" + lastBands[k].target === target) {
            band = lastBands[k];
            break;
          }
        }
        if (!band) return;
        var nl = edge.node1.getLayout && edge.node1.getLayout();
        var el2 = edge.getLayout && edge.getLayout();
        if (!nl || !el2) return;
        var sourceY = layoutInfo.y + nl.y + el2.sy + el2.dy / 2;
        var key = band.target + "|" + band.purpose;
        var group = bandGroups[key];
        if (!group) {
          group = { bands: [], total: 0, mainAmount: -1, y: sourceY, rules: [] };
          bandGroups[key] = group;
        }
        group.bands.push(band);
        group.total = Math.round((group.total + band.amount) * 10) / 10;
        group.rules = group.rules.concat(band.rules);
        if (band.amount > group.mainAmount) {
          group.mainAmount = band.amount;
          group.y = sourceY;
        }
      });
      Object.keys(bandGroups).forEach(function (key) {
        var group = bandGroups[key];
        var first = group.bands[0];
        entries.push({
          kind: "band",
          y: group.y,
          band: {
            purpose: first.purpose,
            purposeLabel: first.purposeLabel,
            binding: first.binding,
            amount: group.total,
            rules: group.rules,
          },
        });
      });

      for (var r = 0; r < data.count(); r++) {
        var rn = data.getName(r);
        if (!rn || (rn.indexOf("e|") !== 0 && rn.indexOf("s|") !== 0)) continue;
        var ri = null;
        for (var rj = 0; rj < lastRight.length; rj++) {
          if (lastRight[rj].name === rn) {
            ri = lastRight[rj];
            break;
          }
        }
        if (!ri) continue;
        var rl = data.getItemLayout(r);
        if (!rl) continue;
        var rnode = {
          kind: ri.kind,
          disp: ri.label,
          hasChildren: ri.hasChildren,
          dataIndex: r,
        };
        var rspan = document.createElement("span");
        rspan.className =
          "va-label va-label--right" +
          (ri.hasChildren && !state.focus ? " va-label--action" : "");
        rspan.textContent =
          P.truncate(ri.label, lastRightView.narrow ? 8 : 18) +
          "  " +
          labelAmount(ri.value);
        attachTip(rspan, ri.tooltip, rnode);
        rspan.style.left = layoutInfo.x + rl.x + rl.dx + 6 + "px";
        rspan.style.top = layoutInfo.y + rl.y + rl.dy / 2 + "px";
        rspan.style.maxWidth = lastRightView.maxWidth + "px";
        labelsEl.appendChild(rspan);
      }

      entries.sort(function (a, b) {
        return a.y - b.y;
      });

      var step = lastBandView.step;
      var minY = 12;
      entries.forEach(function (entry) {
        entry.y = Math.max(entry.y, minY);
        minY = entry.y + step;
        var span = document.createElement("span");
        if (entry.kind === "income") {
          var node = {
            kind: entry.info.kind,
            disp: entry.info.disp,
            hasChildren: entry.info.hasChildren,
            dataIndex: entry.dataIndex,
          };
          span.className =
            "va-label va-label--income" +
            (node.hasChildren && !state.focus ? " va-label--action" : "");
          var main = document.createElement("span");
          main.className = "va-label__main";
          main.textContent =
            P.truncate(entry.info.disp, lastBandView.narrow ? 9 : 24) +
            "  " +
            labelAmount(entry.info.value);
          span.appendChild(main);
          attachTip(span, entry.info.tooltip, node);
        } else {
          span.className = "va-label va-label--band";
          span.textContent =
            entry.band.purposeLabel.split(" (")[0] + " " + labelAmount(entry.band.amount);
          attachTip(span, bandTooltip(entry.band), null);
        }
        span.style.left = "6px";
        span.style.top = entry.y + "px";
        span.style.maxWidth = lastBandView.maxWidth + "px";
        labelsEl.appendChild(span);
      });
    }

    function paint() {
      lastWidth = chartEl.clientWidth || lastWidth || 1000;
      hideTip();
      var built;
      if (state.focus && state.focus.side === "income") {
        built = buildIncomeFocus(state.focus, lastWidth);
      } else if (state.focus) {
        built = buildExpenseFocus(state.focus, lastWidth);
      } else {
        built = buildOverview(lastWidth);
      }
      lastBands = built.bands;
      instance.setOption(built.option, true);
      crumbEl.innerHTML = crumbHtml(state.focus);
      backEl.hidden = !state.focus;
      legendEl.hidden = !!state.focus;
      hintEl.textContent = state.focus
        ? "Klick auf den Mittelknoten = zurück"
        : "Klick auf einen Knoten = Fokus";
      instance.resize();
      labelsEl.innerHTML = "";
      window.requestAnimationFrame(placeLabels);
    }

    instance.on("finished", placeLabels);

    window.addEventListener("resize", function () {
      if (Math.abs((chartEl.clientWidth || 0) - lastWidth) > 80) paint();
      else window.requestAnimationFrame(placeLabels);
    });

    instance.on("click", function (params) {
      hideTip();
      if (params.dataType !== "node" || !params.data) return;
      var d = params.data;
      if (d.kind === "bund" || d.kind === "focus") {
        state.focus = null;
        paint();
        return;
      }
      activateNode({
        kind: d.kind,
        disp: d.disp,
        hasChildren: d.hasChildren,
      });
    });

    backEl.addEventListener("click", function () {
      state.focus = null;
      paint();
    });

    paint();

    window.requestAnimationFrame(function () {
      instance.resize();
      placeLabels();
    });
  }

  window.Variants = window.Variants || {};
  window.Variants.A = { name: "Voll-Sankey", init: init };
})();
