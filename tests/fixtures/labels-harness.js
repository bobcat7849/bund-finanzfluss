/**
 * Testfixtur für das Label-Overlay (#6): baut Chart + Overlay mit dem echten
 * Datensatz aus data/budget.js. Kein Produktionscode; nur die Headless-Prüfung
 * (tests/acceptance/labels.test.mjs) lädt diese Seite.
 *
 * `?xss=1` benennt eine Einnahme und einen Regeltext mit Markup, damit der
 * Escaping-Test im DOM prüfen kann, dass kein Element aus Datenstrings entsteht.
 */
import { buildModel } from "../../js/model.js";
import { createChart } from "../../js/chart.js";
import { createLabels } from "../../js/labels.js";
import { createFocusState, describeFocus } from "../../js/main.js";

const XSS = '<img src=x onerror="window.__xss=1">';

function withXss(budget) {
  const copy = JSON.parse(JSON.stringify(budget));
  const group = (copy.income.children || []).find((item) => (item.children || []).length);
  if (group && group.children.length) {
    const target = group.children[0];
    const oldName = target.name;
    target.name = XSS;
    for (const rule of copy.earmarks || []) {
      if (rule.anchor === oldName) rule.anchor = XSS;
      if (rule.base === oldName) rule.base = XSS;
    }
    if (copy.earmarks && copy.earmarks.length) {
      copy.earmarks[0].source = XSS;
      copy.earmarks[0].legal = `Recht & ${XSS}`;
    }
  }
  return copy;
}

const params = new URLSearchParams(window.location.search);
const budget = params.get("xss") ? withXss(BUDGET) : BUDGET;

const chartEl = document.getElementById("chart");
const wrapEl = document.getElementById("chart-wrap");
const labelsEl = document.getElementById("chart-labels");
const tipEl = document.getElementById("chart-tip");
const backEl = document.getElementById("back");
const crumbEl = document.getElementById("crumb");

let model = buildModel(budget);
let finished = 0;
let chart = null;
let labels = null;

function applyChrome(state) {
  const view = describeFocus(state);
  crumbEl.textContent = view.crumb;
  backEl.hidden = view.backHidden;
}

const focus = createFocusState((state) => {
  applyChrome(state);
  if (!chart) return;
  model = buildModel(budget, state);
  labels.update(model);
  chart.render(model);
});

chart = createChart(chartEl, model, {
  focus,
  onFinished: () => {
    finished += 1;
  },
});

labels = createLabels({
  wrap: wrapEl,
  container: labelsEl,
  tip: tipEl,
  chart,
  focus,
  model,
});

backEl.addEventListener("click", () => focus.leave());

function point(name) {
  const series = chart.instance.getModel().getSeriesByIndex(0);
  const data = series.getData();
  for (let index = 0; index < data.count(); index += 1) {
    if (data.getName(index) !== name) continue;
    const layout = data.getItemLayout(index);
    const info = series.layoutInfo;
    const rect = chartEl.getBoundingClientRect();
    return {
      x: rect.left + info.x + layout.x + layout.dx / 2,
      y: rect.top + info.y + layout.y + layout.dy / 2,
    };
  }
  return null;
}

window.__harness = {
  chart,
  labels,
  focusState: focus,
  point,
  get focus() {
    return focus.focus;
  },
  get model() {
    return model;
  },
  get finished() {
    return finished;
  },
  get places() {
    return labels ? labels.places : 0;
  },
};

applyChrome(null);
