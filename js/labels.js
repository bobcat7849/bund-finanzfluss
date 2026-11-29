/**
 * HTML-Label-Overlay über der Canvas (#6 / [#1.5]) — FR-003, FR-004, NFR-005,
 * C-005 (ADR-0001).
 *
 * ECharts liefert nur Knoten und Flüsse; diese Schicht liest die berechnete
 * Layout-Geometrie (`finished`, `getGraph`, `getItemLayout`, `layoutInfo`) und
 * setzt alle Labels als HTML über die Canvas:
 * - linke Spalte (x = 6 px): Einnahmen- und Band-Labels, Band-Labels ohne
 *   Pfeile, pro Ziel gruppiert und beim grössten Band verankert;
 * - rechte Spalte: Ausgaben-Labels, rechtsbündig an der Kante;
 * - Mitte: Fokus-Label im Einnahmen-Fokus.
 * Jede Spalte stapelt anti-kollidierend (`stackLabels`). Tooltips kommen aus
 * js/tooltips.js, Hover hebt den Canvas-Knoten über den Chart-Vertrag hervor,
 * Klick nutzt dieselbe Fokus-Aktion wie die Canvas (`clickAction`).
 * Nur die Pillen fangen Pointer-Events; der Rest der Fläche bleibt für die
 * Canvas durchlässig (CSS: `.labels { pointer-events: none }`).
 *
 * Datengetriebene Namen landen ausschliesslich über `textContent` im DOM;
 * Tooltip-Markup läuft durch die Escaping-Bausteine aus js/tooltips.js.
 */
import { clickAction, labelGutter, touchMode } from "./chart.js";
import { amount, truncate } from "./format.js";
import { STRINGS } from "./strings.js";
import { bandTooltip, nodeTooltip } from "./tooltips.js";

/** Minimaler vertikaler Abstand zweier Labels derselben Spalte (px). */
export const LABEL_STEP = 14;
/** Engerer Schritt im Mobil-Modus (kleinere Schrift, NFR-004). */
export const NARROW_LABEL_STEP = 14;
/** Oberer Rand der Label-Fläche (px). */
export const LABEL_TOP = 6;
/** Abstand der Pillen zum linken bzw. rechten Rand (px). */
export const LABEL_MARGIN = 6;
/** Ab dieser Wrapper-Breite liegt der Mobil-Modus (Tooltip unter dem Label). */
export const NARROW_WIDTH = 720;

/**
 * Stapelt Labels einer Spalte kollisionsfrei: sortiert nach gewünschter
 * y-Position, hält den Mindestabstand ein — Schritt `step`, bei Überlauf der
 * Spalte gleichmässig verengt — und verteilt den nötigen Ausgleich nach
 * kleinsten Quadraten (isotone Ausgleichsrechnung), sodass jede Pille möglichst
 * nah an ihrem Anker (Band bzw. Knoten) und in `[minY, maxY]` bleibt.
 * @param {Array<{y: number} & Record<string, any>>} entries
 * @param {{step?: number, minY?: number, maxY?: number}} [options]
 * @returns {Array<{y: number} & Record<string, any>>}
 */
