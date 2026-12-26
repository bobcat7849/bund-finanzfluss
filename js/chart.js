/**
 * Chart-Schicht (#5 / [#1.4]): ECharts-Bootstrap und Optionsaufbau —
 * FR-001, FR-006, NFR-001, NFR-007, C-004, C-005 (ADR-0001).
 *
 * `buildOptions` ist rein: es liest nur das View-Modell aus js/model.js
 * (Schema v2, [#1.3]) und liefert ein ECharts-Optionsobjekt. Die Canvas zeigt
 * ausschliesslich Knoten und Flüsse — jedes ECharts-Label ist aus (C-005);
 * beschriftet wird im HTML-Overlay ([#1.5]) über der Canvas.
 * `createChart` kapselt die einzige Bibliotheks-Berührung: Init, `setOption`
 * mit `notMerge`, Resize, `finished`/`highlight`/`downplay` und Klick-Weiter-
 * leitung an die Fokus-Zustandsmaschine aus js/main.js (FR-006).
 *
 * ECharts 5.5.1 ist exakt gepinnt (C-004/ADR-0001): das Overlay liest interne
 * Layout-Daten (`getGraph`, `Graph.edgeData`/`getRawDataItem`,
 * `GraphEdge.dataIndex`, `getItemLayout`, `layoutInfo`); Upgrades nur mit
 * Overlay-Regression.
 */
import { round1 } from "./format.js";

export const ECHARTS_VERSION = "5.5.1";

/**
 * Farbsystem (C-005, NFR-006): die Werte spiegeln die CSS-Tokens aus
 * css/base.css. [#1.8] justiert Kontraste hier und in den Tokens gemeinsam.
 * Bernstein markiert ausschliesslich Zweckbindungs-Kanten (FR-005); Blau
 * markiert Subventionsbänder (FR-016); Violett markiert Schätzungs-Flüsse
 * der Herkunfts-Sicht (FR-015/FR-018); der Restausgleich bleibt unsichtbar.
 */
export const PALETTE = Object.freeze({
  income: "#14606e", // --accent
  bund: "#0f242b", // --ink
  expense: "#586a71", // --muted
  rest: "#8a9a9e", // «Übrige Einnahmen»/Ausschnitt
  band: "#8a5602", // --earmark-band
  subsidy: "#1f5fa8", // --subsidy-band
  estimate: "#6a4c93", // --estimate-flow
  link: "#b9c8cb", // --flow
});

const NODE_COLORS = Object.freeze({
  income: PALETTE.income,
  bund: PALETTE.bund,
  expense: PALETTE.expense,
  residual: PALETTE.rest,
  focus: PALETTE.income,
  summary: PALETTE.expense,
  sonderrechnung: PALETTE.rest,
  hidden: PALETTE.rest,
  pool: PALETTE.bund,
  "state-income": PALETTE.income,
  "state-expense": PALETTE.expense,
});

const DEPTH_BY_SIDE = Object.freeze({ income: 0, center: 1, expense: 2 });
const EPSILON = 0.05;

/** Maximalbreite der Bezeichnungen (px, deckt sich mit js/labels.js). */
const LABEL_PILL_MAX = 230;
/** Anteil der Chart-Breite je Label-Spalte im Mobil-Modus (deckt sich mit js/labels.js). */
const LABEL_PILL_SHARE = 0.29;
/** Mindest- bzw. Höchstwert des Canvas-Rands für die Label-Spalten (px). */
const GUTTER_MIN = 96;
const GUTTER_MAX = LABEL_PILL_MAX + 10;

/**
 * Canvas-Rand je Seite, damit Knotenspalten rechts der breitesten Bezeichnung
 * beginnen (Rider #6/C). Wächst mit der Chart-Breite bis {GUTTER_MAX}.
 * @param {number} [width] Chart-Breite in px
 * @returns {number}
 */
