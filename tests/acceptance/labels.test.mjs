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