export function stackLabels(entries, options = {}) {
  const step = Number.isFinite(options.step) ? options.step : LABEL_STEP;
  const minY = Number.isFinite(options.minY) ? options.minY : LABEL_TOP;
  const maxY = Number.isFinite(options.maxY) ? options.maxY : Infinity;
  const sorted = (Array.isArray(entries) ? entries : [])
    .map((entry) => Object.assign({}, entry))
    .sort((a, b) => a.y - b.y);
  const count = sorted.length;
  if (!count) return sorted;

  // Engt den Schritt ein, wenn die Spalte die Wunschschritte nicht hergibt;
  // so bleibt jede Pille in der Fläche, statt am Rand herauszulaufen.
  const span = Number.isFinite(maxY) ? maxY - minY : Infinity;
  const fit = count > 1 && Number.isFinite(span) ? span / (count - 1) : Infinity;
  const gap = Math.min(step, fit);

  for (const entry of sorted) {
    const desired = Number.isFinite(entry.y) ? entry.y : minY;
    entry.y = Number.isFinite(maxY)
      ? Math.max(minY, Math.min(desired, maxY))
      : Math.max(minY, desired);
  }

  // Isotone Ausgleichsrechnung (PAVA): mit z = y − i·gap ist «Abstand ≥ gap»
  // genau die Monotonie von z; PAVA liefert die kleinste-Quadrate-Platzierung.
  const offsets = sorted.map((entry, index) => index * gap);
  const blocks = [];
  for (let index = 0; index < count; index += 1) {
    blocks.push({ sum: sorted[index].y - offsets[index], count: 1 });
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const prev = blocks[blocks.length - 2];
      if (prev.sum / prev.count <= last.sum / last.count) break;
      blocks.pop();
      blocks.pop();
      blocks.push({ sum: prev.sum + last.sum, count: prev.count + last.count });
    }
  }
  const levelled = [];
  for (const block of blocks) {
    const mean = block.sum / block.count;
    for (let k = 0; k < block.count; k += 1) levelled.push(mean);
  }
  for (let index = 0; index < count; index += 1) {
    sorted[index].y = levelled[index] + offsets[index];
  }

  // Flächengrenzen: erster Eintrag ≥ minY, letzter ≤ maxY; die monotone Folge
  // zieht die übrigen mit, ohne die Ausgleichslage spürbar zu verrücken.
  let previous = minY - gap;
  for (const entry of sorted) {
    entry.y = Math.max(entry.y, previous + gap);
    previous = entry.y;
  }
  if (Number.isFinite(maxY)) {
    let limit = maxY;
    for (let index = count - 1; index >= 0; index -= 1) {
      if (sorted[index].y > limit) sorted[index].y = limit;
      limit = sorted[index].y - gap;
    }
  }
  return sorted;
}

/**
 * Anzeigetext einer Pille: Name/Ziel plus kompakter Betrag.
 * @param {{name?: string, target?: string, amount?: string}} label
 * @param {boolean} [narrow]
 * @returns {string}
 */
export function labelText(label, narrow = false) {
  if (!label) return "";
  const name = truncate(label.target || label.name || "", narrow ? 14 : 26);
  const value =
    typeof label.amount === "number" ? amount(label.amount) : (label.amount || "");
  return `${name} ${value}`.trim();
}

/**
 * Band-Labels pro Ziel (FR-003): mehrere Bänder zu demselben Ziel werden eine
 * Pille; ihr Tooltip sammelt Bindungsarten und Regeln. Anker ist das grösste
 * Band dieses Ziels (`mainValue`).
 * @param {Record<string, any>} model View-Modell aus js/model.js
 * @returns {Array<{target: string, amount: number, labels: Array<Record<string, any>>, binding: string, rules: Array<Record<string, any>>, main: Record<string, any> | null, mainValue: number}>}
 */
export function bandLabelGroups(model) {
  const groups = new Map();
  const labels =
    model && Array.isArray(model.labels)
      ? model.labels.filter((label) => label && label.kind === "band")
      : [];

  for (const label of labels) {
    const target = label.target || label.name || "";
    let group = groups.get(target);
    if (!group) {
      group = {
        target,
        amount: 0,
        labels: [],
        bindings: [],
        rules: [],
        main: null,
        mainValue: 0,
      };
      groups.set(target, group);
    }
    group.amount += Number(label.value) || 0;
    group.labels.push(label);
    group.rules.push(...(Array.isArray(label.rules) ? label.rules : []));
    const binding = label.binding || "";
    if (binding && !group.bindings.includes(binding)) group.bindings.push(binding);
  }

  // Hauptband aus den Kanten: grösster Bandfluss zu diesem Ziel.
  const mode = model && model.mode;
  for (const edge of (model && model.edges) || []) {
    if (!edge || edge.kind !== "band" || !edge.band) continue;
    const target = mode === "expense" ? edge.band.child : edge.band.target;
    const group = groups.get(target);
    if (!group) continue;
    if (edge.value > group.mainValue) {
      group.main = edge;
      group.mainValue = edge.value;
    }
  }

  return Array.from(groups.values()).map((group) => ({
    target: group.target,
    amount: Math.round(group.amount * 10) / 10,
    labels: group.labels,
    binding: group.bindings.join(", "),
    rules: group.rules,
    main: group.main,
    mainValue: group.mainValue,
  }));
}