export function labelGutter(width) {
  if (!Number.isFinite(width) || width <= 0) return GUTTER_MAX;
  return Math.round(
    Math.min(GUTTER_MAX, Math.max(GUTTER_MIN, width * LABEL_PILL_SHARE + 12)),
  );
}

/**
 * Liegt die Chart-Bibliothek vor? Der `onerror`-Haken aus index.html setzt
 * `__echartsFailed`; dann bleibt das Fallback-Panel stehen (NFR-007).
 * @param {Record<string, any>} [scope]
 * @returns {boolean}
 */
export function chartAvailable(scope = globalThis) {
  if (!scope || scope.__echartsFailed) return false;
  const echarts = scope.echarts;
  return Boolean(echarts && typeof echarts.init === "function");
}

/**
 * @param {Record<string, any>} node View-Modell-Knoten
 * @returns {Record<string, any>}
 */
function nodeData(node) {
  const hidden = node.kind === "hidden";
  // Rider #6-B: «Übrige Einnahmen» bleibt reine Information — kein Klickziel,
  // kein Hover-Highlight. Der Tooltip kommt aus dem Label-Overlay.
  const silent = hidden || node.kind === "residual";
  return {
    name: node.id,
    value: node.value,
    depth: Number.isFinite(node.depth) ? node.depth : (DEPTH_BY_SIDE[node.side] ?? 1),
    kind: node.kind,
    display: node.name,
    node,
    silent,
    itemStyle: {
      color: NODE_COLORS[node.kind] || PALETTE.expense,
      borderWidth: 0,
      opacity: hidden ? 0 : 1,
    },
    label: { show: false },
  };
}

/**
 * @param {Record<string, any>} edge View-Modell-Kante
 * @returns {Record<string, any>}
 */
function edgeData(edge) {
  const hidden = edge.kind === "hidden";
  const band = edge.kind === "band";
  const subsidy = edge.kind === "subsidy";
  const estimate = Boolean(edge.origin && edge.origin.kind === "estimate");
  return {
    source: edge.source,
    target: edge.target,
    value: edge.value,
    kind: edge.kind,
    band: edge.band || null,
    silent: hidden,
    lineStyle: {
      color: band
        ? PALETTE.band
        : subsidy
          ? PALETTE.subsidy
          : estimate
            ? PALETTE.estimate
            : PALETTE.link,
      opacity: hidden ? 0 : 1,
      curveness: 0.5,
    },
  };
}

/**
 * Restausgleich der Mitte (FR-007): Bund- und Fokus-Knoten halten Ein- und
 * Ausgangssumme gleich. Fehlt im Modell ein Rest (etwa der Saldo der
 * Gesamtansicht), kommt hier ein unsichtbarer Knoten samt unsichtbarer Kante
 * dazu. Links und rechte Aussen-Spalte bleiben unangetastet.
 * @param {Array<Record<string, any>>} data
 * @param {Array<Record<string, any>>} links
 */
function balanceCenter(data, links) {
  const centers = data.filter(
    (node) => node.kind === "bund" || node.kind === "focus" || node.kind === "pool",
  );
  if (!centers.length) return;

  const inflow = new Map();
  const outflow = new Map();
  for (const link of links) {
    outflow.set(link.source, round1((outflow.get(link.source) || 0) + link.value));
    inflow.set(link.target, round1((inflow.get(link.target) || 0) + link.value));
  }

  for (const center of centers) {
    const diff = round1((inflow.get(center.name) || 0) - (outflow.get(center.name) || 0));
    if (Math.abs(diff) <= EPSILON) continue;
    const restId = "hidden:rest:" + center.name;
    const centerDepth = Number.isFinite(center.depth) ? center.depth : 1;
    data.push({
      name: restId,
      value: Math.abs(diff),
      depth: diff > 0 ? centerDepth + 1 : Math.max(0, centerDepth - 1),
      kind: "hidden",
      display: "",
      silent: true,
      itemStyle: { color: PALETTE.rest, borderWidth: 0, opacity: 0 },
      label: { show: false },
    });
    links.push({
      source: diff > 0 ? center.name : restId,
      target: diff > 0 ? restId : center.name,
      value: Math.abs(diff),
      kind: "hidden",
      silent: true,
      lineStyle: { color: PALETTE.rest, opacity: 0, curveness: 0.5 },
    });
  }
}

