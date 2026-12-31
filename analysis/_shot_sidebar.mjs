// Headless sidebar capture: boot the game, start a run, crop the canvas to the
// 128x480 logical sidebar (256x960 device pixels) and save PNGs for comparison
// against source/images/column.jpg and video frames.
//
// Usage: node analysis/_shot_sidebar.mjs [classic|strategy|both]

import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..", "web");
const OUT = path.resolve(HERE, "snapshots");
const CHROME = "D:\\ProgramData\\Scoop\\shims\\chrome.exe";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ogg": "audio/ogg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function serve(root) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let file = path.join(root, urlPath === "/" ? "index.html" : urlPath);
      if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
        res.end(buf);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function waitForDevtoolsPort(chrome, timeoutMs) {
  return new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("DevTools port never announced")), timeoutMs);
    const onData = (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        chrome.stderr.off("data", onData);
        resolve(Number(m[1]));
      }
    };
    chrome.stderr.on("data", onData);
    chrome.on("exit", () => { clearTimeout(timer); reject(new Error("chrome exited")); });
  });
}

async function newTab(devtoolsPort, url) {
  try {
    const res = await fetch(`http://127.0.0.1:${devtoolsPort}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
    if (!res.ok) throw new Error("PUT /json/new " + res.status);
    return res.json();
  } catch {
    const res = await fetch(`http://127.0.0.1:${devtoolsPort}/json/new?${encodeURIComponent(url)}`);
    if (!res.ok) throw new Error("GET /json/new " + res.status);
    return res.json();
  }
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners) fn(msg);
    }
  });
  const ready = new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", () => reject(new Error("websocket error")));
  });
  return {
    ready,
    send(method, params) {
      const mid = ++id;
      ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
      return new Promise((resolve, reject) => pending.set(mid, { resolve, reject }));
    },
    on(fn) { listeners.push(fn); },
    close() { try { ws.close(); } catch { } },
  };
}

async function evaluate(client, expression) {
  const r = await client.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error("page exception: " + JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails));
  return r.result.value;
}

async function waitFor(client, expression, timeoutMs, label) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await evaluate(client, expression)) return true;
    await sleep(250);
  }
  throw new Error("timeout waiting for " + label);
}

// Crop the game canvas to the sidebar column and return a PNG data URL.
const CROP_SIDEBAR = `(() => {
  const src = document.getElementById("game");
  const c = document.createElement("canvas");
  c.width = 256; c.height = 960;
  c.getContext("2d").drawImage(src, 0, 0, 256, 960, 0, 0, 256, 960);
  return c.toDataURL("image/png");
})()`;

// Dispatch a pointer event at logical (640x480) coordinates on the game canvas.
const DISPATCH = `((type, lx, ly) => {
  const cv = document.getElementById("game");
  const r = cv.getBoundingClientRect();
  const cx = r.left + (lx / 640) * r.width;
  const cy = r.top + (ly / 480) * r.height;
  cv.dispatchEvent(new PointerEvent(type, {
    clientX: cx, clientY: cy, bubbles: true, pointerId: 1, isPrimary: true,
    button: 0, buttons: type === "pointerdown" ? 1 : 0,
  }));
  return true;
})`;