/**
 * Tooltip-Daten eines Knoten-Labels (FR-004): Name, Betrag, Anteil am
 * Seiten-Total; gebundene Einnahmen tragen ihre Regeln für Quelle und
 * Rechtsgrund. Sonderrechnungs-Senken tragen ihren `note`-Hinweis.
 * @param {Record<string, any>} model
 * @param {Record<string, any> | null} node
 * @returns {Record<string, any> | null}
 */
export function nodeTooltipData(model, node) {
  if (!model || !node) return null;
  const totals = model.totals || {};
  const payload = {
    name: node.name,
    disp: node.name,
    value: node.value,
    kind: node.kind,
    note: node.note || "",
  };

  if (node.kind === "bund") {
    payload.income = totals.income;
    payload.expenses = totals.expenses;
    payload.earmarked = Math.round(
      (model.bands || []).reduce((sum, band) => sum + (Number(band.amount) || 0), 0) * 10,
    ) / 10;
    payload.total = totals.income;
  } else if (node.kind === "expense" || node.kind === "summary") {
    payload.total = totals.expenses;
  } else {
    payload.total = totals.income;
  }

  if (node.kind === "residual") payload.residual = true;
  if (node.kind === "focus" || node.kind === "summary") payload.hasChildren = false;
  if (node.kind === "income" || node.kind === "expense") payload.hasChildren = true;

  if (node.kind === "income") {
    const rules = [];
    for (const band of model.bands || []) {
      if (band.anchor === node.name) rules.push(...(band.rules || []));
    }
    if (rules.length) payload.earmarkRules = rules;
  }
  return payload;
}

/**
 * Tooltip-Markup eines Band-Labels; Sonderrechnungs-Ziele ergänzen den
 * Hinweis ihres Senken-Knotens («Sonderrechnung, ausserhalb …»).
 * @param {Record<string, any>} model
 * @param {ReturnType<typeof bandLabelGroups>[number]} group
 * @param {typeof STRINGS} [strings]
 * @returns {string}
 */
export function groupTooltip(model, group, strings = STRINGS) {
  if (!model || !group) return "";
  const incomeTotal = (model.totals && model.totals.income) || 0;
  const band = {
    binding: group.binding,
    purposeLabel: group.target,
    amount: group.amount,
    rules: group.rules,
  };
  const html = bandTooltip(band, incomeTotal, strings);
  const sink = (model.nodes || []).find(
    (node) => node.kind === "sonderrechnung" && node.name === group.target,
  );
  if (sink && sink.note) {
    return `${html}<br>${nodeTooltip({ name: "", note: sink.note }, strings)}`;
  }
  return html;
}

/**
 * Positionsdaten aus der ECharts-Instanz lesen. Gibt `null`, solange kein
 * fertiges Layout vorliegt (ADR-0001: Platzierung erst nach `finished`).
 * @param {Record<string, any>} instance ECharts-Instanz aus createChart
 * @returns {{info: {x: number, y: number}, nodes: Map<string, Record<string, any>>, edges: Array<Record<string, any>> | null} | null}
 */
export function readLayout(instance) {
  if (!instance || typeof instance.getModel !== "function") return null;
  let series;
  try {
    series = instance.getModel().getSeriesByIndex(0);
  } catch (error) {
    return null;
  }
  if (!series || typeof series.getData !== "function") return null;

  const data = series.getData();
  const info = series.layoutInfo || { x: 0, y: 0 };
  const nodes = new Map();
  for (let index = 0; index < data.count(); index += 1) {
    const name = data.getName(index);
    if (!name) continue;
    const layout = typeof data.getItemLayout === "function" ? data.getItemLayout(index) : null;
    if (!layout) continue;
    nodes.set(name, {
      index,
      layout,
      x: info.x + layout.x,
      center: info.y + layout.y + layout.dy / 2,
    });
  }
  const graph = typeof series.getGraph === "function" ? series.getGraph() : null;
  return { info, nodes, edges: graph && Array.isArray(graph.edges) ? graph.edges : null };
}

/**
 * Erzeugt das Overlay und platziert es nach jedem `finished` neu.
 *
 * @param {{
 *   wrap: any Chart-Wrapper (.chart-wrap),
 *   container: any Label-Container (.labels),
 *   tip?: any Tooltip-Element (.tip),
 *   chart: Record<string, any> Chart-Handle aus createChart,
 *   focus?: {enter(side: "income"|"expense", name: string, extra?: Record<string, any>): any, leave(): any},
 *   model: Record<string, any> View-Modell aus js/model.js,
 *   strings?: typeof STRINGS,
 *   doc?: Document,
 * }} options
 * @returns {{place(): void, update(model: Record<string, any>): void, destroy(): void, readonly places: number} | null}
 */
