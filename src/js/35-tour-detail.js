// Tour : socles de pierre, deuxième étage, sommet vitré, ascenseurs en mouvement, escaliers ; puis le parvis.
{
  const { M4, B, fuse, paint, glow } = decor, random = rng(3501);
  const stone = mat({ color: 0xc9bb9e, roughness: 0.92 }), rail = mat({ color: 0x5d4f42, roughness: 0.7 }), deck = mat({ color: 0x77706a, roughness: 0.9 });
  const iron = (x, y, z, sx, sy, sz, lod = 0) => box(matIron, x, y, z, sx, sy, sz, { color: ironColor(y, random), lod });
  const sides = f => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); f((x, n) => [x * c + n * s, -x * s + n * c], a); } };

  // Socles en maçonnerie sous chacun des seize montants.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const a of [0, 1]) for (const b of [0, 1]) {
    const x = sx * (a ? 61.4 : 36.2), z = sz * (b ? 61.4 : 36.2);
    box(stone, x, 0.35, z, 8.6, 0.7, 8.6); inst('comble', stone, M4(x, 1.6, z, 7.4, 1.8, 7.4)); iron(x, 2.75, z, 3.4, 0.5, 3.4);
    addWall(x - 4.3, z - 4.3, x + 4.3, z + 4.3, 0, 3.2);
  }

  const glazing = mat({ map: canvasTex(256, 64, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffd08a'); g.addColorStop(1, '#8a5528'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3d2f26'; for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 4, h); ctx.fillRect(0, 0, w, 5); ctx.fillRect(0, 40, w, 3); ctx.fillRect(0, 60, w, 4);
  }), emissive: 0xffa858, emissiveIntensity: 0.35, roughness: 0.25 });
  const mesh = mat({ map: canvasTex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.strokeStyle = '#47392f'; ctx.lineWidth = 3.5;
    for (const [a, b, c, d] of [[0, 0, 64, 64], [64, 0, 0, 64]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  }, { repeat: [62, 32] }), transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, roughness: 1 }); mesh.userData.noShadow = true;
  const railing = mat({ map: mesh.map.clone(), transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, roughness: 1 }); railing.userData.noShadow = true;
  railing.map.repeat.set(180, 10);
  const balustrade = (y, half, high) => sides((p, a) => {
    for (const h of [0.15, 1.1]) { const [x, z] = p(0, half); iron(x, y + h, z, a % Math.PI ? 0.1 : half * 2, 0.1, a % Math.PI ? half * 2 : 0.1); }
    for (let t = -half; t <= half + 0.01; t += half / 12) { const [x, z] = p(t, half); iron(x, y + high / 2, z, 0.1, high, 0.1, 1); }
    const [x, z] = p(0, half); box(railing, x, y + high / 2, z, half * 2, high, 0.02, { ry: a, lod: 2 });
    const [x0, z0] = p(-half, half), [x1, z1] = p(half, half); addWall(Math.min(x0, x1) - 0.15, Math.min(z0, z1) - 0.15, Math.max(x0, x1) + 0.15, Math.max(z0, z1) + 0.15, y - 0.3, y + high);
  });

  // Deuxième étage : galerie, corniche à consoles, pavillon vitré à deux niveaux.
  box(deck, 0, 115.45, 0, 41, 0.5, 41); addFloor(-20.5, -20.5, 20.5, 20.5, 115.7); balustrade(115.7, 20.4, 2.4);
  box(deck, 0, 120.35, 0, 30, 0.4, 30); addFloor(-15, -15, 15, 15, 120.55); balustrade(120.55, 14.9, 1.5);
  sides((p, a) => {
    const turned = a % Math.PI > 0.1, strip = (n, y, w, h, d) => { const [x, z] = p(0, n); iron(x, y, z, turned ? d : w, h, turned ? w : d); };
    strip(20.6, 114.7, 41.4, 1.5, 0.35); strip(20.8, 115.5, 42, 0.3, 0.7); strip(15.1, 120.3, 30.4, 0.7, 0.4);
    for (let t = -20; t <= 20; t += 2.5) { const [x0, z0] = p(t * 0.9, 17.9), [x1, z1] = p(t, 20.6); beam(matIron, x0, 111.8, z0, x1, 114.6, z1, 0.22, 0.3, { color: ironColor(113, random), lod: 1 }); }
    for (const s of [-1, 1]) {
      const [x, z] = p(s * 6.6, 11.6); box(glazing, x, 117.9, z, turned ? 0.3 : 8.4, 4.4, turned ? 8.4 : 0.3);
      const [u, v] = p(s * 6.6, 10); addWall(Math.min(x, u) - (turned ? 0 : 4.2), Math.min(z, v) - (turned ? 4.2 : 0), Math.max(x, u) + (turned ? 0 : 4.2), Math.max(z, v) + (turned ? 4.2 : 0), 115.7, 120);
    }
    const [x, z] = p(0, 7.6); box(glazing, x, 122.6, z, turned ? 0.3 : 15, 3.8, turned ? 15 : 0.3);
    for (const t of [-15, -9, -3, 3, 9, 15]) { const [u, v] = p(t, 19.4); cyl(rail, u, 116.3, v, 0.09, 1.2, { lod: 2 }); box(rail, u, 117.05, v, 0.3, 0.34, 0.75, { ry: a, lod: 2 }); }
    for (let k = 0; k < 9; k++) { const [u, v] = p((random() - 0.5) * 36, 14 + random() * 4.5); decor.passant(u, v, random, false, 115.7); }
  });
  inst('comble', deck, M4(0, 125.2, 0, 17, 1.4, 17));

  // Bord de la galerie du sommet : chapelet de petits murs le long de l'octogone.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8;
    for (let t = -3.1; t <= 3.1; t += 0.31) {
      const x = Math.sin(a) * 7.45 + Math.cos(a) * t, z = Math.cos(a) * 7.45 - Math.sin(a) * t;
      addWall(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 276, 279.5);
    }
  }

  // Sommet : galerie grillagée et cabine éclairée.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8, n = 7.55, w = 6.2;
    box(mesh, Math.sin(a) * n, 277.7, Math.cos(a) * n, w, 3.2, 0.03, { ry: a, lod: 1 }); box(glazing, Math.sin(a) * 4.15, 277.9, Math.cos(a) * 4.15, 3.45, 2.5, 0.1, { ry: a });
    for (const y of [276.3, 277.3, 279.4]) box(matIron, Math.sin(a) * n, y, Math.cos(a) * n, w, 0.12, 0.12, { ry: a, color: ironColor(y, random) });
    box(matIron, Math.sin(a) * 5.9, 281.1, Math.cos(a) * 5.9, 4.9, 0.1, 0.1, { ry: a, color: ironColor(281, random) });
  }

  // Ascenseurs dans les piliers nord et ouest, puis cabine verticale jusqu'au sommet ; escaliers des deux autres piliers.
  const middle = y => (towerW(y) + towerI(y)) / 2, cabin = fuse([[B, 0xc8a22c, M4(0, 0, 0, 5, 1, 4)], [B, 0x2a2d30, M4(0, 1.5, 0, 4.9, 2, 3.9)], [B, 0xc8a22c, M4(0, 2.7, 0, 5, 0.4, 4)], [B, 0xc8a22c, M4(0, 1.5, 0, 0.25, 2, 4.05)], [B, 0xffd58c, M4(0, 2.4, 0, 4.95, 0.12, 3.95)]]);
  const cars = [[1, -1, 0], [-1, -1, 0.45]].map(([sx, sz, start]) => {
    for (const d of [-1.7, 1.7]) for (let y = 1; y < 112; y += 6) beam(rail, sx * middle(y) + d, y, sz * middle(y) - d * sx * sz, sx * middle(y + 6) + d, y + 6, sz * middle(y + 6) - d * sx * sz, 0.35, 0.5);
    const car = new THREE.Mesh(cabin, paint); car.castShadow = true; scene.add(car); return { car, sx, sz, start };
  });
  const lift = new THREE.Mesh(cabin, paint); lift.scale.set(0.6, 1, 0.75); scene.add(lift);
  const travel = t => { const k = t % 1, up = k < 0.5 ? k * 2 : 2 - k * 2; return THREE.MathUtils.smoothstep(up, 0.12, 0.88); };
  updates.push(t => {
    for (const c of cars) { const y = 3 + 110 * travel(t / 90 + c.start); c.car.position.set(c.sx * middle(y), y, c.sz * middle(y)); }
    lift.position.set(0, 122 + 152 * travel(t / 110 + 0.2), 0);
  });
  for (const s of [-1, 1]) for (let y = 0.7, i = 0; y < 112; y += 3, i++) {
    const c = middle(y), d = middle(y + 3), w = i % 2 ? 3.4 : -3.4, ax = s * c + w, bx = s * d - w;
    for (const o of [-0.75, 0.75]) { beam(rail, ax, y, c + o, bx, y + 3, d + o, 0.12, 0.35, { lod: 1 }); beam(rail, ax, y + 1.05, c + o, bx, y + 4.05, d + o, 0.06, 0.06, { lod: 2 }); }
    for (let k = 0; k < 14; k++) { const q = (k + 0.5) / 14; box(deck, ax + (bx - ax) * q, y + 3 * q, c + (d - c) * q, 0.36, 0.05, 1.5, { lod: 2 }); }
    box(deck, bx, y + 3, d, 1.3, 0.12, 2.6, { lod: 1 });
  }

  // Parvis dallé, kiosques, files d'attente, carrousel et circulation des quais.
  const slabs = canvasTex(256, 256, (ctx, w, h) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const k = 128 + random() * 22; ctx.fillStyle = `rgb(${k},${k * 0.95},${k * 0.88})`; ctx.fillRect(i * 32, j * 64, 31, 63); }
  }, { repeat: [38, 32] });
  const paving = mat({ map: slabs, roughness: 0.95 }); paving.userData.noCastShadow = true; box(paving, 0, 0.03, -11, 238, 0.06, 202);
  for (const sx of [-1, 1]) for (const [x, z] of [[92, 40], [92, -40]]) { for (let i = 0; i < 16; i++) decor.arbre(sx * (x - 10 + random() * 32), z - 26 + random() * 52, 11 + random() * 8, random); }
  for (let i = 0; i < 170; i++) decor.passant((random() - 0.5) * 62, -105 + random() * 185, random, false, 0.06);
  for (let i = 0; i < 40; i++) decor.passant(26 + (i % 20) * 0.75, -28 - (i / 20 | 0) * 1.4, random, false, 0.06);
  for (const x of [-28, 28]) for (let z = -100; z <= 80; z += 20) decor.lampe(x, z);
  const booth = fuse([[B, 0x2f5a46, M4(0, 1.25, 0, 3.4, 2.5, 2.4)], [B, 0xffe3ae, M4(0, 1.7, 1.21, 2.8, 1, 0.04)], [B, 0xe9dcc0, M4(0, 1.1, 1.4, 3, 0.08, 0.5)], [B, 0xb33a2e, M4(0, 2.5, 1.7, 3.6, 0.08, 1.4, 0.25)], [B, 0x24463a, M4(0, 2.65, 0, 3.8, 0.25, 2.8)]]);
  regGeo('kiosque', booth);
  for (const [x, z, a] of [[34, -92, -0.6], [-34, -92, 0.6], [34, 84, -2.4], [-34, 84, 2.4], [30, 212, -1.57], [-30, 340, 1.57]]) { inst('kiosque', paint, M4(x, 0.05, z, 1, 1, 1, 0, a)); addWall(x - 1.9, z - 1.9, x + 1.9, z + 1.9, 0, 3); for (let k = 0; k < 5; k++) decor.passant(x + Math.sin(a) * (2.6 + k * 0.9), z + Math.cos(a) * (2.6 + k * 0.9), random); }

  const ride = new THREE.Group(), RX = 74, RZ = -88; ride.position.set(RX, 0, RZ);
  const roofGeometry = new THREE.ConeGeometry(6.6, 2.4, 16, 1, true), C = decor.C, S = decor.S, parts = [[new THREE.CylinderGeometry(6.2, 6.2, 0.4, 24), 0x8c3b2e, M4(0, 0.4, 0)], [new THREE.CylinderGeometry(1.2, 1.2, 4.2, 12), 0xe8c063, M4(0, 2.6, 0)], [new THREE.CylinderGeometry(6.6, 6.6, 0.6, 16, 1, true), 0xe8c063, M4(0, 4.5, 0)]];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, r = i % 2 ? 5.2 : 3.5, m = new THREE.Matrix4().makeRotationY(-a), at = (...q) => m.clone().multiply(M4(...q)), y = 1.5 + (i % 3) * 0.25, coat = [0xf3efe6, 0x6b4630, 0xc9b28a][i % 3];
    parts.push([C, 0xf0d48a, at(r, 2.5, 0, 0.07, 4, 0.07)], [S, coat, at(r, y, 0, 0.5, 0.6, 1.4)], [C, coat, at(r, y + 0.45, 0.6, 0.24, 0.8, 0.3, 0.5)], [S, coat, at(r, y + 0.85, 0.85, 0.22, 0.28, 0.55, 0.5)]);
    for (const [u, v] of [[-0.14, -0.4], [0.14, -0.4], [-0.14, 0.4], [0.14, 0.4]]) parts.push([C, coat, at(r + u, y - 0.45, v, 0.1, 0.7, 0.1, v)]);
  }
  const roofMaterial = mat({ map: canvasTex(256, 8, (ctx, w, h) => { for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? '#f4e9d2' : '#a8322c'; ctx.fillRect(i * 16, 0, 16, h); } }), side: THREE.DoubleSide, roughness: 0.8 });
  const body = new THREE.Mesh(fuse(parts), paint), top = new THREE.Mesh(roofGeometry, roofMaterial); body.castShadow = top.castShadow = true; top.position.y = 6; ride.add(body, top); scene.add(ride);
  for (let i = 0; i < 24; i++) sph(glow, RX + Math.cos(i * Math.PI / 12) * 6.65, 4.5, RZ + Math.sin(i * Math.PI / 12) * 6.65, 0.1, 0.1, 0.1);
  addWall(RX - 6.5, RZ - 6.5, RX + 6.5, RZ + 6.5, 0, 6); updates.push(t => { ride.rotation.y = t * 0.35; });

  const traffic = new THREE.InstancedMesh(geometries.auto, paint, 28), lanes = [[-128.5, 1], [-132.5, -1], [-308.5, 1], [-312.5, -1]], matrix = new THREE.Matrix4();
  const flow = Array.from({ length: 28 }, (_, i) => ({ z: lanes[i % 4][0], way: lanes[i % 4][1], speed: 9 + (i % 4) * 0.8, start: (i >> 2) * 170 + random() * 90 }));
  flow.forEach((c, i) => traffic.setColorAt(i, new THREE.Color([0x1b1d20, 0xd8d8d6, 0x8f9498, 0x7a1d1d, 0x22395c][i % 5])));
  traffic.castShadow = true; traffic.frustumCulled = false; scene.add(traffic);
  updates.push(t => { flow.forEach((c, i) => traffic.setMatrixAt(i, matrix.makeRotationY(c.way * Math.PI / 2).setPosition((((c.start + t * c.speed) % 1200) - 600) * c.way, 0.12, c.z))); traffic.instanceMatrix.needsUpdate = true; });
}