/**
 * Knotenabstand der Sankey-Spalten (px): wächst mit der Chart-Höhe, damit die
 * Band-Bezeichnungen ihrem Bezug mit kleinerem Ausgleich folgen können. Ohne
 * Messung (Tests, jsdom) bleibt das bisherige Mobile-Mass 16.
 * @param {number} [height] Chart-Höhe in px
 * @returns {number}
 */
export function nodeGapFor(height) {
  if (!Number.isFinite(height) || height <= 32) return 16;
  return Math.round(Math.min(36, Math.max(16, ((height - 16) * 0.62) / 18)));
}

/**
 * ECharts-Option einer Ansicht (FR-001, FR-006); rein und ohne DOM.
 * @param {Record<string, any> | null} modelView View-Modell aus js/model.js
 * @param {{width?: number, height?: number}} [options] Chart-Mass für die
 *   Label-Ränder und den Knotenabstand
 * @returns {Record<string, any> | null}
 */
export function buildOptions(modelView, options = {}) {
  if (!modelView || !Array.isArray(modelView.nodes) || !modelView.nodes.length) return null;

  const data = modelView.nodes.map(nodeData);
  const links = (modelView.edges || []).map(edgeData);
  balanceCenter(data, links);
  // FR-019: unsichtbarer Platzhalter unten in der Bund-Spalte hebt den
  // Bund-Knoten an, damit die Bänder zu Kantonen/Gemeinden sichtbar verlaufen.
  if (modelView.mode === "state") {
    const bund = (modelView.nodes || []).find((node) => node.id === "state-pool:bund");
    if (bund) {
      data.push({
        name: "hidden:state-spacer",
        value: round1((Number(bund.value) || 0) * 2.1),
        depth: 1,
        kind: "hidden",
        display: "",
        silent: true,
        itemStyle: { color: PALETTE.rest, borderWidth: 0, opacity: 0 },
        label: { show: false },
      });
    }
  }
  const gutter = labelGutter(options.width);

  return {
    animation: false,
    tooltip: { show: false },
    series: [
      {
        type: "sankey",
        layoutIterations: 24,
        nodeAlign: "justify",
        nodeWidth: 14,
        nodeGap: nodeGapFor(Number(options.height) || 0),
        left: gutter,
        right: gutter,
        top: 8,
        bottom: 24,
        draggable: false,
        emphasis: { focus: "adjacency", label: { show: false } },
        label: { show: false },
        lineStyle: { color: PALETTE.link, opacity: 1, curveness: 0.5 },
        data,
        links,
      },
    ],
  };
}

/**
 * Klick-Ziel eines Knotens für die Fokus-Zustandsmaschine (FR-006):
 * Bund-/Fokus-Knoten führt zurück, Einnahmen und Ausgaben öffnen den Fokus
 * mit Ausschnitt-Angabe (FR-007). Rest, Ausschnitt und Unsichtbares: nichts.
 * «Übrige Einnahmen» (residual) ist bewusst kein Fokus-Einstieg: der Knoten
 * bündelt heterogene Einnahmearten ohne gemeinsame Unterebene (Rider #6-B).
 * @param {Record<string, any> | null} node View-Modell-Knoten
 * @param {{income?: number, expenses?: number}} [totals]
 * @param {{allowEnter?: boolean}} [options] `false` blockt Einstiege im Fokus (eine Ebene tief)
 * @returns {{type: "leave"} | {type: "enter", side: "income"|"expense", name: string, extra: {value: number, total: number|undefined}} | null}
 */