export function createLabels(options) {
  const { wrap, container, chart, focus } = options || {};
  const strings = options.strings || STRINGS;
  const doc = options.doc || (container && container.ownerDocument);
  if (!wrap || !container || !doc || !chart || !chart.instance) return null;
  const tip = options.tip || null;
  const view = doc.defaultView || globalThis;
  const requestFrame =
    view && typeof view.requestAnimationFrame === "function"
      ? view.requestAnimationFrame.bind(view)
      : (callback) => callback();

  let current = options.model || null;
  let places = 0;
  // Touch-Präzisierung ([#1.8], FR-004/NFR-003/004): auf Geräten ohne Hover
  // zeigt der erste Tap den Tooltip; erst der zweite Tap auf dasselbe Element
  // löst die Fokus-Aktion aus. Desktop bleibt bei Hover/Klick.
  const noHover = touchMode(view);
  let tapNode = null;
  /** Identität eines per Touch geöffneten Labels (übersteht den Overlay-Neubau). */
  const tapKey = (element) =>
    element ? `${element.dataset.kind || ""}:${element.dataset.name || ""}` : "";
  let tappedKey = null;

  /** @param {string} html */
  function showTip(html, element) {
    if (!tip) return;
    tip.innerHTML = html;
    tip.hidden = false;
    positionTip(tip, element, wrap);
  }

  /** Tooltip an einem Punkt im Wrapper (Canvas-Knoten ohne HTML-Label). */
  function showTipAt(html, point) {
    if (!tip) return;
    tip.innerHTML = html;
    tip.hidden = false;
    positionTipAt(tip, point, wrap);
  }

  function hideTip() {
    if (!tip) return;
    tip.hidden = true;
    tip.innerHTML = "";
  }

  /** WCAG 1.4.13: Esc und ein Klick ausserhalb schliessen den Tooltip. */
  function dismiss() {
    tappedKey = null;
    if (tapNode && typeof chart.downplay === "function") chart.downplay(tapNode.id);
    tapNode = null;
    hideTip();
  }

  /** @param {KeyboardEvent} event */
  function onDocumentKeydown(event) {
    if (event.key === "Escape") dismiss();
  }

  /** @param {Event} event */
  function onDocumentPointerDown(event) {
    if (container && event.target && typeof container.contains === "function") {
      if (container.contains(event.target)) return;
    }
    dismiss();
  }

  let listening = false;
  if (typeof doc.addEventListener === "function") {
    doc.addEventListener("keydown", onDocumentKeydown);
    doc.addEventListener("pointerdown", onDocumentPointerDown);
    listening = true;
  }

  /** Nur die Gesamtansicht öffnet einen Fokus (eine Ebene tief, FR-006). */
  function canEnter() {
    return !(focus && focus.focus);
  }

  /**
   * @param {any} node
   */
  function activate(node) {
    const action = clickAction(node, (current && current.totals) || {}, {
      allowEnter: canEnter(),
    });
    if (!action || !focus) return;
    if (action.type === "leave") focus.leave();
    else focus.enter(action.side, action.name, action.extra);
  }

  /**
   * @param {any} element
   * @param {string} html
   * @param {Record<string, any> | null} node
   * @param {{action?: boolean, highlight?: boolean}} [behaviour]
   */
  function wire(element, html, node, behaviour = {}) {
    const highlight = behaviour.highlight !== false;
    if (node && behaviour.action) {
      // Tastatur-Äquivalent zur Maus: Label ist fokussierbar und Enter/Space
      // löst dieselbe Fokus-Aktion aus (FR-006).
      element.setAttribute("tabindex", "0");
      element.setAttribute("role", "button");
      element.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
        event.preventDefault();
        hideTip();
        activate(node);
      });
    }
    element.addEventListener("mouseenter", () => {
      showTip(html, element);
      // Ohne Hover kein Canvas-Highlight: der Tap-Kompatibilitäts-Hover würde
      // sonst `finished` auslösen und den Overlay-Tooltip verlieren.
      if (!noHover && node && highlight && typeof chart.highlight === "function") {
        chart.highlight(node.id);
      }
    });
    element.addEventListener("mouseleave", () => {
      hideTip();
      if (node && highlight && typeof chart.downplay === "function") chart.downplay(node.id);
    });
    // Tastaturfokus zeigt denselben Tooltip (WCAG 1.4.13, NFR-005).
    // Kein Ausblenden bei blur: Touch-Browser blurren nach dem Tap; der Tooltip
    // bleibt bis Esc, Aussenklick oder den nächsten Fokus stehen.
    element.addEventListener("focus", () => showTip(html, element));
    element.addEventListener("click", (event) => {
      if (event && typeof event.stopPropagation === "function") event.stopPropagation();
      if (node && behaviour.action) {
        if (noHover && tappedKey !== tapKey(element)) {
          tappedKey = tapKey(element);
          showTip(html, element);
          return;
        }
        tappedKey = null;
        hideTip();
        activate(node);
      } else {
        if (noHover) tappedKey = tapKey(element);
        showTip(html, element);
      }
    });
  }

  function place() {
    const model = current;
    const layout = readLayout(chart.instance);
    if (!model || !layout) return;

    // Ein offener Touch-Tooltip überlebt den Overlay-Neubau (Highlight/Resize);
    // der zweite Tap wird über `tappedKey` erkannt.
    if (!(noHover && (tappedKey || tapNode))) hideTip();
    container.textContent = "";
    places += 1;

    const width = wrap.clientWidth || 0;
    const height = wrap.clientHeight || 0;
    const narrow = width > 0 && width <= NARROW_WIDTH;
    const step = narrow ? NARROW_LABEL_STEP : LABEL_STEP;
    const maxY = height > 0 ? height - LABEL_MARGIN : Infinity;
    // Pillen enden vor der Knotenspalte, die der Chart-Rand freihält (Rider #6-C).
    const pillMax = Math.min(230, Math.max(80, labelGutter(width) - 10));

    const left = [];
    const right = [];
    const center = [];

    const labels = Array.isArray(model.labels) ? model.labels : [];
    for (const label of labels) {
      if (!label || label.kind === "band") continue;
      const node = (model.nodes || []).find((item) => item.id === label.id);
      const position = layout.nodes.get(label.id);
      if (!node || !position) continue;
      const entry = { label, node, y: position.center };
      if (label.side === "right") right.push(entry);
      else if (label.side === "center") center.push({ ...entry, position });
      else left.push(entry);
    }

    const groups = bandLabelGroups(model);
    for (const group of groups) {
      const main = group.main;
      if (!main) continue;
      const source = layout.nodes.get(main.source);
      if (!source) continue;
      let y = source.center;
      const graphEdge = findEdge(layout, main.source, main.target);
      const edgeLayout =
        graphEdge && typeof graphEdge.getLayout === "function" ? graphEdge.getLayout() : null;
      if (edgeLayout && Number.isFinite(edgeLayout.sy)) {
        y = layout.info.y + source.layout.y + edgeLayout.sy + edgeLayout.dy / 2;
      }
      left.push({ group, y });
    }

    const placedLeft = stackLabels(left, { step, minY: LABEL_TOP, maxY });
    for (const entry of placedLeft) {
      const span = doc.createElement("span");
      if (entry.group) {
        span.className = "label label--band";
        span.dataset.kind = "band";
        span.dataset.name = entry.group.target;
        span.textContent = labelText(entry.group, narrow);
        const html = groupTooltip(model, entry.group, strings);
        wire(span, html, null);
      } else {
        const action = clickAction(entry.node, model.totals || {}, {
          allowEnter: canEnter(),
        });
        span.dataset.kind = entry.label.kind || "income";
        span.dataset.name = entry.label.name || "";
        span.className =
          "label label--income" + (action && action.type === "enter" ? " label--action" : "");
        const main = doc.createElement("span");
        main.className = "label__main";
        main.textContent = labelText(entry.label, narrow);
        span.appendChild(main);
        const html = nodeTooltip(nodeTooltipData(model, entry.node), strings);
        wire(span, html, entry.node, {
          action: Boolean(action),
          highlight: entry.node.kind !== "residual",
        });
      }
      span.style.left = `${LABEL_MARGIN}px`;
      span.style.top = `${entry.y}px`;
      span.style.maxWidth = `${pillMax}px`;
      container.appendChild(span);
      // Einnahmen-Spalte rechtsbündig: das Textende zeigt auf die Knotenspalte.
      span.style.left = `${LABEL_MARGIN + pillMax - span.offsetWidth}px`;
    }

    const placedRight = stackLabels(right, { step, minY: LABEL_TOP, maxY });
    for (const entry of placedRight) {
      const action = clickAction(entry.node, model.totals || {}, {
        allowEnter: canEnter(),
      });
      const span = doc.createElement("span");
      span.dataset.kind = entry.label.kind || "expense";
      span.dataset.name = entry.label.name || "";
      span.className =
        "label label--right" + (action && action.type === "enter" ? " label--action" : "");
      span.textContent = labelText(entry.label, narrow);
      span.style.right = `${LABEL_MARGIN}px`;
      span.style.top = `${entry.y}px`;
      span.style.maxWidth = `${pillMax}px`;
      span.style.textAlign = "right";
      const html = nodeTooltip(nodeTooltipData(model, entry.node), strings);
      wire(span, html, entry.node, { action: Boolean(action) });
      container.appendChild(span);
    }

    for (const entry of center) {
      const action = clickAction(entry.node, model.totals || {}, {
        allowEnter: canEnter(),
      });
      const span = doc.createElement("span");
      span.dataset.kind = entry.label.kind || "focus";
      span.dataset.name = entry.label.name || "";
      span.className =
        "label label--center" + (action ? " label--action" : "");
      span.textContent = labelText(entry.label, narrow);
      span.style.left = `${entry.position.x + entry.position.layout.dx / 2}px`;
      span.style.top = `${entry.position.layout.y + layout.info.y - LABEL_MARGIN}px`;
      span.style.maxWidth = narrow ? "80%" : "260px";
      span.style.transform = "translate(-50%, -100%)";
      span.style.textAlign = "center";
      const html = nodeTooltip(nodeTooltipData(model, entry.node), strings);
      wire(span, html, entry.node, { action: Boolean(action) });
      container.appendChild(span);
    }
  }

  function schedule() {
    requestFrame(place);
  }

  const onFinished = () => schedule();
  if (typeof chart.instance.on === "function") chart.instance.on("finished", onFinished);
  schedule();

  return {
    place,
    /**
     * Tooltip eines Canvas-Knotens nach dem ersten Touch-Tap ([#1.8]).
     * `params` liefert den nativen Zeiger für die Positionierung.
     * @param {Record<string, any>} node
     * @param {Record<string, any>} [params]
     */
    showNodeTip(node, params) {
      if (!node) {
        dismiss();
        return;
      }
      const html = nodeTooltip(nodeTooltipData(current, node), strings);
      const native = params && params.event && params.event.event;
      const rect = wrap.getBoundingClientRect ? wrap.getBoundingClientRect() : null;
      const point =
        rect && native && Number.isFinite(native.clientX)
          ? { x: native.clientX - rect.left, y: native.clientY - rect.top }
          : { x: (wrap.clientWidth || 0) / 2, y: LABEL_MARGIN };
      tapNode = node;
      tappedKey = null;
      showTipAt(html, point);
    },
    /** @param {Record<string, any>} model */
    update(model) {
      current = model;
      place();
    },
    destroy() {
      if (typeof chart.instance.off === "function") {
        try {
          chart.instance.off("finished", onFinished);
        } catch (error) {
          chart.instance.off("finished");
        }
      }
      if (listening && typeof doc.removeEventListener === "function") {
        doc.removeEventListener("keydown", onDocumentKeydown);
        doc.removeEventListener("pointerdown", onDocumentPointerDown);
      }
      hideTip();
      container.textContent = "";
    },
    get places() {
      return places;
    },
  };
}

