/**
 * Minimaler Chrome-DevTools-Protokoll-Client für die Headless-Prüfung (#6).
 * Keine Dependencies (C-004): Node 22 bringt `fetch` und `WebSocket` mit.
 * Server und Browser laufen im Repo-Verzeichnis bzw. in /tmp/opencode.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const PORT = 8124;
export const BASE = `http://127.0.0.1:${PORT}`;
const TMP = "/tmp/opencode";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Statischer Server im Repo-Verzeichnis (nie /tmp).
 */
export async function startServer() {
  const child = spawn(
    "python3",
    ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", REPO],
    { stdio: "ignore" },
  );
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/index.html`);
      if (response.ok) return { child, close: () => child.kill("SIGTERM") };
    } catch (error) {
      // Server startet noch.
    }
    await sleep(50);
  }
  child.kill("SIGTERM");
  throw new Error(`HTTP-Server auf Port ${PORT} nicht erreichbar`);
}

/**
 * Headless Chromium mit frischem Profil; `extraArgs` etwa für den CDN-Block.
 */
export async function startBrowser(extraArgs = []) {
  await mkdir(TMP, { recursive: true });
  const profile = path.join(TMP, `labels-profile-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  await mkdir(profile, { recursive: true });
  const binary = process.env.CHROMIUM || "chromium";
  const child = spawn(
    binary,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      ...extraArgs,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  // Snap-Chromium schreibt kein DevToolsActivePort; die Zeile auf stderr trägt
  // den Port. Beide Quellen beobachten.
  let output = "";
  const remember = (chunk) => {
    output += String(chunk);
  };
  child.stdout.on("data", remember);
  child.stderr.on("data", remember);

  const portDeadline = Date.now() + 15_000;
  let port = 0;
  while (Date.now() < portDeadline && !port) {
    const match = output.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
    if (match) {
      port = Number(match[1]);
      break;
    }
    if (existsSync(path.join(profile, "DevToolsActivePort"))) {
      try {
        port = Number((await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
      } catch (error) {
        // Datei wird noch geschrieben.
      }
    }
    await sleep(50);
  }
  if (!port) {
    child.kill("SIGKILL");
    await rm(profile, { recursive: true, force: true });
    throw new Error(`Chromium meldet keinen Debug-Port: ${output.slice(-400)}`);
  }

  return {
    port,
    child,
    async close() {
      child.kill("SIGTERM");
      await new Promise((resolve) => {
        if (child.exitCode !== null) resolve();
        else child.once("exit", resolve);
      });
      await rm(profile, { recursive: true, force: true });
    },
  };
}

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.events = [];
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      this.events.push(message);
      for (const listener of this.listeners.get(message.method) || []) {
        listener(message.params);
      }
    });
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    return new CDP(socket);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, listener) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(listener);
  }

  off(method, listener) {
    const set = this.listeners.get(method);
    if (set) set.delete(listener);
  }

  waitForEvent(method, timeout = 15_000) {
    return new Promise((resolve, reject) => {
      const listener = (params) => {
        clearTimeout(timer);
        this.off(method, listener);
        resolve(params);
      };
      const timer = setTimeout(() => {
        this.off(method, listener);
        reject(new Error(`Ereignis «${method}» blieb aus`));
      }, timeout);
      this.on(method, listener);
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      const description =
        (result.exceptionDetails.exception && result.exceptionDetails.exception.description) ||
        result.exceptionDetails.text;
      throw new Error(`Page-Fehler: ${description}`);
    }
    return result.result ? result.result.value : undefined;
  }

  async waitFor(expression, timeout = 15_000, interval = 50) {
    const deadline = Date.now() + timeout;
    let lastError = null;
    while (Date.now() < deadline) {
      try {
        const value = await this.evaluate(expression);
        if (value) return value;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    throw new Error(
      `Bedingung blieb aus: ${expression}${lastError ? ` (${lastError.message})` : ""}`,
    );
  }

  async viewport(width, height, deviceScaleFactor = 1) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor,
      mobile: width <= 480,
    });
  }

  /** Synthetischer Touch-Tap auf Viewport-Koordinaten (FR-004 auf Touch). */
  async tap(x, y) {
    const touchPoints = [
      { x: Math.round(x), y: Math.round(y), id: 1, radiusX: 2, radiusY: 2, force: 1 },
    ];
    await this.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
    await this.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  async move(x, y) {
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x,
      y,
      button: "none",
      buttons: 0,
    });
  }

  async click(x, y) {
    await this.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      buttons: 1,
      clickCount: 1,
    });
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x,
      y,
      button: "left",
      buttons: 0,
      clickCount: 1,
    });
  }

  /**
   * Taste an das fokussierte Element senden (Tastaturpfad, FR-006).
   * @param {string} key "Enter" | " " | "Escape" | "Tab"
   */
  async key(key) {
    const text = key === "Enter" ? "\r" : key === " " ? " " : undefined;
    const params = {
      key,
      code: key === " " ? "Space" : key,
      windowsVirtualKeyCode: { Enter: 13, " ": 32, Escape: 27, Tab: 9 }[key] || 0,
      nativeVirtualKeyCode: { Enter: 13, " ": 32, Escape: 27, Tab: 9 }[key] || 0,
    };
    await this.send("Input.dispatchKeyEvent", {
      type: text ? "keyDown" : "rawKeyDown",
      ...params,
      ...(text ? { text } : {}),
    });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...params });
  }

  consoleErrors() {
    const errors = [];
    for (const event of this.events) {
      if (event.method === "Runtime.exceptionThrown") {
        const details = event.params.exceptionDetails || {};
        errors.push(
          (details.exception && details.exception.description) || details.text || "exception",
        );
      }
      if (event.method === "Runtime.consoleAPICalled" && event.params.type === "error") {
        const text = (event.params.args || [])
          .map((arg) => arg.value || arg.description || "")
          .join(" ");
        errors.push(text);
      }
      if (event.method === "Log.entryAdded") {
        const entry = event.params.entry || {};
        if (entry.level === "error") errors.push(entry.text || entry.url || "log error");
      }
    }
    return errors;
  }

  async close() {
    try {
      await this.send("Page.close");
    } catch (error) {
      // Tab kann bereits zu sein.
    }
    this.socket.close();
  }
}

/**
 * Neuen Tab öffnen, Protokoll anschalten, Viewport setzen und navigieren.
 * `touch`/`media` schalten Touch-Emulation und CSS-Medienmerkmale vor dem Laden
 * (TC-9.3: `(hover: none)` muss beim Boot bereits gelten).
 */
export async function openPage(
  browser,
  url,
  { width = 1440, height = 900, touch = false, media = null } = {},
) {
  const target = await fetch(`http://127.0.0.1:${browser.port}/json/new?about:blank`, {
    method: "PUT",
  }).then((response) => response.json());
  const page = await CDP.connect(target.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.viewport(width, height);
  if (touch) {
    await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  }
  if (Array.isArray(media)) {
    await page.send("Emulation.setEmulatedMedia", { features: media });
  }
  const loaded = page.waitForEvent("Page.loadEventFired");
  await page.send("Page.navigate", { url });
  await loaded;
  return page;
}
