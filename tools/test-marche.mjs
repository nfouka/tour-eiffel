import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, launchChrome, waitReady } from './chrome.mjs';

const started = Date.now();
let session;
try {
  session = await launchChrome();
  const page = await session.createPage(pathToFileURL(path.join(root, 'index.html')).href + '?test=1');
  await waitReady(session, page);
  await session.evaluate('window.__quality.auto=false; __app.renderer.setPixelRatio(1); window.dispatchEvent(new Event("resize"));', page);
  const results = await session.evaluate(`(() => {
    const player = window.__player;
    const reset = (x, y, z) => {
      window.__goto(0);
      player.position.set(x, y, z);
    };
    reset(0, 0, 150);
    const walkStart = player.position.z;
    const walked = player.simulate(['KeyW'], 5, 0);
    const walkDistance = walkStart - walked.z;
    player.simulate([], 0.5);
    const walk = {
      distance: walkDistance,
      feetY: player.position.y,
      eyeY: window.__app.camera.position.y
    };
    reset(8, 0, 5);
    player.simulate(['KeyW', 'ShiftLeft'], 3, -Math.PI / 2);
    const wall = { x: player.position.x, z: player.position.z };
    reset(-20, 0, 0);
    const rampUp = player.simulate(['KeyW'], 2, -Math.PI / 2);
    const rampDown = player.simulate(['KeyS'], 2, -Math.PI / 2);
    const ramp = {
      up: { x: rampUp.x, y: rampUp.y, z: rampUp.z },
      down: { x: rampDown.x, y: rampDown.y, z: rampDown.z }
    };
    const teleports = [];
    for (const index of [1, 2, 3]) {
      window.__goto(index);
      const state = player.simulate([], 2);
      teleports.push({ index, x: state.x, y: state.y, z: state.z, auSol: state.auSol, mode: state.mode });
    }
    window.__goto(1);
    const brasserie = player.simulate(['KeyW'], 5, 0);
    window.__goto(0);
    const before = player.mode;
    player.simulate(['KeyF'], 0);
    const after = player.mode;
    return { walk, wall, ramp, teleports, brasserie, flip: { before, after } };
  })()`, page);
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  assert(Math.abs(results.walk.distance - 8) < 1.5, `Marche : distance ${results.walk.distance}`);
  assert(Math.abs(results.walk.feetY) < 0.05, `Marche : pieds y=${results.walk.feetY}`);
  assert(Math.abs(results.walk.eyeY - 1.7) < 0.05, `Marche : yeux y=${results.walk.eyeY}`);
  assert(results.wall.x < 9.5, `Mur traversé : x=${results.wall.x}`);
  assert(results.ramp.up.y > 0.5, `Rampe non montée : y=${results.ramp.up.y}`);
  assert(results.ramp.down.y < 0.2, `Rampe non redescendue : y=${results.ramp.down.y}`);
  const heights = [57.6, 115.7, 276.1];
  for (const teleport of results.teleports) {
    assert(Math.abs(teleport.y - heights[teleport.index - 1]) < 0.05, `Téléportation ${teleport.index} : y=${teleport.y}`);
    assert(teleport.auSol && teleport.mode === 'walk', `Téléportation ${teleport.index} : état incorrect`);
  }
  assert(results.brasserie.z < 30 && results.brasserie.z > 14.5 && results.brasserie.auSol && results.brasserie.mode === 'walk', `Brasserie inaccessible : z=${results.brasserie.z}`);
  assert(results.flip.before === 'walk' && results.flip.after === 'fly', `Bascule F incorrecte`);
  console.log(JSON.stringify(results, null, 2));
  console.log(`Tests réussis en ${Date.now() - started} ms`);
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