/**
 * Kante des Hauptbands in der ECharts-Graph-Struktur finden.
 * @param {ReturnType<typeof readLayout>} layout
 * @param {string} source
 * @param {string} target
 * @returns {Record<string, any> | null}
 */
function findEdge(layout, source, target) {
  if (!layout || !layout.edges) return null;
  for (const edge of layout.edges) {
    const from = edge.node1 && edge.node1.dataIndex;
    const to = edge.node2 && edge.node2.dataIndex;
    if (from === undefined || to === undefined) continue;
    const fromName = findName(layout, from);
    const toName = findName(layout, to);
    if (fromName === source && toName === target) return edge;
  }
  return null;
}

/**
 * @param {ReturnType<typeof readLayout>} layout
 * @param {number} index
 * @returns {string | null}
 */
function findName(layout, index) {
  if (!layout) return null;
  for (const [name, node] of layout.nodes) {
    if (node.index === index) return name;
  }
  return null;
}

/**
 * Tooltip im Wrapper halten (NFR-005/FR-004): rechts neben dem Label, am Rand
 * nach links geklappt; im Mobil-Modus unter dem Label und auf die Wrapper-Breite
 * begrenzt.
 * @param {any} tip
 * @param {any} element
 * @param {any} wrap
 */
function positionTip(tip, element, wrap) {
  const wrapWidth = wrap.clientWidth || 0;
  const wrapHeight = wrap.clientHeight || 0;
  const elementWidth = element.offsetWidth || 0;
  const elementHeight = element.offsetHeight || 0;
  const narrow = wrapWidth > 0 && wrapWidth <= NARROW_WIDTH;

  if (narrow) {
    tip.style.maxWidth = `${Math.max(120, wrapWidth - 2 * LABEL_MARGIN)}px`;
  } else {
    tip.style.maxWidth = `${Math.max(160, Math.min(320, wrapWidth - 12))}px`;
  }
  const width = tip.offsetWidth || 0;
  const height = tip.offsetHeight || 0;
  const left = element.offsetLeft || 0;
  const top = element.offsetTop || 0;

  let x;
  let y;
  if (narrow) {
    x = LABEL_MARGIN;
    y = top + elementHeight + LABEL_MARGIN;
    if (y + height > wrapHeight - LABEL_MARGIN) {
      y = Math.max(LABEL_MARGIN, top - height - LABEL_MARGIN);
    }
  } else {
    x = left + elementWidth + 8;
    if (x + width > wrapWidth - LABEL_MARGIN) x = left - width - 8;
    x = Math.max(LABEL_MARGIN, Math.min(x, Math.max(LABEL_MARGIN, wrapWidth - width - LABEL_MARGIN)));
    y = top - height / 2;
  }
  if (wrapHeight > 0) {
    y = Math.max(LABEL_MARGIN, Math.min(y, Math.max(LABEL_MARGIN, wrapHeight - height - LABEL_MARGIN)));
  } else {
    y = Math.max(LABEL_MARGIN, y);
  }

  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}