// Hover/press overlays on the baked sidebar banners (optionroll/quitpress...).
async function captureHoverStates(client, mode) {
  await evaluate(client, `${DISPATCH}("pointermove", 64, 225)`);
  await sleep(400);
  let dataUrl = await evaluate(client, CROP_SIDEBAR);
  fs.writeFileSync(path.join(OUT, `sidebar_port_${mode}_hover.png`),
    Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(`saved sidebar_port_${mode}_hover.png`);
  // Hold pointerdown on Quit to show the pressed banner, then cancel.
  await evaluate(client, `${DISPATCH}("pointermove", 64, 455)`);
  await sleep(200);
  await evaluate(client, `${DISPATCH}("pointerdown", 64, 455)`);
  await sleep(300);
  dataUrl = await evaluate(client, CROP_SIDEBAR);
  fs.writeFileSync(path.join(OUT, `sidebar_port_${mode}_quitpress.png`),
    Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(`saved sidebar_port_${mode}_quitpress.png`);
  await evaluate(client, `${DISPATCH}("pointercancel", 64, 455)`);
  await evaluate(client, `${DISPATCH}("pointermove", -50, -50)`);
}

async function captureMode(client, mode, diff, file) {
  await evaluate(client, `__RM_APP__.startGame(${JSON.stringify(mode)}, ${JSON.stringify(diff)})`);
  await waitFor(client, `__RM_APP__ && __RM_APP__.state === "playing"`, 30000, mode + " playing");
  // Let the mode-intro overlay expire and the Get Ready banner settle.
  await waitFor(client, `!__RM_APP__.modeIntro`, 15000, mode + " modeIntro cleared");
  // Fixture: a mid-run score/counter state for visual comparison.
  await evaluate(client, `(() => {
    const g = __RM_APP__.game;
    g.score = 810;
    if (${JSON.stringify(mode)} !== "strategy") g.launchedThisLevel = 3;
    else g.matchCount = 7;
    return true;
  })()`);
  await sleep(600);
  const dataUrl = await evaluate(client, CROP_SIDEBAR);
  const b64 = dataUrl.split(",")[1];
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  console.log("saved " + file);
  await captureHoverStates(client, mode);
}

async function main() {
  const which = process.argv[2] || "both";
  if (!fs.existsSync(CHROME)) {
    console.error("[ERROR] chrome not found at " + CHROME);
    return 2;
  }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(WEB);
  const port = server.address().port;
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "rm-shot-"));
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--no-first-run",
    "--no-default-browser-check", "--mute-audio",
    "--remote-debugging-port=0", "--remote-allow-origins=*",
    "--user-data-dir=" + userDir, "--window-size=1280,900",
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });

  let code = 2;
  try {
    const devtoolsPort = await waitForDevtoolsPort(chrome, 20000);
    const tab = await newTab(devtoolsPort, `http://127.0.0.1:${port}/index.html?atb_verify_stage=gameplay`);
    const client = cdp(tab.webSocketDebuggerUrl);
    await client.ready;
    const pageErrors = [];
    client.on((msg) => {
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
        pageErrors.push(msg.params.entry.text);
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const d = msg.params.exceptionDetails;
        pageErrors.push((d.exception && d.exception.description) || d.text);
      }
    });
    await client.send("Runtime.enable");
    await client.send("Log.enable");
    try {
      await waitFor(client, `window.RM && window.__RM_APP__ && __RM_APP__.ready && __RM_APP__.state === "playing"`, 60000, "boot to playing (verify stage)");
    } catch (e) {
      const diag = await evaluate(client, `JSON.stringify({
        rm: typeof window.RM,
        app: typeof window.__RM_APP__,
        ready: window.__RM_APP__ ? String(window.__RM_APP__.ready) : null,
        state: window.__RM_APP__ ? window.__RM_APP__.state : null,
        loadLoaded: window.__RM_APP__ ? window.__RM_APP__.loadLoaded : null,
        failed: window.__RM_APP__ && window.__RM_APP__.assets ? window.__RM_APP__.assets.failed.slice(0, 8) : null,
        title: document.title,
      })`).catch(x => "diag failed: " + x.message);
      console.error("DIAG:", diag);
      console.error("PAGE ERRORS (" + pageErrors.length + "):");
      for (const p of pageErrors.slice(0, 15)) console.error("  " + p);
      throw e;
    }
    if (which === "classic" || which === "both") {
      await captureMode(client, "classic", "medium", path.join(OUT, "sidebar_port_classic.png"));
    }
    if (which === "strategy" || which === "both") {
      await captureMode(client, "strategy", "medium", path.join(OUT, "sidebar_port_strategy.png"));
    }
    code = 0;
  } catch (e) {
    console.error("[ERROR] " + (e && e.stack || e));
  } finally {
    try { chrome.kill(); } catch { }
    server.close();
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch { }
  }
  return code;
}

process.exit(await main());
