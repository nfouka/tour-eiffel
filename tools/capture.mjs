import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, delay, launchChrome, waitReady } from './chrome.mjs';

const args = process.argv.slice(2);
const viewsIndex = args.indexOf('--vues');
const multi = viewsIndex >= 0;
const sansHud = !args.includes('--avec-hud');
const captureDir = path.join(root, 'captures');
fs.mkdirSync(captureDir, { recursive: true });

function usage() {
  console.error('Usage : node tools/capture.mjs <nom> ["expression JS"] [--sans-hud]');
  console.error('        node tools/capture.mjs --vues "nom1=expr1" "nom2=expr2" [--sans-hud]');
  process.exit(1);
}

let name;
let expression;
const views = [];
if (multi) {
  for (const spec of args.slice(viewsIndex + 1)) {
    if (spec.startsWith('--')) continue;
    const separator = spec.indexOf('=');
    if (separator < 1) usage();
    views.push({ name: spec.slice(0, separator), expression: spec.slice(separator + 1) });
  }
  if (!views.length) usage();
} else {
  const positional = args.filter(arg => !arg.startsWith('--'));
  name = positional[0];
  expression = positional[1] || '';
  if (!name) usage();
}

async function evaluateRecorded(session, page, expression) {
  try {
    return await session.evaluate(expression, page);
  } catch (error) {
    session.errors.push(error.message || String(error));
    return null;
  }
}

async function makePlanche(session, captures) {
  const rows = Math.ceil(captures.length / 2);
  const page = await session.createPage('about:blank', 1440, rows * 450);
  const images = captures.map(capture => capture.png.toString('base64'));
  const expression = `(async () => {
    const images = ${JSON.stringify(images)};
    const canvas = document.createElement('canvas');
    canvas.width = 1440;
    canvas.height = ${rows * 450};
    document.body.style.margin = '0';
    document.body.appendChild(canvas);
    const context = canvas.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < images.length; i++) {
      const image = new Image();
      image.src = 'data:image/png;base64,' + images[i];
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });
      context.drawImage(image, (i % 2) * 720, Math.floor(i / 2) * 450, 720, 450);
    }
    return true;
  })()`;
  await session.evaluate(expression, page);
  const png = await session.screenshot(page);
  const planchePath = path.join(captureDir, 'planche.png');
  fs.writeFileSync(planchePath, png);
  console.log(`Planche : ${planchePath}`);
}

let session;
try {
  session = await launchChrome();
  const page = await session.createPage(pathToFileURL(path.join(root, 'index.html')).href);
  await waitReady(session, page);
  const hideHud = sansHud ? `
    if (!document.getElementById('capture-hide-hud')) {
      const style = document.createElement('style');
      style.id = 'capture-hide-hud';
      style.textContent = '#hud, #welcome { display: none !important; }';
      document.head.appendChild(style);
    }
  ` : '';
  await session.evaluate(`window.__quality.auto=false; __app.renderer.setPixelRatio(1); window.dispatchEvent(new Event('resize')); ${hideHud}`, page);
  if (multi) {
    const captures = [];
    for (const view of views) {
      if (view.expression) await evaluateRecorded(session, page, view.expression);
      await delay(1200);
      const stats = await evaluateRecorded(session, page, 'window.__stats ? window.__stats() : null');
      const png = await session.screenshot(page);
      const capturePath = path.join(captureDir, `${view.name}.png`);
      fs.writeFileSync(capturePath, png);
      captures.push({ name: view.name, png });
      console.log(`Capture : ${capturePath}`);
      console.log(JSON.stringify(stats, null, 2));
    }
    await makePlanche(session, captures);
  } else {
    if (expression) await evaluateRecorded(session, page, expression);
    await delay(2500);
    const stats = await evaluateRecorded(session, page, 'window.__stats ? window.__stats() : null');
    const png = await session.screenshot(page);
    const capturePath = path.join(captureDir, `${name}.png`);
    fs.writeFileSync(capturePath, png);
    console.log(`Capture : ${capturePath}`);
    console.log(JSON.stringify(stats, null, 2));
  }
} catch (error) {
  console.error(error.stack || error.message || String(error));
  process.exitCode = 1;
} finally {
  if (session) await session.close();
}
if (session && session.errors.length) {
  for (const error of session.errors) console.error(error);
  process.exitCode = 1;
}
