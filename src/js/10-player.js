{
  const CELL_SIZE = 10;
  const PLAYER_RADIUS = 0.35;
  const MAX_PITCH = THREE.MathUtils.degToRad(89);
  const keys = new Set();
  const position = new THREE.Vector3(18, 0, 150);
  const walkVelocity = new THREE.Vector3();
  const flyVelocity = new THREE.Vector3();
  const lastSafe = position.clone();
  const grid = {
    floors: new Map(),
    walls: new Map(),
    ramps: new Map(),
    largeFloors: [],
    largeWalls: [],
    largeRamps: []
  };
  const hud = document.getElementById('hud');
  const locationLabel = document.getElementById('location');
  const fpsLabel = document.getElementById('fps');
  const welcome = document.getElementById('welcome');
  const fade = document.getElementById('fade');
  let mode = 'walk';
  let auSol = true;
  let verticalVelocity = 0;
  let jumping = false;
  let yaw = 0;
  let pitch = 0;
  let bobPhase = 0;
  let bob = 0;
  let runTime = 0;
  let flySpeed = 25;
  let jumpRequested = false;
  let collisionReady = false;
  let uiHidden = false;
  let welcomeDismissed = false;
  let dragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  const movementCodes = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'ShiftLeft', 'ShiftRight', 'Space', 'KeyC', 'ControlLeft'
  ]);
  const SPOTS = [
    { x: 18, y: 0, z: 150, tx: 0, ty: 276.1, tz: 0 },
    { x: 0, y: 57.6, z: 27, tx: 0, ty: 59.3, tz: 127 },
    { x: 0, y: 115.7, z: 16.5, tx: 0, ty: 117.4, tz: 116.5 },
    { x: 0, y: 276.1, z: 6.2, tx: 0, ty: 277.8, tz: 106.2 }
  ];
  window.__spots = SPOTS;
  window.__freeCam = false;
  camera.rotation.order = 'YXZ';

  function normaliseRect(rect) {
    if (rect.x0 > rect.x1) {
      [rect.x0, rect.x1] = [rect.x1, rect.x0];
      if (String(rect.axis).toLowerCase() === 'x') [rect.yStart, rect.yEnd] = [rect.yEnd, rect.yStart];
    }
    if (rect.z0 > rect.z1) {
      [rect.z0, rect.z1] = [rect.z1, rect.z0];
      if (String(rect.axis).toLowerCase() === 'z') [rect.yStart, rect.yEnd] = [rect.yEnd, rect.yStart];
    }
    return rect;
  }

  function cellRange(rect) {
    const minX = Math.floor(rect.x0 / CELL_SIZE);
    const maxX = Math.floor(rect.x1 / CELL_SIZE);
    const minZ = Math.floor(rect.z0 / CELL_SIZE);
    const maxZ = Math.floor(rect.z1 / CELL_SIZE);
    return { minX, maxX, minZ, maxZ, count: (maxX - minX + 1) * (maxZ - minZ + 1) };
  }

  function cellKey(x, z) {
    return `${x},${z}`;
  }

  function indexRect(map, large, rect) {
    const range = cellRange(rect);
    if (range.count > 60) {
      large.push(rect);
      return;
    }
    for (let x = range.minX; x <= range.maxX; x++) {
      for (let z = range.minZ; z <= range.maxZ; z++) {
        const key = cellKey(x, z);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(rect);
      }
    }
  }

  function buildCollisionGrid() {
    if (collisionReady) return;
    for (const rect of [...floors, ...walls, ...ramps]) normaliseRect(rect);
    for (const rect of floors) indexRect(grid.floors, grid.largeFloors, rect);
    for (const rect of walls) indexRect(grid.walls, grid.largeWalls, rect);
    for (const rect of ramps) indexRect(grid.ramps, grid.largeRamps, rect);
    collisionReady = true;
  }
  window.buildCollisionGrid = buildCollisionGrid;

  function nearby(map, large, x, z) {
    const centerX = Math.floor(x / CELL_SIZE);
    const centerZ = Math.floor(z / CELL_SIZE);
    const result = [...large];
    const seen = new Set(large);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const records = map.get(cellKey(centerX + dx, centerZ + dz));
        if (!records) continue;
        for (const rect of records) {
          if (seen.has(rect)) continue;
          seen.add(rect);
          result.push(rect);
        }
      }
    }
    return result;
  }

  function floorHeight(rect, x, z) {
    const minX = Math.min(rect.x0, rect.x1);
    const maxX = Math.max(rect.x0, rect.x1);
    const minZ = Math.min(rect.z0, rect.z1);
    const maxZ = Math.max(rect.z0, rect.z1);
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ ? rect.y : null;
  }

  function rampHeight(rect, x, z) {
    normaliseRect(rect);
    if (x < rect.x0 || x > rect.x1 || z < rect.z0 || z > rect.z1) return null;
    const axis = String(rect.axis).toLowerCase();
    const start = axis === 'x' ? rect.x0 : rect.z0;
    const end = axis === 'x' ? rect.x1 : rect.z1;
    const value = axis === 'x' ? x : z;
    const t = end === start ? 0 : THREE.MathUtils.clamp((value - start) / (end - start), 0, 1);
    return rect.yStart + (rect.yEnd - rect.yStart) * t;
  }

  function groundHeightAt(x, z, feetY) {
    const floorRecords = collisionReady ? nearby(grid.floors, grid.largeFloors, x, z) : floors;
    const rampRecords = collisionReady ? nearby(grid.ramps, grid.largeRamps, x, z) : ramps;
    let best = null;
    for (const rect of floorRecords) {
      const height = floorHeight(rect, x, z);
      if (height !== null && height <= feetY + 0.55 && (best === null || height > best)) best = height;
    }
    for (const rect of rampRecords) {
      const height = rampHeight(rect, x, z);
      if (height !== null && height <= feetY + 0.55 && (best === null || height > best)) best = height;
    }
    return best;
  }

  function resolveWalls() {
    if (!collisionReady) return;
    const records = nearby(grid.walls, grid.largeWalls, position.x, position.z);
    for (const wall of records) {
      if (position.y + 1.8 < wall.y0 || position.y + 0.5 > wall.y1) continue;
      const closestX = THREE.MathUtils.clamp(position.x, wall.x0, wall.x1);
      const closestZ = THREE.MathUtils.clamp(position.z, wall.z0, wall.z1);
      let dx = position.x - closestX;
      let dz = position.z - closestZ;
      const distance = Math.hypot(dx, dz);
      if (distance >= PLAYER_RADIUS) continue;
      if (distance > 1e-6) {
        const push = (PLAYER_RADIUS - distance) / distance;
        position.x += dx * push;
        position.z += dz * push;
      } else {
        const left = position.x - wall.x0;
        const right = wall.x1 - position.x;
        const bottom = position.z - wall.z0;
        const top = wall.z1 - position.z;
        const nearest = Math.min(left, right, bottom, top);
        if (nearest === left) position.x = wall.x0 - PLAYER_RADIUS;
        else if (nearest === right) position.x = wall.x1 + PLAYER_RADIUS;
        else if (nearest === bottom) position.z = wall.z0 - PLAYER_RADIUS;
        else position.z = wall.z1 + PLAYER_RADIUS;
      }
    }
  }

  function moveHorizontal(dx, dz) {
    const distance = Math.hypot(dx, dz);
    if (distance === 0) return;
    const steps = Math.max(1, Math.ceil(distance / 0.2));
    for (let i = 0; i < steps; i++) {
      position.x += dx / steps;
      position.z += dz / steps;
      resolveWalls();
    }
  }

  function syncAnglesFromCamera() {
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    yaw = Math.atan2(-direction.x, -direction.z);
    pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
  }

  function setViewFromSpot(spot) {
    const eye = new THREE.Vector3(spot.x, spot.y + 1.7, spot.z);
    const direction = new THREE.Vector3(spot.tx, spot.ty, spot.tz).sub(eye).normalize();
    yaw = Math.atan2(-direction.x, -direction.z);
    pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
  }

  function updateCamera() {
    camera.position.set(position.x, position.y + 1.7 + bob, position.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    const near = mode === 'fly' && position.y >= 30 ? 1.0 : 0.25;
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
  }

  function fadeTeleport() {
    if (!fade) return;
    for (const animation of fade.getAnimations()) animation.cancel();
    if (typeof fade.animate === 'function') {
      fade.animate([
        { opacity: 0 },
        { opacity: 1, offset: 0.5 },
        { opacity: 0 }
      ], { duration: 250 });
    } else {
      fade.style.opacity = '1';
      setTimeout(() => { fade.style.opacity = '0'; }, 250);
    }
  }

  function updateInterface() {
    if (hud) hud.style.display = uiHidden ? 'none' : '';
    if (welcome) welcome.style.display = uiHidden || welcomeDismissed || window.__freeCam ? 'none' : 'flex';
    if (locationLabel) {
      let label;
      if (mode === 'fly') label = `Vol libre · ${Math.round(position.y)} m`;
      else if (position.y >= 270) label = 'Sommet · 276 m';
      else if (position.y >= 110) label = 'Deuxième étage · 116 m';
      else if (position.y >= 50) label = 'Premier étage · 57 m';
      else label = `Parvis · ${Math.max(0, Math.round(position.y))} m`;
      locationLabel.textContent = label;
    }
    if (fpsLabel) fpsLabel.textContent = `${Math.round(slidingFps || 0)} images/s`;
  }

  function toggleMode() {
    if (window.__freeCam) syncAnglesFromCamera();
    window.__freeCam = false;
    if (mode === 'walk') {
      mode = 'fly';
      auSol = false;
      jumping = false;
      verticalVelocity = 0;
      flyVelocity.set(0, 0, 0);
    } else {
      mode = 'walk';
      auSol = false;
      jumping = false;
      verticalVelocity = 0;
      walkVelocity.set(0, 0, 0);
    }
    updateCamera();
    updateInterface();
  }

  function teleport(index) {
    const spot = SPOTS[index];
    if (!spot) return;
    window.__freeCam = false;
    mode = 'walk';
    auSol = true;
    jumping = false;
    verticalVelocity = 0;
    walkVelocity.set(0, 0, 0);
    flyVelocity.set(0, 0, 0);
    keys.clear();
    jumpRequested = false;
    bob = 0;
    position.set(spot.x, spot.y, spot.z);
    lastSafe.copy(position);
    setViewFromSpot(spot);
    updateCamera();
    fadeTeleport();
    updateInterface();
  }
  window.__goto = teleport;

  function clearKeys() {
    keys.clear();
    jumpRequested = false;
    runTime = 0;
    dragging = false;
  }

  window.addEventListener('keydown', event => {
    const code = event.code;
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (code === 'KeyH') {
      if (!event.repeat) {
        uiHidden = !uiHidden;
        updateInterface();
      }
      return;
    }
    if (code === 'KeyF') {
      if (!event.repeat) toggleMode();
      return;
    }
    const spotMatch = /^(Digit|Numpad)([0-3])$/.exec(code);
    if (spotMatch) {
      if (!event.repeat) teleport(Number(spotMatch[2]));
      return;
    }
    if (!movementCodes.has(code)) return;
    if (window.__freeCam) syncAnglesFromCamera();
    window.__freeCam = false;
    keys.add(code);
    if (code === 'Space' && mode === 'walk' && auSol && !event.repeat) jumpRequested = true;
  });
  window.addEventListener('keyup', event => {
    keys.delete(event.code);
    if (event.code === 'Space') jumpRequested = false;
  });
  window.addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearKeys();
  });

  function rotate(dx, dy) {
    if (window.__freeCam || Math.abs(dx) > 300 || Math.abs(dy) > 300) return;
    yaw -= dx * 0.0022;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0022, -MAX_PITCH, MAX_PITCH);
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('mousedown', event => {
    if (event.button !== 0) return;
    dragging = true;
    lastMouseX = event.clientX;
    lastMouseY = event.clientY;
  });
  canvas.addEventListener('mouseup', () => { dragging = false; });
  canvas.addEventListener('mousemove', event => {
    if (document.pointerLockElement === canvas) {
      rotate(event.movementX, event.movementY);
    } else if (dragging && (event.buttons & 1)) {
      const dx = event.clientX - lastMouseX;
      const dy = event.clientY - lastMouseY;
      lastMouseX = event.clientX;
      lastMouseY = event.clientY;
      rotate(dx, dy);
    }
  });
  canvas.addEventListener('click', () => {
    if (document.pointerLockElement === canvas) return;
    try {
      const request = canvas.requestPointerLock();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    } catch {}
  });
  canvas.addEventListener('wheel', event => {
    if (mode !== 'fly' || window.__freeCam) return;
    event.preventDefault();
    flySpeed = THREE.MathUtils.clamp(flySpeed - Math.sign(event.deltaY) * 5, 3, 200);
  }, { passive: false });
  if (welcome) welcome.addEventListener('click', () => {
    welcomeDismissed = true;
    updateInterface();
  });

  function stepFly(dt) {
    const forward = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch)
    );
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const desired = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) desired.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) desired.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) desired.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) desired.sub(right);
    if (keys.has('Space')) desired.y += 1;
    if (keys.has('KeyC') || keys.has('ControlLeft')) desired.y -= 1;
    const speed = flySpeed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5 : 1);
    if (desired.lengthSq() > 0) desired.normalize().multiplyScalar(speed);
    else desired.set(0, 0, 0);
    flyVelocity.lerp(desired, 1 - Math.exp(-dt * 3));
    position.addScaledVector(flyVelocity, dt);
    if (position.y < 0.5) {
      position.y = 0.5;
      flyVelocity.y = Math.max(0, flyVelocity.y);
    }
    auSol = false;
    jumping = false;
    verticalVelocity = flyVelocity.y;
  }

  function stepWalk(dt) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const desired = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) desired.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) desired.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) desired.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) desired.sub(right);
    const moving = desired.lengthSq() > 0;
    if (moving) desired.normalize();
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (shift && moving) runTime += dt;
    else runTime = 0;
    const speed = shift ? 5 + 4 * Math.min(runTime / 3, 1) : 1.6;
    desired.multiplyScalar(moving ? speed : 0);
    const blend = 1 - Math.exp(-dt * 8);
    walkVelocity.x += (desired.x - walkVelocity.x) * blend;
    walkVelocity.z += (desired.z - walkVelocity.z) * blend;
    if (jumpRequested && auSol && !jumping) {
      verticalVelocity = 3.2;
      auSol = false;
      jumping = true;
    }
    jumpRequested = false;
    moveHorizontal(walkVelocity.x * dt, walkVelocity.z * dt);
    if (auSol && !jumping) {
      const ground = groundHeightAt(position.x, position.z, position.y);
      if (ground !== null && ground <= position.y + 0.55 && position.y - ground < 0.5) {
        position.y = ground;
        verticalVelocity = 0;
      } else {
        auSol = false;
      }
    }
    if (!auSol) {
      verticalVelocity -= 9.81 * dt;
      position.y += verticalVelocity * dt;
      const ground = groundHeightAt(position.x, position.z, position.y);
      if (ground !== null && verticalVelocity <= 0 && position.y <= ground + 0.05) {
        position.y = ground;
        verticalVelocity = 0;
        auSol = true;
        jumping = false;
      }
    } else {
      verticalVelocity = 0;
    }
    const horizontalSpeed = Math.hypot(walkVelocity.x, walkVelocity.z);
    if (auSol && horizontalSpeed > 0.1) {
      bobPhase += dt * 8 * horizontalSpeed;
      bob = Math.sin(bobPhase) * 0.02 * Math.min(1, horizontalSpeed / 1.6);
    } else {
      bob = 0;
      bobPhase = 0;
    }
    if (auSol) lastSafe.copy(position);
    if (position.y < -30) {
      position.copy(lastSafe);
      verticalVelocity = 0;
      auSol = true;
      jumping = false;
      bob = 0;
    }
  }

  function stepPlayer(dt) {
    if (mode === 'fly') stepFly(dt);
    else stepWalk(dt);
  }

  function simulate(touches = [], seconds = 1, lacet) {
    window.__freeCam = false;
    keys.clear();
    for (const code of touches) {
      if (code === 'KeyF') toggleMode();
      else keys.add(code);
    }
    if (Number.isFinite(lacet)) yaw = lacet;
    if (touches.includes('Space') && mode === 'walk' && auSol) jumpRequested = true;
    const steps = Math.max(0, Math.round(seconds * 60));
    for (let i = 0; i < steps; i++) stepPlayer(1 / 60);
    keys.clear();
    jumpRequested = false;
    updateCamera();
    return { x: position.x, y: position.y, z: position.z, mode, auSol };
  }

  window.__player = {
    position,
    get mode() { return mode; },
    get auSol() { return auSol; },
    simulate
  };

  updates.push((t, dt) => {
    if (!window.__freeCam) {
      stepPlayer(dt);
      updateCamera();
    }
    updateInterface();
  });

  setViewFromSpot(SPOTS[0]);
  updateCamera();
  updateInterface();
}
