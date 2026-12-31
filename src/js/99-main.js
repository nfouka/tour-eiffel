{
  const groundMaterial = mat({ color: 0x777777, roughness: 1 });
  groundMaterial.userData.noCastShadow = true;
  groundMaterial.userData.renderOrder = 2;
  groundMaterial.polygonOffset = true; groundMaterial.polygonOffsetFactor = 2; groundMaterial.polygonOffsetUnits = 8;
  // Le sol s'arrête aux quais : la Seine coule entre z = -290 et z = -150, 7 m plus bas.
  box(groundMaterial, 0, -0.5, 4925, 20000, 1, 10150);
  box(groundMaterial, 0, -0.5, -5145, 20000, 1, 9710);
  addFloor(-10000, -10000, 10000, 10000, 0);
  const testMode = new URLSearchParams(location.search).get('test') === '1';
  if (testMode) {
    const platformMaterial = mat({ color: 0x8f8f8f, roughness: 1 });
    const wallMaterial = mat({ color: 0x777777, roughness: 1 });
    const rampMaterial = mat({ color: 0x999999, roughness: 1 });
    const platforms = [
      { y: 57.6, z: 20, width: 36, depth: 36 },
      { y: 115.7, z: 16, width: 28, depth: 28 },
      { y: 276.1, z: 6, width: 16, depth: 16 }
    ];
    for (const platform of platforms) {
      box(platformMaterial, 0, platform.y - 0.5, platform.z, platform.width, 1, platform.depth);
      addFloor(-platform.width / 2, platform.z - platform.depth / 2, platform.width / 2, platform.z + platform.depth / 2, platform.y);
    }
    box(wallMaterial, 10, 2, 0, 1, 4, 20);
    addWall(9.5, -10, 10.5, 10, 0, 4);
    beam(rampMaterial, -20, 0, 0, -10, 5, 0, 10, 0.4);
    addRamp(-20, -5, -10, 5, 0, 5, 'x');
  }
  flushInstances();
  window.buildCollisionGrid();

  window.__app = { THREE, scene, camera, renderer, floors, walls, ramps };
  window.__view = (px, py, pz, tx, ty, tz) => {
    camera.position.set(px, py, pz);
    camera.lookAt(tx, ty, tz);
    window.__freeCam = true;
  };

  renderer.info.autoReset = false;
  let previous = performance.now();
  let fpsStart = previous;
  let fpsFrames = 0;
  let fpsAverage = 0;
  let frameCount = 0;

  window.__stats = () => ({
    fps: fpsAverage,
    fpsMoyen: fpsAverage,
    fps2s: slidingFps,
    fpsGlissant: slidingFps,
    pixelRatio: renderer.getPixelRatio(),
    qualityAuto: window.__quality.auto,
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    instances: instanceRecords.length
  });

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.max((now - previous) / 1000, 0);
    const dt = Math.min(rawDt, 0.05);
    previous = now;
    renderer.info.reset();
    for (const update of updates) update(now / 1000, dt);
    if (window.__render) window.__render();
    else renderer.render(scene, camera);
    frameCount++;
    fpsFrames++;
    fpsAverage = fpsFrames / Math.max((now - fpsStart) / 1000, 0.001);
    if (frameCount === 3) {
      const loading = document.getElementById('loading');
      if (loading) loading.style.display = 'none';
      window.__ready = true;
    }
  }
  // Prépare tous les effets en parallèle avant la première image : le chargement est plus court.
  const warmup = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  renderer.setRenderTarget(warmup);
  const ready = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  ready.catch(() => {}).then(() => { warmup.dispose(); previous = fpsStart = performance.now(); requestAnimationFrame(animate); });
}
