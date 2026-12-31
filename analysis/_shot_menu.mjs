// Headless main-menu capture: boot the game, enter the menu, crop the full
// canvas (normalized to 1280x960 device pixels = 640x480 logical @2x) and save
// PNGs for comparison against video1.mkv f_009-f_011.
//
// Usage: node analysis/_shot_menu.mjs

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

// Crop the whole game canvas, normalized to 1280x960 (logical 640x480 @2x).
const CROP_MENU = `(() => {
  const src = document.getElementById("game");
  const c = document.createElement("canvas");
  c.width = 1280; c.height = 960;
  c.getContext("2d").drawImage(src, 0, 0, src.width, src.height, 0, 0, 1280, 960);
  return c.toDataURL("image/png");
})()`;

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

async function save(client, file) {
  const dataUrl = await evaluate(client, CROP_MENU);
  fs.writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("saved " + path.basename(file));
}

async function main() {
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
    const tab = await newTab(devtoolsPort, `http://127.0.0.1:${port}/index.html`);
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
    await waitFor(client, `window.RM && window.__RM_APP__ && __RM_APP__.ready`, 60000, "boot ready");
    await evaluate(client, `__RM_APP__.invoke("startFromLoading")`);
    await waitFor(client, `__RM_APP__.state === "menu"`, 15000, "menu state");
    await sleep(1600); // dragon swoop + petal settle
    await save(client, path.join(OUT, "menu_port.png"));
    // Hover the Classic slab to check the hover tint.
    await evaluate(client, `${DISPATCH}("pointermove", 70, 184)`);
    await sleep(300);
    await save(client, path.join(OUT, "menu_port_hover.png"));
    await evaluate(client, `${DISPATCH}("pointermove", -50, -50)`);
    // Farewell fallback screen. Set the state directly instead of calling
    // quitApp(): quitApp() invokes window.close(), which can tear down the
    // CDP target and hang this script; the capture only needs the screen.
    await evaluate(client, `__RM_APP__.state = "farewell"`);
    await sleep(250);
    await save(client, path.join(OUT, "menu_port_farewell.png"));
    if (pageErrors.length) {
      console.error("PAGE ERRORS (" + pageErrors.length + "):");
      for (const p of pageErrors.slice(0, 10)) console.error("  " + p);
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