export function clickAction(node, totals = {}, options = {}) {
  if (!node) return null;
  if (node.kind === "bund" || node.kind === "focus") return { type: "leave" };
  let side = null;
  if (node.kind === "income") side = "income";
  if (node.kind === "expense") side = "expense";
  if (!side) return null;
  // FR-006: Fokus-Einstiege sind nur Knoten mit Unterebene.
  if (!node.hasChildren) return null;
  if (options.allowEnter === false) return null;
  return {
    type: "enter",
    side,
    name: node.name,
    extra: { value: node.value, total: side === "expense" ? totals.expenses : totals.income },
  };
}

/**
 * Gerät ohne Hover ([#1.8], FR-004 auf Touch): `(hover: none)` UND grober
 * Zeiger. Die zweite Bedingung schützt Headless-Chromium, das ohne Eingabegerät
 * `(hover: none)` meldet, aber keinen Touch hat.
 * @param {Record<string, any>} [scope]
 * @returns {boolean}
 */
export function touchMode(scope = globalThis) {
  if (!scope || typeof scope.matchMedia !== "function") return false;
  const hoverNone = scope.matchMedia("(hover: none)");
  const coarse = scope.matchMedia("(pointer: coarse)");
  return Boolean(hoverNone && hoverNone.matches && coarse && coarse.matches);
}

/**
 * Hover-/Highlight-Ziel eines ECharts-Events. Die Kennung einer Kante enthält
 * die Kanten-Art (`kind`), weil Pool- und Subventions-Kante desselben Paares
 * (FR-016) sonst kollidieren würden.
 * @param {Record<string, any> | null} params ECharts-Event
 * @returns {Record<string, any> | null}
 */
export function hoverTarget(params) {
  if (!params || !params.data) return null;
  if (params.dataType === "node") {
    return { type: "node", id: params.data.name, node: params.data.node };
  }
  if (params.dataType === "edge") {
    const kind = params.data.kind || null;
    return {
      type: "edge",
      id: params.data.source + "→" + params.data.target + (kind ? "·" + kind : ""),
      source: params.data.source,
      target: params.data.target,
      kind,
      band: params.data.band || null,
    };
  }
  return null;
}

/**
 * Bootstrap und Steuerung der Chart-Instanz. Ohne Bibliothek (oder mit
 * gesetztem `__echartsFailed`) bleibt das Fallback-Panel stehen und die
 * Funktion liefert `null` (NFR-007).
 *
 * @param {any} element Chart-Container (#chart)
 * @param {Record<string, any> | null} modelView View-Modell aus js/model.js
 * @param {{
 *   scope?: Record<string, any>,
 *   focus?: {enter(side: "income"|"expense", name: string, extra?: Record<string, any>): any, leave(): any},
 *   onHighlight?: (target: Record<string, any>) => void,
 *   onDownplay?: (target: Record<string, any> | null) => void,
 *   onSelect?: (action: Record<string, any> | null, node: Record<string, any>) => void,
 *   onFinished?: (modelView: Record<string, any> | null) => void,
 * }} [options]
 * @returns {Record<string, any> | null}
 */
