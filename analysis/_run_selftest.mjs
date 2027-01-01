// Real-time headless selftest runner for web/selftest.html via CDP.
//
// The Python --virtual-time-budget approach starves requestAnimationFrame
// (probe: 1 rAF tick per ~70s of virtual time), which breaks the loop-driven
// "final rank voice" assertion. This runner drives Chrome in REAL time over
// the DevTools protocol, reproducing the canonical browser workflow from
// AGENTS.md (http server + open selftest.html) without a manual browser.
//
// Usage: node analysis/_run_selftest.mjs
// Exit codes: 0 = SELFTEST PASS, 1 = any FAIL, 2 = runner error.

import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..", "web");
const PAGE = process.argv[2] || "selftest.html";
const CHROME = "D:\\ProgramData\\Scoop\\shims\\chrome.exe";
const TIMEOUT_MS = 300000;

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

// Modern Chrome no longer writes DevToolsActivePort for port 0; it prints
// "DevTools listening on ws://127.0.0.1:PORT/devtools/browser/UUID" to stderr.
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
    chrome.on("exit", () => { clearTimeout(timer); reject(new Error("chrome exited before announcing DevTools port")); });
  });
}

async function newTab(devtoolsPort, url) {
  const tryPut = async () => {
    const res = await fetch(`http://127.0.0.1:${devtoolsPort}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
    if (!res.ok) throw new Error("PUT /json/new " + res.status);
    return res.json();
  };
  try {
    return await tryPut();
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

async function main() {
  if (!fs.existsSync(CHROME)) {
    console.error("[ERROR] chrome not found at " + CHROME);
    return 2;
  }
  const server = await serve(WEB);
  const port = server.address().port;
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "rm-selftest-"));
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
    const tab = await newTab(devtoolsPort, `http://127.0.0.1:${port}/${PAGE}`);
    const client = cdp(tab.webSocketDebuggerUrl);
    await client.ready;
    const consoleErrors = [];
    client.on((msg) => {
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
        consoleErrors.push(msg.params.entry.text);
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const d = msg.params.exceptionDetails;
        consoleErrors.push((d.exception && d.exception.description) || d.text);
      }
    });
    await client.send("Runtime.enable");
    await client.send("Log.enable");

    const end = Date.now() + TIMEOUT_MS;
    let title = "";
    let out = "";
    while (Date.now() < end) {
      const t = await client.send("Runtime.evaluate", { expression: "document.title" });
      title = (t.result && t.result.value) || "";
      if (/SELFTEST (PASS|FAIL|ERROR)/.test(title)) {
        const o = await client.send("Runtime.evaluate", {
          expression: "document.getElementById('out').textContent",
        });
        out = (o.result && o.result.value) || "";
        break;
      }
      await sleep(500);
    }
    client.close();

    if (!out) {
      console.error("[ERROR] selftest did not finish within " + TIMEOUT_MS + " ms (title=" + title + ")");
      return 2;
    }
    console.log(out);
    const fails = out.split("\n").filter((l) => l.startsWith("FAIL"));
    if (consoleErrors.length) {
      console.log("\n--- console/runtime errors ---");
      for (const e of consoleErrors.slice(0, 20)) console.log(e);
    }
    if (/SELFTEST PASS/.test(title) && !fails.length) {
      console.log("\n[SELFTEST PASSED]");
      code = 0;
    } else if (/SELFTEST (FAIL|ERROR)/.test(title)) {
      console.log("\n[SELFTEST " + (title.includes("ERROR") ? "ERROR" : "FAILED") + "] " + fails.length + " assertion(s)");
      code = 1;
    } else {
      console.error("[ERROR] unknown title: " + title);
      code = 2;
    }
  } catch (e) {
    console.error("[ERROR] " + (e && e.stack || e));
    code = 2;
  } finally {
    try { chrome.kill(); } catch { }
    server.close();
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch { }
  }
  return code;
}

process.exit(await main());
