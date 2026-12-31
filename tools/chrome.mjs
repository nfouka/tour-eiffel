import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export function exceptionText(details) {
  if (!details) return 'Exception inconnue';
  return details.exception?.description || details.text || JSON.stringify(details);
}

export class ChromeSession {
  constructor(chrome, socket, profile, errors, width, height) {
    this.chrome = chrome;
    this.socket = socket;
    this.profile = profile;
    this.errors = errors;
    this.width = width;
    this.height = height;
    this.nextId = 0;
    this.pending = new Map();
    this.closed = false;
    this.socket.addEventListener('message', event => this.onMessage(event));
    this.socket.addEventListener('close', () => {
      for (const request of this.pending.values()) request.reject(new Error('WebSocket fermé'));
      this.pending.clear();
    });
  }

  onMessage(event) {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (message.id && this.pending.has(message.id)) {
      const request = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message || JSON.stringify(message.error)));
      else request.resolve(message.result || {});
      return;
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const text = message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ');
      this.errors.push(`console.error : ${text}`);
    }
    if (message.method === 'Runtime.exceptionThrown') {
      this.errors.push(`exception : ${exceptionText(message.params.exceptionDetails)}`);
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      this.errors.push(`log : ${message.params.entry.text}`);
    }
  }

  send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
        reject(new Error(`WebSocket non connecté pour ${method}`));
        return;
      }
      const id = ++this.nextId;
      this.pending.set(id, { resolve, reject });
      const message = { id, method, params };
      if (sessionId) message.sessionId = sessionId;
      this.socket.send(JSON.stringify(message));
    });
  }

  async createPage(url, width = this.width, height = this.height) {
    const target = await this.send('Target.createTarget', { url });
    const attached = await this.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
    const sessionId = attached.sessionId;
    await this.send('Runtime.enable', {}, sessionId);
    await this.send('Log.enable', {}, sessionId);
    await this.send('Page.enable', {}, sessionId);
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
    return sessionId;
  }

  async evaluate(expression, sessionId) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (result.exceptionDetails) throw new Error(exceptionText(result.exceptionDetails));
    return result.result?.value;
  }

  async screenshot(sessionId) {
    const result = await this.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, sessionId);
    return Buffer.from(result.data, 'base64');
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try { await Promise.race([this.send('Browser.close'), delay(2000)]); } catch {}
    }
    if (this.chrome && this.chrome.exitCode === null) {
      const exited = new Promise(resolve => this.chrome.once('exit', resolve));
      await Promise.race([exited, delay(2000)]);
      if (this.chrome.exitCode === null && this.chrome.pid) {
        try { process.kill(this.chrome.pid); } catch {}
      }
    }
    if (this.socket) this.socket.close();
    try { fs.rmSync(this.profile, { recursive: true, force: true }); } catch {}
  }
}

export async function launchChrome({ width = 1440, height = 900 } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'toureiffel-chrome-'));
  const errors = [];
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  let chrome;
  let socket;
  let session;
  let chromeLog = '';
  try {
    chrome = spawn(chromePath, [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      '--use-angle=d3d11',
      '--ignore-gpu-blocklist',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    chrome.stderr.on('data', chunk => { chromeLog += chunk.toString(); });
    const portFile = path.join(profile, 'DevToolsActivePort');
    let port = null;
    let browserPath = null;
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (fs.existsSync(portFile)) {
        const lines = fs.readFileSync(portFile, 'utf8').split(/\r?\n/);
        if (lines.length >= 2 && lines[0] && lines[1]) {
          port = lines[0];
          browserPath = lines[1];
          break;
        }
      }
      if (chrome.exitCode !== null) throw new Error(`Chrome s’est arrêté : ${chromeLog}`);
      await delay(100);
    }
    if (!port) throw new Error(`DevToolsActivePort introuvable : ${chromeLog}`);
    socket = new WebSocket(`ws://127.0.0.1:${port}${browserPath}`);
    session = new ChromeSession(chrome, socket, profile, errors, width, height);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error('Impossible de se connecter à Chrome DevTools')), { once: true });
    });
    return session;
  } catch (error) {
    if (session) await session.close();
    else {
      if (chrome && chrome.exitCode === null && chrome.pid) {
        try { process.kill(chrome.pid); } catch {}
      }
      if (socket) socket.close();
      try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    }
    throw error;
  }
}

export async function waitReady(session, sessionId, timeout = 60000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await session.evaluate('window.__ready === true', sessionId)) return true;
    await delay(100);
  }
  throw new Error('window.__ready non atteint après 60 s');
}