/**
 * Tooltip an einem Zeigerpunkt im Wrapper halten (Canvas-Knoten, Touch):
 * unter dem Punkt, am unteren Rand nach oben geklappt, seitlich begrenzt.
 * @param {any} tip
 * @param {{x: number, y: number}} point
 * @param {any} wrap
 */
function positionTipAt(tip, point, wrap) {
  const wrapWidth = wrap.clientWidth || 0;
  const wrapHeight = wrap.clientHeight || 0;
  const narrow = wrapWidth > 0 && wrapWidth <= NARROW_WIDTH;

  tip.style.maxWidth = narrow
    ? `${Math.max(120, wrapWidth - 2 * LABEL_MARGIN)}px`
    : `${Math.max(160, Math.min(320, wrapWidth - 12))}px`;
  const width = tip.offsetWidth || 0;
  const height = tip.offsetHeight || 0;
  const anchorX = point && Number.isFinite(point.x) ? point.x : wrapWidth / 2;
  const anchorY = point && Number.isFinite(point.y) ? point.y : LABEL_MARGIN;

  let x = anchorX + 12;
  if (x + width > wrapWidth - LABEL_MARGIN) x = anchorX - width - 12;
  x = Math.max(LABEL_MARGIN, Math.min(x, Math.max(LABEL_MARGIN, wrapWidth - width - LABEL_MARGIN)));
  let y = anchorY + 12;
  if (wrapHeight > 0 && y + height > wrapHeight - LABEL_MARGIN) y = anchorY - height - 12;
  if (wrapHeight > 0) {
    y = Math.max(LABEL_MARGIN, Math.min(y, Math.max(LABEL_MARGIN, wrapHeight - height - LABEL_MARGIN)));
  } else {
    y = Math.max(LABEL_MARGIN, y);
  }

  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}