export function createChart(element, modelView, options = {}) {
  const scope = options.scope || globalThis;
  if (!element || !chartAvailable(scope)) return null;

  const instance = scope.echarts.init(element, null, { renderer: "canvas" });
  if (!instance) return null;
  const hooks = options;
  const index = new Map();
  const doc = element.ownerDocument || null;
  // Touch-Präzisierung FR-004/NFR-003/004: ohne Hover zeigt der erste Tap den
  // Tooltip, erst der zweite Tap auf denselben Knoten öffnet den Fokus.
  const noHover = touchMode(scope);
  let tapped = null;
  let onTapNode = typeof options.onTapNode === "function" ? options.onTapNode : null;
  let model = null;

  /**
   * @param {Record<string, any> | null} next
   */
  function track(next) {
    index.clear();
    const nodes = next && Array.isArray(next.nodes) ? next.nodes : [];
    nodes.forEach((node, position) => index.set(node.id, position));
  }

  /**
   * @param {Record<string, any> | null} next
   */
  function render(next) {
    model = next;
    track(next);
    const width = Number(element.clientWidth) || 0;
    const height = Number(element.clientHeight) || 0;
    const option = buildOptions(next, { width, height });
    if (option) instance.setOption(option, { notMerge: true });
  }

  function resize() {
    instance.resize();
    render(model);
  }

  /** @param {Record<string, any>} params */
  function onClick(params) {
    if (!params || params.dataType !== "node") {
      tapped = null;
      return;
    }
    const node = params.data.node || null;
    const focused = Boolean(hooks.focus && hooks.focus.focus);
    const action = clickAction(node, (model && model.totals) || {}, {
      allowEnter: !focused,
    });
    if (action && noHover && tapped !== node.id) {
      tapped = node.id;
      if (typeof onTapNode === "function") onTapNode(node, params);
      return;
    }
    if (noHover && typeof onTapNode === "function") onTapNode(null, params);
    tapped = null;
    if (action && hooks.focus) {
      if (action.type === "leave") hooks.focus.leave();
      else hooks.focus.enter(action.side, action.name, action.extra);
    }
    if (typeof hooks.onSelect === "function") hooks.onSelect(action, node);
  }

  /** @param {Record<string, any>} params */
  function onOver(params) {
    const target = hoverTarget(params);
    if (target && typeof hooks.onHighlight === "function") hooks.onHighlight(target);
  }

  /** @param {Record<string, any>} params */
  function onOut(params) {
    if (typeof hooks.onDownplay === "function") hooks.onDownplay(hoverTarget(params));
  }

  function onFinished() {
    if (typeof hooks.onFinished === "function") hooks.onFinished(model);
  }

  instance.on("click", onClick);
  instance.on("mouseover", onOver);
  instance.on("mouseout", onOut);
  instance.on("finished", onFinished);

  /** @param {KeyboardEvent} event */
  function onKeydown(event) {
    if (event.key === "Escape") tapped = null;
  }
  if (doc && typeof doc.addEventListener === "function") {
    doc.addEventListener("keydown", onKeydown);
  }

  let observer = null;
  if (typeof scope.ResizeObserver === "function") {
    observer = new scope.ResizeObserver(resize);
    observer.observe(element);
  } else if (typeof scope.addEventListener === "function") {
    scope.addEventListener("resize", resize);
  }

  render(modelView);

  return {
    instance,
    /** @param {Record<string, any> | null} next */
    render,
    resize,
    /**
     * Touch-Tooltip des Knotens ([#1.8]): das Overlay setzt ihn nach dem
     * ersten Tap; `null` schaltet den Hook wieder ab.
     * @param {((node: Record<string, any>, params: Record<string, any>) => void) | null} callback
     */
    set onTapNode(callback) {
      onTapNode = typeof callback === "function" ? callback : null;
    },
    get onTapNode() {
      return onTapNode;
    },
    /**
     * Canvas-Hover aus Richtung Label-Overlay ([#1.5]).
     * @param {string} id Knoten-ID
     */
    highlight(id) {
      const position = index.get(id);
      if (position === undefined) return;
      instance.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: position });
    },
    /**
     * @param {string} id Knoten-ID
     */
    downplay(id) {
      const position = index.get(id);
      if (position === undefined) return;
      instance.dispatchAction({ type: "downplay", seriesIndex: 0, dataIndex: position });
    },
    destroy() {
      for (const event of ["click", "mouseover", "mouseout", "finished"]) {
        if (typeof instance.off === "function") instance.off(event);
      }
      if (doc && typeof doc.removeEventListener === "function") {
        doc.removeEventListener("keydown", onKeydown);
      }
      if (observer) observer.disconnect();
      else if (typeof scope.removeEventListener === "function") scope.removeEventListener("resize", resize);
      if (typeof instance.dispose === "function") instance.dispose();
    },
  };
}
