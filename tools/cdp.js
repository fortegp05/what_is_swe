'use strict';
// Chrome を DevTools Protocol で操作する、依存なしの小さな道具(テスト用)。Node 22 以上(WebSocket が標準)。
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function findChrome() {
  const c = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const hit = c.find((p) => fs.existsSync(p));
  if (!hit) throw new Error('Chrome が見つかりません。環境変数 CHROME に実行ファイルのパスを入れてください。');
  return hit;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch (_) { /* 起動待ち */ }
    await sleep(250);
  }
  throw new Error('Chrome に接続できません: ' + url);
}

async function launch() {
  const port = 9300 + Math.floor(Math.random() * 400);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swe-cdp-'));
  const proc = spawn(findChrome(), [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, 'about:blank',
  ], { stdio: 'ignore' });
  const list = await waitJson(`http://127.0.0.1:${port}/json/list`);
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else if (msg.method) {
      waiters.filter((w) => w.method === msg.method).forEach((w) => w.res(msg.params));
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  const once = (method) => new Promise((res) => waiters.push({ method, res }));

  await send('Page.enable');
  await send('Runtime.enable');

  const api = {
    // mobile: true にすると、実機に近い設定(タッチ、メタビューポート)になる
    async open(url, { width, height = 900, mobile = false } = {}) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url });
      await loaded;
      await sleep(400);
    },
    async hash(h) { await api.eval(`location.hash = ${JSON.stringify(h)}`); await sleep(400); },
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error('評価エラー: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async screenshot(file) {
      const m = await send('Page.getLayoutMetrics');
      const w = Math.ceil(m.cssContentSize.width);
      const h = Math.ceil(m.cssContentSize.height);
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    // 実際のキー入力(Tab、Enter、Escape など)を送る
    async press(key) {
      const code = { Tab: 9, Enter: 13, Escape: 27 }[key];
      const base = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: key === 'Enter' ? String.fromCharCode(13) : undefined });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      await sleep(80);
    },
    sleep,
    async close() {
      try { ws.close(); } catch (_) { /* 終了時 */ }
      proc.kill();
      await sleep(300);
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* 使用中なら残す */ }
    },
  };
  return api;
}

module.exports = { launch, sleep };
