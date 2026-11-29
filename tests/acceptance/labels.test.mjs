/**
 * Headless-Acceptance des Label-Overlays (#6) — FR-003, FR-004, NFR-004,
 * NFR-005, NFR-007, C-005. Testdesign: QA-Kommentar auf Issue #6
 * (TC-6.1, TC-6.3…TC-6.8) plus Rider aus dem #5-Review: CDN-Fallback und
 * Echt-Daten-Render mit Klick auf den Bund-Knoten.
 *
 * Chromium headless über CDP (keine Dependencies), Fixtur-Seite im Repo,
 * statischer Server auf Port 8124 (8123 bleibt dem Menschen).
 */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";

import { BASE, openPage, startBrowser, startServer } from "./cdp.mjs";

const LABELS_URL = `${BASE}/tests/fixtures/labels.html`;

let server;
let browser;

before(async () => {
  server = await startServer();
  browser = await startBrowser();
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

const READY = `window.__harness && window.__harness.labels &&
  document.querySelectorAll("#chart-labels .label").length > 0`;

const SNAPSHOT = `(() => {
  const wrap = document.getElementById("chart-wrap").getBoundingClientRect();
  const labels = [...document.querySelectorAll("#chart-labels .label")].map((el) => {
    const rect = el.getBoundingClientRect();
    return {
      kind: el.dataset.kind,
      name: el.dataset.name,
      cls: el.className,
      text: el.textContent,
      left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
      color: getComputedStyle(el).color,
    };
  });
  return {
    wrap: { left: wrap.left, right: wrap.right, top: wrap.top, bottom: wrap.bottom },
    labels,
    places: window.__harness.places,
    finished: window.__harness.finished,
  };
})()`;

function overlaps(a, b) {
  return (
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
  );
}

function assertNoOverlap(snapshot, column) {
  const labels = snapshot.labels.filter((label) => label.cls.includes(column));
  for (let index = 0; index < labels.length; index += 1) {
    for (let other = index + 1; other < labels.length; other += 1) {
      assert.ok(
        !overlaps(labels[index], labels[other]),
        `Überlappung in ${column}: «${labels[index].text}» / «${labels[other].text}»`,
      );
    }
  }
}

function assertInsideWrap(snapshot) {
  for (const label of snapshot.labels) {
    assert.ok(label.left >= snapshot.wrap.left - 1, `links heraus: ${label.text}`);
    assert.ok(label.right <= snapshot.wrap.right + 1, `rechts heraus: ${label.text}`);
    assert.ok(label.top >= snapshot.wrap.top - 1, `oben heraus: ${label.text}`);
    assert.ok(label.bottom <= snapshot.wrap.bottom + 1, `unten heraus: ${label.text}`);
  }
}

test("Rider #5: CDN-Ausfall — Fallback-Panel sichtbar, Kopfzahlen/Legende/Fusszeile gefüllt", async () => {
  const blocked = await startBrowser([
    "--host-resolver-rules=MAP cdn.jsdelivr.net 127.0.0.1:9",
  ]);
  try {
    const page = await openPage(blocked, `${BASE}/index.html`, {
      width: 1440,
      height: 900,
    });
    await page.waitFor(`document.readyState === "complete"`);
    const view = await page.waitFor(`(() => {
      const fallback = document.getElementById("chart-fallback");
      const income = document.getElementById("kpi-income");
      if (!fallback || !income || income.textContent === "–") return null;
      const rect = fallback.getBoundingClientRect();
      const style = getComputedStyle(fallback);
      return {
        failed: Boolean(window.__echartsFailed),
        hidden: fallback.hidden,
        visible: rect.height > 0 && rect.width > 0 && style.display !== "none",
        canvas: document.querySelectorAll("#chart canvas").length,
        labels: document.querySelectorAll("#chart-labels .label").length,
        income: income.textContent,
        expenses: document.getElementById("kpi-expenses").textContent,
        saldo: document.getElementById("kpi-saldo").textContent,
        legend: document.getElementById("legend-text").textContent,
        source: document.getElementById("foot-source").textContent,
      };
    })()`);

    assert.equal(view.failed, true, "__echartsFailed nicht gesetzt");
    assert.equal(view.hidden, false, "Fallback-Panel bleibt versteckt");
    assert.equal(view.visible, true, "Fallback-Panel nicht sichtbar");
    assert.equal(view.canvas, 0, "Canvas trotz CDN-Ausfall");
    assert.equal(view.labels, 0, "Labels trotz CDN-Ausfall");
    assert.match(view.income, /87'829\.2 Mio\. CHF/);
    assert.match(view.expenses, /87'569\.9 Mio\. CHF/);
    assert.match(view.saldo, /\+259\.3 Mio\. CHF/);
    assert.match(view.legend, /24'736\.7 Mio\. CHF/);
    assert.match(view.legend, /am Bundespool vorbei/);
    assert.match(view.source, /Quelle: EFV, Bundesfinanzen – Gesamthaushalt/);

    const errors = page
      .consoleErrors()
      .filter((line) => !/jsdelivr|ERR_|Failed to load resource/i.test(line));
    assert.deepEqual(errors, [], "Konsolenfehler ausserhalb des CDN-Ausfalls");
    await page.close();
  } finally {
    await blocked.close();
  }
});

test("TC-6.3/6.4 (FR-003) Spalten, Gruppierung und keine Überlappung bei 1440", async () => {
  const page = await openPage(browser, LABELS_URL, { width: 1440, height: 900 });
  await page.waitFor(READY);
  const snapshot = await page.evaluate(SNAPSHOT);
  const expectedGroups = await page.evaluate(
    `new Set(window.__harness.model.labels.filter((label) => label.kind === "band")
      .map((label) => label.target)).size`,
  );

  const left = snapshot.labels.filter((label) => label.cls.includes("label--income"));
  const bands = snapshot.labels.filter((label) => label.cls.includes("label--band"));
  const right = snapshot.labels.filter((label) => label.cls.includes("label--right"));
  assert.ok(left.length >= 8, `zu wenige Einnahmen-Labels: ${left.length}`);
  assert.ok(right.length >= 8, `zu wenige Ausgaben-Labels: ${right.length}`);
  assert.equal(bands.length, expectedGroups, "Band-Labels nicht pro Ziel gruppiert");

  for (const label of [...left, ...bands]) {
    assert.ok(
      Math.abs(label.left - (snapshot.wrap.left + 6)) <= 1.5,
      `linke Spalte: ${label.text} (${label.left})`,
    );
  }
  for (const label of right) {
    assert.ok(
      Math.abs(label.right - (snapshot.wrap.right - 6)) <= 1.5,
      `rechte Spalte nicht rechtsbündig: ${label.text} (${label.right})`,
    );
  }
  for (const label of bands) {
    assert.equal(label.color, "rgb(124, 81, 4)", `Band-Label nicht bernstein: ${label.text}`);
    assert.ok(!label.text.includes("→") && !label.text.includes("->"), "Pfeil im Band-Label");
  }

  assertNoOverlap(snapshot, "label--income");
  assertNoOverlap(snapshot, "label--band");
  assertNoOverlap(snapshot, "label--right");
  assertInsideWrap(snapshot);
  await page.close();
});

test("TC-6.5 (FR-004) Tooltip-Inhalt, Quellenlinks und Hover-Sync", async () => {
  const page = await openPage(browser, LABELS_URL, { width: 1440, height: 900 });
  await page.waitFor(READY);

  await page.evaluate(`(() => {
    window.__highlighted = null;
    window.__downplayed = null;
    window.__harness.chart.highlight = (id) => { window.__highlighted = id; };
    window.__harness.chart.downplay = (id) => { window.__downplayed = id; };
  })()`);

  const income = await page.evaluate(`(() => {
    const el = document.querySelector('#chart-labels [data-kind="income"][data-name="Übrige Verbrauchssteuern"]');
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await page.move(5, 5);
  await page.move(income.x, income.y);

  const tip = await page.waitFor(`(() => {
    const tip = document.getElementById("chart-tip");
    if (tip.hidden || !tip.textContent) return null;
    return {
      text: tip.textContent,
      links: [...tip.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
      rect: (() => { const r = tip.getBoundingClientRect(); return { top: r.top, right: r.right, bottom: r.bottom, left: r.left }; })(),
      wrap: (() => { const r = document.getElementById("chart-wrap").getBoundingClientRect(); return { top: r.top, right: r.right, bottom: r.bottom, left: r.left }; })(),
    };
  })()`);

  assert.match(tip.text, /Übrige Verbrauchssteuern/);
  assert.match(tip.text, /8'002\.7 Mio\. CHF/);
  assert.match(tip.text, /9\.1 % der Einnahmen/);
  assert.match(tip.text, /1'932\.0 Mio\. CHF an AHV\/IV \(Tabaksteuer\)/);
  assert.ok(tip.links.length >= 1, "keine Quellenangabe verlinkt");
  for (const link of tip.links) assert.match(link, /^https:\/\//);
  assert.ok(tip.rect.right <= tip.wrap.right + 1, "Tooltip läuft rechts heraus");

  const highlighted = await page.waitFor(
    `window.__highlighted === "income:Übrige Verbrauchssteuern"`,
  );
  assert.equal(highlighted, true);
  await page.move(5, 5);
  const downplayed = await page.waitFor(
    `window.__downplayed === "income:Übrige Verbrauchssteuern"`,
  );
  assert.equal(downplayed, true);

  // Band-Label: Bindungsregel, Betrag, Quelle und Rechtsgrund.
  const band = await page.evaluate(`(() => {
    const el = document.querySelector('#chart-labels .label--band');
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await page.move(band.x, band.y);
  const bandTip = await page.waitFor(`(() => {
    const tip = document.getElementById("chart-tip");
    if (tip.hidden) return null;
    return {
      text: tip.textContent,
      links: [...tip.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    };
  })()`);
  assert.match(bandTip.text, /Zweckbindung|Kantonsanteil/);
  assert.match(bandTip.text, /Mio\. CHF/);
  assert.match(bandTip.text, /Quelle:/);
  assert.match(bandTip.text, /Rechtsgrund:/);
  assert.ok(bandTip.links.length >= 2, "Quelle/Rechtsgrund nicht verlinkt");

  // TC-6.7: Tooltip am rechten Rand bleibt im Wrapper.
  const right = await page.evaluate(`(() => {
    const el = [...document.querySelectorAll("#chart-labels .label--right")].pop();
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await page.move(5, 5);
  await page.move(right.x, right.y);
  const edgeTip = await page.waitFor(`(() => {
    const tip = document.getElementById("chart-tip");
    if (tip.hidden) return null;
    const rect = tip.getBoundingClientRect();
    const wrap = document.getElementById("chart-wrap").getBoundingClientRect();
    return {
      text: tip.textContent,
      inside: rect.left >= wrap.left - 1 && rect.right <= wrap.right + 1 &&
        rect.top >= wrap.top - 1 && rect.bottom <= wrap.bottom + 1,
    };
  })()`);
  assert.ok(edgeTip.text.length > 0);
  assert.equal(edgeTip.inside, true, "Tooltip am rechten Rand läuft aus dem Wrapper");
  await page.close();
});

test("TC-6.1 (C-005) Escaping im DOM: Datenstrings erzeugen kein Markup", async () => {
  const page = await openPage(browser, `${LABELS_URL}?xss=1`, {
    width: 1440,
    height: 900,
  });
  await page.waitFor(READY);

  const view = await page.evaluate(`(() => ({
    images: document.querySelectorAll("#chart-labels img").length,
    xss: window.__xss === 1,
    labels: [...document.querySelectorAll("#chart-labels .label")].map((el) => el.textContent),
  }))()`);
  assert.equal(view.images, 0, "Bild aus Datenstring entstanden");
  assert.equal(view.xss, false, "onerror-Handler ausgeführt");
  assert.ok(
    view.labels.some((text) => text.includes("<img src=x")),
    "Name nicht als Text lesbar",
  );

  const target = await page.evaluate(`(() => {
    const el = [...document.querySelectorAll("#chart-labels .label")]
      .find((node) => node.textContent.includes("<img"));
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await page.move(target.x, target.y);
  const tip = await page.waitFor(`(() => {
    const tip = document.getElementById("chart-tip");
    if (tip.hidden) return null;
    return { text: tip.textContent, images: tip.querySelectorAll("img").length };
  })()`);
  assert.equal(tip.images, 0);
  assert.ok(tip.text.includes("<img src=x"), "Tooltip-Text nicht lesbar");
  await page.close();
});

test("TC-6.6/6.7 (Platzierung) Resize, Fokus, Bund-Klick und Mobil-Tooltip", async () => {
  const page = await openPage(browser, LABELS_URL, { width: 1440, height: 900 });
  await page.waitFor(READY);
  const start = await page.evaluate(SNAPSHOT);

  await page.viewport(800, 700);
  await page.waitFor(`window.__harness.places > ${start.places}`);
  await page.waitFor(`window.__harness.finished > ${start.finished}`);
  const resized = await page.evaluate(SNAPSHOT);
  const moved = resized.labels.some((label) => {
    const before = start.labels.find((item) => item.name === label.name && item.kind === label.kind);
    return before && Math.abs(before.top - label.top) > 5;
  });
  assert.ok(moved, "Labels folgen dem Resize nicht (stehen geblieben)");
  assertNoOverlap(resized, "label--income");
  assertNoOverlap(resized, "label--right");
  assertInsideWrap(resized);

  // Fokus auf ein Aufgabengebiet: Labels bauen neu, zurück über den Bund-Knoten.
  const expense = await page.evaluate(`window.__harness.point("expense:Soziale Wohlfahrt")`);
  const beforeFocusFinished = await page.evaluate("window.__harness.finished");
  await page.click(expense.x, expense.y);
  await page.waitFor(
    `window.__harness.focus && window.__harness.focus.name === "Soziale Wohlfahrt"`,
  );
  await page.waitFor(`window.__harness.finished > ${beforeFocusFinished}`);
  const focused = await page.evaluate(`(() => ({
    backHidden: document.getElementById("back").hidden,
    crumb: document.getElementById("crumb").textContent,
    bands: [...document.querySelectorAll("#chart-labels .label--band")].map((el) => el.dataset.name),
  }))()`);
  assert.equal(focused.backHidden, false, "Zurück-Schaltfläche bleibt versteckt");
  assert.match(focused.crumb, /Soziale Wohlfahrt/);
  assert.ok(focused.bands.length >= 1, "Band-Labels fehlen im Fokus");

  const bund = await page.evaluate(`window.__harness.point("bund")`);
  await page.click(bund.x, bund.y);
  await page.waitFor(`window.__harness.focus === null`);
  const back = await page.evaluate(`(() => ({
    backHidden: document.getElementById("back").hidden,
    crumb: document.getElementById("crumb").textContent,
  }))()`);
  assert.equal(back.backHidden, true, "Zurück bleibt nach Bund-Klick sichtbar");
  assert.match(back.crumb, /Ebene 1/);

  // Mobil: 390 px, keine Überlappung, alles im Wrapper, Tooltip unter/über dem Label.
  const beforeMobile = await page.evaluate(SNAPSHOT);
  await page.viewport(390, 800);
  await page.waitFor(`window.__harness.places > ${beforeMobile.places}`);
  await page.waitFor(`window.__harness.finished > ${beforeMobile.finished}`);
  const mobile = await page.evaluate(SNAPSHOT);
  assertNoOverlap(mobile, "label--income");
  assertNoOverlap(mobile, "label--band");
  assertNoOverlap(mobile, "label--right");
  assertInsideWrap(mobile);

  const right = await page.evaluate(`(() => {
    const el = [...document.querySelectorAll("#chart-labels .label--right")].pop();
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await page.move(5, 5);
  await page.move(right.x, right.y);
  const mobileTip = await page.waitFor(`(() => {
    const tip = document.getElementById("chart-tip");
    if (tip.hidden) return null;
    const rect = tip.getBoundingClientRect();
    const wrap = document.getElementById("chart-wrap").getBoundingClientRect();
    const label = [...document.querySelectorAll("#chart-labels .label--right")].pop()
      .getBoundingClientRect();
    return {
      text: tip.textContent,
      inside: rect.left >= wrap.left - 1 && rect.right <= wrap.right + 1 &&
        rect.top >= wrap.top - 1 && rect.bottom <= wrap.bottom + 1,
      beside: Math.min(rect.bottom, label.bottom) - Math.max(rect.top, label.top) > 0.5 &&
        (rect.right <= label.left + 1 || rect.left >= label.right - 1),
    };
  })()`);
  assert.ok(mobileTip.text.length > 0);
  assert.equal(mobileTip.inside, true, "Mobil-Tooltip läuft aus dem Wrapper");
  assert.equal(mobileTip.beside, false, "Mobil-Tooltip steht neben statt über/unter dem Label");
  await page.close();
});

/* ---------- Fokus-Modus auf der Produktionsseite (#7 / [#1.6]) ----------
 * Testdesign: QA-Kommentar auf Issue #7 (TC-7.2…TC-7.7). Die Seiteninhalte
 * kommen aus index.html und js/main.js; das Modell aus js/model.js dient als
 * Orakel für Labels, Summen und Brotkrume (FR-006, FR-007).
 */

const PROD = `${BASE}/index.html`;
const PROD_READY = `Boolean(window.echarts &&
  window.echarts.getInstanceByDom(document.getElementById("chart")) &&
  document.querySelectorAll("#chart-labels .label").length > 5 &&
  document.getElementById("crumb").textContent !== "")`;

const PROD_STATE = `(() => {
  const legend = document.getElementById("legend");
  const notes = document.getElementById("notes");
  const back = document.getElementById("back");
  const crumb = document.getElementById("crumb");
  const hint = document.getElementById("hint");
  const legendRect = legend.getBoundingClientRect();
  const notesRect = notes.getBoundingClientRect();
  return {
    crumb: crumb.textContent,
    hint: hint.textContent,
    backHidden: back.hidden,
    legendHidden: legend.hidden,
    legendVisible: legendRect.height > 0 && legendRect.width > 0,
    notesHidden: notes.hidden,
    notesVisible: notesRect.height > 0 && notesRect.width > 0,
    labels: [...document.querySelectorAll("#chart-labels .label")].map((el) => ({
      kind: el.dataset.kind,
      name: el.dataset.name,
      cls: el.className,
    })),
  };
})()`;

const PROD_GEOMETRY = `(() => {
  const chartEl = document.getElementById("chart");
  const wrap = document.getElementById("chart-wrap").getBoundingClientRect();
  const instance = window.echarts.getInstanceByDom(chartEl);
  const series = instance.getModel().getSeriesByIndex(0);
  const data = series.getData();
  const info = series.layoutInfo || { x: 0, y: 0 };
  const box = chartEl.getBoundingClientRect();
  const nodes = [];
  for (let index = 0; index < data.count(); index += 1) {
    const layout = data.getItemLayout(index);
    if (!layout) continue;
    nodes.push({
      id: data.getName(index),
      left: box.left + info.x + layout.x,
      right: box.left + info.x + layout.x + layout.dx,
      top: box.top + info.y + layout.y,
      bottom: box.top + info.y + layout.y + layout.dy,
    });
  }
  const labels = [...document.querySelectorAll("#chart-labels .label")].map((el) => {
    const rect = el.getBoundingClientRect();
    return {
      kind: el.dataset.kind,
      name: el.dataset.name,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
    };
  });
  const hits = nodes
    .filter((node) => node.right >= Math.max(...nodes.map((item) => item.right)) - 1)
    .map((node) => {
      const hit = document.elementFromPoint(
        (node.left + node.right) / 2,
        (node.top + node.bottom) / 2,
      );
      return { id: node.id, tag: hit ? hit.tagName : null };
    });
  return {
    wrap: { left: wrap.left, right: wrap.right, top: wrap.top, bottom: wrap.bottom },
    nodes,
    labels,
    hits,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  };
})()`;

function labelPointExpression(kind, name) {
  return `(() => {
    const el = [...document.querySelectorAll("#chart-labels .label")]
      .find((item) => item.dataset.kind === ${JSON.stringify(kind)} &&
        item.dataset.name === ${JSON.stringify(name)});
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`;
}

function nodePointExpression(id) {
  return `(() => {
    const chartEl = document.getElementById("chart");
    const instance = window.echarts.getInstanceByDom(chartEl);
    const series = instance.getModel().getSeriesByIndex(0);
    const data = series.getData();
    const info = series.layoutInfo || { x: 0, y: 0 };
    const box = chartEl.getBoundingClientRect();
    for (let index = 0; index < data.count(); index += 1) {
      if (data.getName(index) !== ${JSON.stringify(id)}) continue;
      const layout = data.getItemLayout(index);
      return {
        x: box.left + info.x + layout.x + layout.dx / 2,
        y: box.top + info.y + layout.y + layout.dy / 2,
      };
    }
    return null;
  })()`;
}

async function clickLabel(page, kind, name) {
  const point = await page.waitFor(labelPointExpression(kind, name));
  await page.click(point.x, point.y);
}

async function modelFor(page, focus) {
  return page.evaluate(`(async () => {
    const { buildModel } = await import("/js/model.js");
    const { STRINGS } = await import("/js/strings.js");
    const model = buildModel(BUDGET, ${JSON.stringify(focus)});
    return {
      labels: model.labels.map((label) => ({
        kind: label.kind,
        name: label.kind === "band" ? label.target || label.name : label.name,
      })),
      nodes: model.nodes.map((node) => ({
        id: node.id, name: node.name, value: node.value, kind: node.kind,
      })),
      edges: model.edges.map((edge) => ({
        source: edge.source, target: edge.target, value: edge.value, kind: edge.kind,
      })),
      excerpt: model.excerpt,
      flows: model.flows,
      totals: model.totals,
      expectedCrumb: model.excerpt
        ? STRINGS.crumbFocus({
            side: model.mode === "income" ? "income" : "expense",
            name: model.excerpt.name || (model.focus && model.focus.name),
            value: model.excerpt.value,
            total: model.excerpt.total,
          })
        : STRINGS.crumbLevel1,
    };
  })()`);
}

function domLabelKeys(state) {
  return [...new Set(state.labels.map((label) => `${label.kind}:${label.name}`))].sort();
}

function modelLabelKeys(model) {
  return [...new Set(model.labels.map((label) => `${label.kind}:${label.name}`))].sort();
}

function assertNoLabelNodeOverlap(geometry) {
  for (const label of geometry.labels) {
    for (const node of geometry.nodes) {
      assert.ok(
        !overlaps(label, node),
        `Label «${label.name}» (${label.kind}) verdeckt Knoten ${node.id}`,
      );
    }
  }
}

function productionErrors(page) {
  return page
    .consoleErrors()
    .filter((line) => !/jsdelivr|ERR_|Failed to load resource|favicon/i.test(line));
}

test("TC-7.2/7.7 (FR-006) Label-Klick drillt, Hint wechselt, eine Ebene tief", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);
  const start = await page.evaluate(PROD_STATE);
  assert.equal(start.hint, "Klick auf einen Knoten = Fokus");
  assert.equal(start.backHidden, true);
  assert.equal(start.legendVisible, true);
  const overview = await modelFor(page, null);
  assert.deepEqual(domLabelKeys(start), modelLabelKeys(overview));

  const traffic = start.labels.find((label) => label.kind === "expense" && label.name === "Verkehr");
  assert.ok(traffic, "Verkehr-Label fehlt");

  await clickLabel(page, "expense", "Verkehr");
  await page.waitFor(`document.getElementById("crumb").textContent.includes("Verkehr")`);
  await page.waitFor(
    `document.querySelectorAll("#chart-labels .label--right").length > 0 &&
     document.getElementById("back").hidden === false`,
  );
  const focused = await page.evaluate(PROD_STATE);
  const trafficModel = await modelFor(page, { side: "expense", name: "Verkehr" });

  assert.equal(focused.hint, "Klick auf den Mittelknoten = zurück");
  assert.equal(focused.backHidden, false);
  assert.equal(focused.legendHidden, true, "Legende bleibt im Fokus sichtbar");
  assert.equal(focused.legendVisible, false);
  assert.equal(focused.notesHidden, true, "Fussnoten bleiben im Fokus sichtbar");
  assert.equal(focused.crumb, trafficModel.expectedCrumb);
  assert.match(
    focused.crumb,
    /^Ausgaben › Verkehr · Ausschnitt 11'676 von 87'570 · 13\.3 %$/,
  );
  assert.deepEqual(domLabelKeys(focused), modelLabelKeys(trafficModel));
  assert.ok(
    focused.labels.some((label) => label.name === "Schienenverkehr und öffentlicher Verkehr"),
    "Kind «Schienenverkehr und öffentlicher Verkehr» fehlt",
  );
  assert.ok(
    focused.labels.some((label) => label.name === "Strassenverkehr"),
    "Kind «Strassenverkehr» fehlt",
  );

  // Klick auf ein Kind im Fokus öffnet keine zweite Ebene (FR-006).
  const beforeChild = await page.evaluate(`document.getElementById("crumb").textContent`);
  await clickLabel(page, "expense", "Strassenverkehr");
  const afterChild = await page.evaluate(`document.getElementById("crumb").textContent`);
  assert.equal(afterChild, beforeChild);

  // «← zurück» stellt die Gesamtansicht vollständig her.
  const back = await page.evaluate(`(() => {
    const rect = document.getElementById("back").getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await page.click(back.x, back.y);
  await page.waitFor(`document.getElementById("back").hidden === true`);
  const restored = await page.evaluate(PROD_STATE);
  assert.equal(restored.crumb, "Ebene 1 · Aufgabengebiete und Einnahmearten");
  assert.equal(restored.hint, "Klick auf einen Knoten = Fokus");
  assert.equal(restored.legendVisible, true, "Legende kommt nicht zurück");
  assert.equal(restored.notesHidden, start.notesHidden, "Fussnoten-Sichtbarkeit nicht wiederhergestellt");
  assert.deepEqual(domLabelKeys(restored), modelLabelKeys(overview));
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("TC-7.3/7.5 (FR-006/FR-007) Canvas-Klick, Brotkrume, Bund-Klick", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const social = await page.waitFor(nodePointExpression("expense:Soziale Wohlfahrt"));
  await page.click(social.x, social.y);
  await page.waitFor(
    `document.getElementById("crumb").textContent.includes("Soziale Wohlfahrt")`,
  );
  const crumb = await page.evaluate(`document.getElementById("crumb").textContent`);
  assert.equal(
    crumb,
    "Ausgaben › Soziale Wohlfahrt · Ausschnitt 30'034 von 87'570 · 34.3 %",
  );
  const model = await modelFor(page, { side: "expense", name: "Soziale Wohlfahrt" });
  assert.equal(crumb, model.expectedCrumb);
  const focused = await page.evaluate(PROD_STATE);
  assert.deepEqual(domLabelKeys(focused), modelLabelKeys(model));

  // Bund-Knoten im Fokus führt zurück (FR-006).
  const bund = await page.waitFor(nodePointExpression("bund"));
  await page.click(bund.x, bund.y);
  await page.waitFor(`document.getElementById("back").hidden === true`);
  const back = await page.evaluate(PROD_STATE);
  assert.equal(back.crumb, "Ebene 1 · Aufgabengebiete und Einnahmearten");
  assert.equal(back.legendVisible, true);
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("TC-7.6 (FR-007) Summen und Brotkrume in Stichproben-Fokus", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const samples = [
    { kind: "expense", name: "Soziale Wohlfahrt" },
    { kind: "expense", name: "Verkehr" },
    { kind: "income", name: "Mehrwertsteuer" },
  ];

  for (const sample of samples) {
    await clickLabel(page, sample.kind, sample.name);
    await page.waitFor(
      `document.getElementById("crumb").textContent.includes(${JSON.stringify(sample.name)})`,
    );
    const model = await modelFor(page, { side: sample.kind, name: sample.name });
    const state = await page.evaluate(PROD_STATE);
    assert.equal(state.crumb, model.expectedCrumb, `Brotkrume inkonsistent: ${sample.name}`);
    assert.deepEqual(domLabelKeys(state), modelLabelKeys(model), `Labels: ${sample.name}`);

    assert.ok(model.excerpt, `Ausschnitt fehlt: ${sample.name}`);
    assert.equal(
      model.excerpt.total,
      sample.kind === "expense" ? model.totals.expenses : model.totals.income,
    );
    assert.equal(
      (Math.round((model.excerpt.value / model.excerpt.total) * 1000) / 10).toFixed(1) + " %",
      model.excerpt.percent,
      `Anteil inkonsistent: ${sample.name}`,
    );

    // Bund ein = aus (sichtbare Flüsse plus unsichtbarer Restausgleich).
    const inflow = model.edges
      .filter((edge) => edge.target === "bund")
      .reduce((sum, edge) => sum + edge.value, 0);
    const outflow = model.edges
      .filter((edge) => edge.source === "bund")
      .reduce((sum, edge) => sum + edge.value, 0);
    // Kanten sind auf 0.1 Mio. gerundet; die Chart-Schicht gleicht den Rest aus.
    assert.ok(
      Math.abs(inflow - outflow) <= 0.1,
      `Bund unbalanciert: ${sample.name} (${inflow} / ${outflow})`,
    );

    if (sample.kind === "expense") {
      const children = model.nodes.filter((node) => node.kind === "expense");
      const sum = children.reduce((total, node) => total + node.value, 0);
      assert.ok(
        Math.abs(sum - model.excerpt.value) <= 0.1,
        `Kindsumme: ${sample.name} (${sum} / ${model.excerpt.value})`,
      );
    } else {
      assert.ok(
        Math.abs(model.flows.band + model.flows.bund - model.excerpt.value) <= 0.1,
        `Flusssumme: ${sample.name}`,
      );
    }

    const back = await page.evaluate(`(() => {
      const rect = document.getElementById("back").getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await page.click(back.x, back.y);
    await page.waitFor(`document.getElementById("back").hidden === true`);
  }

  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("Rider #6-C (FR-001/NFR-004) Labels neben den Knotenspalten, rechts klickbar", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  for (const [width, height] of [[1440, 900], [800, 700], [390, 800]]) {
    await page.viewport(width, height);
    await page.waitFor(
      `window.echarts.getInstanceByDom(document.getElementById("chart")).getWidth() ===
       document.getElementById("chart").clientWidth &&
       document.querySelectorAll("#chart-labels .label").length > 5`,
    );
    // Platzierung läuft nach `finished` im nächsten Frame; zwei Frames abwarten.
    await page.evaluate(
      `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
    );
    const geometry = await page.evaluate(PROD_GEOMETRY);
    assert.ok(geometry.labels.length >= 8, `zu wenige Labels bei ${width}px`);
    assertNoLabelNodeOverlap(geometry);
    assert.ok(
      geometry.scrollWidth <= geometry.innerWidth + 1,
      `horizontaler Scroll bei ${width}px: ${geometry.scrollWidth} > ${geometry.innerWidth}`,
    );
    for (const hit of geometry.hits) {
      assert.equal(hit.tag, "CANVAS", `rechte Knotenspalte nicht klickbar: ${hit.id} (${width}px)`);
    }
  }

  // Rechte Spalte tatsächlich mit der Maus treffen (390 px).
  await page.viewport(390, 800);
  const point = await page.waitFor(nodePointExpression("expense:Verkehr"));
  await page.click(point.x, point.y);
  await page.waitFor(`document.getElementById("crumb").textContent.includes("Verkehr")`);
  const state = await page.evaluate(PROD_STATE);
  assert.equal(state.backHidden, false);
  assert.match(state.crumb, /^Ausgaben › Verkehr/);
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

/* ---------- Legende, Bänder und Fussnoten (#8 / [#1.7]) ----------
 * Testdesign: QA-Kommentar auf Issue #8 (TC-8.1…TC-8.6) mit dem
 * Orchestrator-Entscheid zur Band-Zählung: 20 kuratierte Regeln → 18 gerenderte
 * Band-Flüsse → 8 Ziel-Etiketten. Die Produktionsseite (index.html + BUDGET)
 * ist die Prüffläche; das Modell dient als Orakel.
 */

async function backPoint(page) {
  return page.evaluate(`(() => {
    const rect = document.getElementById("back").getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
}

/** Zwei Frames abwarten — die Label-Platzierung läuft nach `finished` im Frame. */
async function settle(page) {
  await page.evaluate(
    `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
  );
}

async function hoverBand(page, name) {
  await settle(page);
  const point = await page.waitFor(labelPointExpression("band", name));
  await page.move(5, 5);
  await page.move(point.x, point.y);
  return page.waitFor(`(() => {
    const tip = document.getElementById("chart-tip");
    if (tip.hidden) return null;
    return {
      text: tip.textContent,
      links: [...tip.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    };
  })()`);
}

test("TC-8.2 (FR-012) 20 Regeln → 18 Band-Flüsse → 8 Etiketten, ohne Doppelzählung", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const stats = await page.evaluate(`(async () => {
    const { buildModel } = await import("/js/model.js");
    const model = buildModel(BUDGET);
    const kindOf = (id) => (model.nodes.find((node) => node.id === id) || {}).kind || null;
    const bandEdges = model.edges.filter((edge) => edge.kind === "band");
    return {
      rules: BUDGET.earmarks.length,
      bands: model.bands.length,
      bandEdges: bandEdges.length,
      direct: bandEdges.every((edge) => kindOf(edge.source) === "income" &&
        ["expense", "sonderrechnung"].includes(kindOf(edge.target))),
      bandSum: bandEdges.reduce((sum, edge) => sum + edge.value, 0),
      poolIn: model.edges
        .filter((edge) => edge.kind === "pool" && edge.target === "bund")
        .reduce((sum, edge) => sum + edge.value, 0),
      income: BUDGET.totals.income,
      earmarksTotal: BUDGET.earmarksTotal,
      targets: [...new Set(model.labels.filter((label) => label.kind === "band")
        .map((label) => label.target))].length,
    };
  })()`);

  assert.equal(stats.rules, 20, "kuratierte Regeln im Datenartefakt");
  assert.equal(stats.bands, 18, "Band-Flüsse im Modell");
  assert.equal(stats.bandEdges, 18, "Band-Kanten im Modell");
  assert.equal(stats.direct, true, "Band mit Zwischenknoten");
  assert.equal(stats.targets, 8, "Ziel-Etiketten im Modell");

  const pills = await page.waitFor(`document.querySelectorAll("#chart-labels .label--band").length`);
  assert.equal(pills, 8, "Band-Etiketten im Overlay");

  // Regression gegen Doppelzählung (Toleranz: Rundung je Kante).
  assert.ok(
    Math.abs(stats.poolIn - (stats.income - stats.earmarksTotal)) <= 0.1,
    `Pool-Zufluss ${stats.poolIn} statt ${stats.income} − ${stats.earmarksTotal}`,
  );
  assert.ok(
    Math.abs(stats.bandSum - stats.earmarksTotal) <= 0.1,
    `Band-Summe ${stats.bandSum} statt ${stats.earmarksTotal}`,
  );
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("TC-8.1 (FR-005) Legende: Betrag, Anteil, zwei Flussarten und Farbproben", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const legend = await page.evaluate(`(() => {
    const box = document.getElementById("legend");
    const rect = box.getBoundingClientRect();
    return {
      visible: !box.hidden && rect.width > 0 && rect.height > 0,
      text: document.getElementById("legend-text").textContent,
      flow: document.getElementById("legend-flow").textContent,
      bandGradient: getComputedStyle(document.querySelector(".legend__band")).backgroundImage,
      poolColor: getComputedStyle(document.querySelector(".legend__pool")).backgroundColor,
    };
  })()`);

  assert.equal(legend.visible, true, "Legende nicht sichtbar");
  assert.match(legend.text, /24'736\.7 Mio\. CHF \(28\.2 % der Einnahmen\)/);
  assert.match(legend.text, /am Bundespool vorbei/);
  assert.match(legend.flow, /Grau: normaler Fluss über den Bundespool/);
  assert.match(legend.flow, /Bernstein: zweckgebunden direkt zum Ziel/);
  assert.match(legend.bandGradient, /rgb\(184, 121, 10\)|rgb\(173, 111, 5\)/);
  assert.equal(legend.poolColor, "rgb(213, 222, 225)");

  // 390 px (NFR-004): Legende bleibt sichtbar und nennt die Werte.
  await page.viewport(390, 800);
  await settle(page);
  const mobile = await page.evaluate(`(() => {
    const box = document.getElementById("legend");
    const rect = box.getBoundingClientRect();
    return {
      visible: !box.hidden && rect.width > 0 && rect.height > 0,
      text: document.getElementById("legend-text").textContent,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  })()`);
  assert.equal(mobile.visible, true, "Legende bei 390 px nicht sichtbar");
  assert.match(mobile.text, /24'736\.7 Mio\. CHF \(28\.2 % der Einnahmen\)/);
  assert.ok(
    mobile.scrollWidth <= mobile.innerWidth + 1,
    `horizontaler Scroll bei 390 px: ${mobile.scrollWidth} > ${mobile.innerWidth}`,
  );
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("TC-8.3 (FR-012) Fussnoten: vier Vermerke, Serafe ohne Band, im Fokus ausgeblendet", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const notes = await page.waitFor(`(() => {
    const section = document.getElementById("notes");
    const list = document.getElementById("notes-list");
    if (!section || section.hidden || !list || !list.textContent) return null;
    const rect = section.getBoundingClientRect();
    return {
      visible: rect.width > 0 && rect.height > 0,
      items: [...list.querySelectorAll("li")].map((li) => li.textContent),
      serafeBand: [...document.querySelectorAll("#chart-labels .label--band")]
        .some((el) => el.textContent.includes("Serafe")) ||
        BUDGET.earmarks.some((rule) => /Serafe/i.test(rule.anchor + rule.purpose)),
    };
  })()`);

  assert.equal(notes.visible, true, "Fussnoten-Block nicht sichtbar");
  assert.equal(notes.items.length, 4, "vier Vermerke");
  assert.match(notes.items[0], /10 Posten, zusammen 313\.0 Mio\. CHF/);
  assert.match(notes.items[0], /Abwasserabgabe/);
  assert.match(notes.items[0], /Mineralölsteuer Fluganteil/);
  assert.match(notes.items[1], /1'467\.0 Mio\. CHF/);
  assert.match(notes.items[1], /ausserhalb der Erfolgsrechnung/);
  assert.match(notes.items[1], /kein Band/);
  assert.match(notes.items[2], /Kontrolltotal 6'625\.0 Mio\. CHF/);
  assert.match(notes.items[2], /dargestellt 6'575\.0 Mio\. CHF/);
  assert.match(notes.items[2], /50\.0 Mio\. CHF bleiben offen ausgewiesen, nicht weggebucht/);
  assert.match(notes.items[3], /2025: 0\.0 Mio\. CHF/);
  assert.match(notes.items[3], /nicht in den NAF eingelegt/);
  assert.equal(notes.serafeBand, false, "Serafe bekommt ein Band");

  // Im Fokus ausgeblendet, beim Rückweg wieder sichtbar.
  await clickLabel(page, "expense", "Verkehr");
  await page.waitFor(`document.getElementById("notes").hidden === true`);
  await page.waitFor(`document.getElementById("back").hidden === false`);
  const back = await backPoint(page);
  await page.click(back.x, back.y);
  await page.waitFor(`document.getElementById("notes").hidden === false`);

  // 390 px (NFR-004): Block bleibt sichtbar, kein horizontaler Scroll.
  await page.viewport(390, 800);
  await settle(page);
  const mobile = await page.evaluate(`(() => {
    const section = document.getElementById("notes");
    const rect = section.getBoundingClientRect();
    return {
      visible: !section.hidden && rect.width > 0 && rect.height > 0,
      text: document.getElementById("notes-list").textContent,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  })()`);
  assert.equal(mobile.visible, true, "Fussnoten bei 390 px nicht sichtbar");
  assert.match(mobile.text, /313\.0 Mio\. CHF/);
  assert.match(mobile.text, /1'467\.0 Mio\. CHF/);
  assert.ok(
    mobile.scrollWidth <= mobile.innerWidth + 1,
    `horizontaler Scroll bei 390 px: ${mobile.scrollWidth} > ${mobile.innerWidth}`,
  );
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("TC-8.4 (FR-004/C-008) Band-Tooltips je Regel: Bindungsart, Betrag, Quelle, Rechtsgrund", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const names = await page.evaluate(
    `[...document.querySelectorAll("#chart-labels .label--band")].map((el) => el.dataset.name)`,
  );
  assert.ok(names.length >= 5, `zu wenige Band-Etiketten: ${names.length}`);

  const seen = [];
  for (const name of names) {
    const tip = await hoverBand(page, name);
    assert.match(tip.text, /Zweckbindung|Kantonsanteil/, name);
    assert.match(tip.text, /Mio\. CHF/, name);
    assert.match(tip.text, /Quelle:/, name);
    assert.match(tip.text, /Rechtsgrund:/, name);
    assert.ok(tip.links.length >= 2, `Quelle/Rechtsgrund fehlen: ${name}`);
    for (const link of tip.links) assert.match(link, /^https:\/\//);
    seen.push(tip);
  }
  await page.move(5, 5);

  const texts = seen.map((tip) => tip.text).join("\n");
  const links = seen.flatMap((tip) => tip.links);
  assert.match(texts, /Kantonsanteil/, "keine Kantonsanteil-Regel belegt");
  assert.ok(links.some((href) => href.includes("efv.admin.ch")), "kein Quellen-Link");
  assert.ok(links.some((href) => href.includes("fedlex.admin.ch")), "kein Rechtsgrund-Link");
  await page.close();
});

test("TC-8.5 (FR-012) MWST-Band-Tooltips nennen die Offenheit (50 Mio.)", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  for (const name of ["BIF", "Soziale Wohlfahrt"]) {
    const tip = await hoverBand(page, name);
    assert.match(tip.text, /MWST/, name);
    assert.match(tip.text, /Offen ausgewiesen: 50\.0 Mio\. CHF/, name);
    assert.match(tip.text, /Kontrolltotal 6'625\.0 Mio\. CHF/, name);
    assert.match(tip.text, /nicht weggebucht/, name);
  }
  await page.move(5, 5);
  await page.close();
});

test("TC-8.6 (FR-005) Fokus-Filterung: nur on-budget-Bänder mit Ziel im Aufgabengebiet", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const expected = await page.evaluate(`(async () => {
    const { buildModel } = await import("/js/model.js");
    const model = buildModel(BUDGET, { side: "expense", name: "Verkehr" });
    return {
      bands: model.bands.map((band) => ({
        anchor: band.anchor, target: band.target, zielArt: band.zielArt, amount: band.amount,
      })),
      labels: [...new Set(model.labels.filter((label) => label.kind === "band")
        .map((label) => label.target))],
    };
  })()`);
  assert.deepEqual(expected.bands, [
    { anchor: "Übrige Verbrauchssteuern", target: "Verkehr", zielArt: "budget", amount: 1264 },
  ]);
  assert.deepEqual(expected.labels, ["Strassenverkehr"]);

  await clickLabel(page, "expense", "Verkehr");
  await page.waitFor(`document.getElementById("crumb").textContent.includes("Verkehr") &&
    document.querySelectorAll("#chart-labels .label--band").length === 1`);
  const focus = await page.evaluate(`(() => ({
    pills: [...document.querySelectorAll("#chart-labels .label--band")].map((el) => el.dataset.name),
    backHidden: document.getElementById("back").hidden,
  }))()`);
  assert.deepEqual(focus.pills, expected.labels);
  assert.equal(focus.backHidden, false);

  const tip = await hoverBand(page, "Strassenverkehr");
  assert.match(tip.text, /1'264\.0 Mio\. CHF/);
  assert.match(tip.text, /Mineralölsteuer/);

  const back = await backPoint(page);
  await page.click(back.x, back.y);
  await page.waitFor(`document.getElementById("back").hidden === true`);

  // Zweiter Fall: Soziale Wohlfahrt — nur Bänder mit diesem Ziel.
  await clickLabel(page, "expense", "Soziale Wohlfahrt");
  await page.waitFor(`document.getElementById("crumb").textContent.includes("Soziale Wohlfahrt")`);
  const social = await page.evaluate(`(async () => {
    const { buildModel } = await import("/js/model.js");
    const model = buildModel(BUDGET, { side: "expense", name: "Soziale Wohlfahrt" });
    return {
      pills: [...document.querySelectorAll("#chart-labels .label--band")].map((el) => el.dataset.name),
      expected: [...new Set(model.labels.filter((label) => label.kind === "band")
        .map((label) => label.target))],
      targets: model.bands.map((band) => band.target),
      zielArten: model.bands.map((band) => band.zielArt),
    };
  })()`);
  assert.deepEqual(social.pills.sort(), social.expected.sort());
  assert.ok(
    social.targets.every((target) => target === "Soziale Wohlfahrt"),
    "fremdes Ziel im Fokus",
  );
  assert.ok(social.zielArten.every((art) => art === "budget"), "Sonderrechnungs-Band im Fokus");
  assert.ok(!social.pills.includes("Netzzuschlag"), "Sonderrechnungs-Ziel im Fokus");
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});

test("TC-8.3 (NFR-007) CDN-Ausfall: Legende und Fussnoten bleiben gefüllt", async () => {
  const blocked = await startBrowser([
    "--host-resolver-rules=MAP cdn.jsdelivr.net 127.0.0.1:9",
  ]);
  try {
    const page = await openPage(blocked, PROD, { width: 390, height: 800 });
    const view = await page.waitFor(`(() => {
      const section = document.getElementById("notes");
      const list = document.getElementById("notes-list");
      const income = document.getElementById("kpi-income");
      if (!section || !list || !list.textContent || income.textContent === "–") return null;
      return {
        failed: Boolean(window.__echartsFailed),
        legend: document.getElementById("legend-text").textContent,
        notesVisible: !section.hidden && section.getBoundingClientRect().height > 0,
        notes: list.textContent,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    })()`);

    assert.equal(view.failed, true, "__echartsFailed nicht gesetzt");
    assert.match(view.legend, /24'736\.7 Mio\. CHF \(28\.2 % der Einnahmen\)/);
    assert.equal(view.notesVisible, true, "Fussnoten bei CDN-Ausfall nicht sichtbar");
    assert.match(view.notes, /313\.0 Mio\. CHF/);
    assert.match(view.notes, /1'467\.0 Mio\. CHF/);
    assert.ok(
      view.scrollWidth <= view.innerWidth + 1,
      `horizontaler Scroll bei 390 px: ${view.scrollWidth} > ${view.innerWidth}`,
    );
    await page.close();
  } finally {
    await blocked.close();
  }
});

test("Rider #7/TC-8 (FR-006) Tastatur: Enter/Space öffnen den Fokus, Zurück führt zurück", async () => {
  const page = await openPage(browser, PROD, { width: 1440, height: 900 });
  await page.waitFor(PROD_READY);

  const tabbable = await page.evaluate(`(() =>
    [...document.querySelectorAll("#chart-labels .label")].filter((el) =>
      el.getAttribute("tabindex") === "0" && el.getAttribute("role") === "button").length)()`);
  assert.ok(tabbable > 0, "kein fokussierbares Label");

  // Enter auf dem Verkehr-Label öffnet den Ausgaben-Fokus.
  const focused = await page.evaluate(`(() => {
    const el = [...document.querySelectorAll("#chart-labels .label--right")]
      .find((item) => item.dataset.name === "Verkehr");
    if (!el) return false;
    el.focus();
    return document.activeElement === el;
  })()`);
  assert.equal(focused, true, "Label nicht fokussierbar");
  await page.key("Enter");
  await page.waitFor(`document.getElementById("crumb").textContent.includes("Verkehr")`);
  const entered = await page.evaluate(PROD_STATE);
  assert.equal(entered.backHidden, false);
  assert.match(entered.crumb, /^Ausgaben › Verkehr/);

  // «← zurück» stellt die Gesamtansicht wieder her.
  const back = await backPoint(page);
  await page.click(back.x, back.y);
  await page.waitFor(`document.getElementById("back").hidden === true`);
  await page.waitFor(
    `document.querySelector('#chart-labels .label--right[data-name="Verkehr"]') !== null`,
  );
  await settle(page);

  // Leertaste auf einem Einnahmen-Label öffnet den Einnahmen-Fokus.
  const incomeFocused = await page.evaluate(`(() => {
    const el = [...document.querySelectorAll("#chart-labels .label--income")]
      .find((item) => item.dataset.name === "Mehrwertsteuer");
    if (!el) return false;
    el.focus();
    return document.activeElement === el;
  })()`);
  assert.equal(incomeFocused, true);
  await page.key(" ");
  await page.waitFor(
    `document.getElementById("crumb").textContent.includes("Einnahmen › Mehrwertsteuer")`,
  );
  const income = await page.evaluate(PROD_STATE);
  assert.equal(income.backHidden, false);
  const incomeBack = await backPoint(page);
  await page.click(incomeBack.x, incomeBack.y);
  await page.waitFor(`document.getElementById("back").hidden === true`);
  assert.deepEqual(productionErrors(page), []);
  await page.close();
});
