// Paris : îlots haussmanniens, cafés, voitures, toits lointains et monuments à leur vraie place.
{
  const { M4, B, fuse, paint, glow } = decor, random = rng(7001);
  const facade = (seed, lit) => {
    const draw = emissive => (ctx, w, h) => {
      const r = rng(seed), floors = 6, bays = 5, fh = h / floors, bw = w / bays;
      ctx.fillStyle = emissive ? '#000' : '#e2d6bc'; ctx.fillRect(0, 0, w, h);
      for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
        const x = b * bw, y = f * fh, shop = f === floors - 1, on = r() < (shop ? 0.55 : lit), warm = 170 + r() * 80;
        const X = x + bw * (shop ? 0.1 : 0.29), W = bw * (shop ? 0.8 : 0.42), Y = y + fh * 0.17, HH = fh * (shop ? 0.8 : 0.72);
        if (emissive) { if (on) { ctx.fillStyle = `rgb(${warm},${warm * 0.68},${warm * 0.36})`; ctx.fillRect(X, Y, W, HH); } continue; }
        ctx.fillStyle = '#cbbd9e'; ctx.fillRect(X - 3, Y - 4, W + 6, HH + 4);
        ctx.fillStyle = shop ? '#2b2622' : '#39424b'; ctx.fillRect(X, Y, W, HH);
        ctx.fillStyle = '#ece4d2'; ctx.fillRect(X + W / 2 - 1, Y, 2, HH); ctx.fillRect(X, Y + HH * 0.3, W, 2);
        if (!shop) { ctx.strokeStyle = '#1d1f22'; ctx.lineWidth = 1.5; for (let k = 0; k <= 7; k++) { ctx.beginPath(); ctx.moveTo(X - 2 + k * (W + 4) / 7, y + fh * 0.62); ctx.lineTo(X - 2 + k * (W + 4) / 7, y + fh * 0.9); ctx.stroke(); } ctx.fillStyle = '#1d1f22'; ctx.fillRect(X - 4, y + fh * 0.6, W + 8, 2.5); }
      }
      if (!emissive) for (let f = 0; f <= floors; f++) { ctx.fillStyle = '#b9ab8c'; ctx.fillRect(0, f * fh - 3, w, 5); }
    };
    return { map: canvasTex(320, 384, draw(false)), emissiveMap: canvasTex(320, 384, draw(true)), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.9 };
  };
  const near = [], far = [];
  for (let i = 0; i < 3; i++) {
    const options = facade(700 + i, 0.16 + i * 0.05);
    near.push(mat(options)); const m = mat(options); m.userData.noCastShadow = true; far.push(m);
  }
  const zincTex = canvasTex(512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#7d8790'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6b747d'; for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 1, h);
    for (let x = 14; x < w; x += 32) { ctx.fillStyle = '#c9c4b6'; ctx.fillRect(x, 20, 14, 34); ctx.fillStyle = '#2e363d'; ctx.fillRect(x + 3, 26, 8, 26); }
  });
  const zinc = mat({ map: zincTex, roughness: 0.5, metalness: 0.25 }), zincFar = mat({ map: zincTex, roughness: 0.5, metalness: 0.25 }); zincFar.userData.noCastShadow = true;
  const iron = mat({ color: 0x202326, roughness: 0.7 }), pot = mat({ color: 0xa5583a, roughness: 0.9 }), awning = mat({ roughness: 0.9 });
  const awnings = [0x8c1f22, 0x1f4a36, 0x233b63, 0xb8862e];

  const building = (x, z, w, d, ry) => {
    const close = Math.hypot(x, z) < 620, h = 18.5 + random() * 3, k = (random() * 3) | 0, tint = new THREE.Color().setHSL(0.1, 0.25, 0.78 + random() * 0.14);
    box((close ? near : far)[k], x, h / 2, z, w, h, d, { ry, color: tint });
    inst('comble', close ? zinc : zincFar, M4(x, h + 2.6, z, w, 5.2, d, 0, ry));
    if (!close) return;
    const fx = Math.sin(ry), fz = Math.cos(ry), out = d / 2;
    for (const f of [2, 5]) box(iron, x + fx * (out + 0.35), h * (f - 1) / 6 + h / 6 + 0.55, z + fz * (out + 0.35), w, 0.9, 0.06, { ry, lod: 1 });
    for (const s of [-1, 1]) { box(paint, x + fz * s * w * 0.42, h + 5.6, z - fx * s * w * 0.42, 0.8, 3.4, d * 0.5, { ry, color: 0xb9a88a, lod: 1 }); cyl(pot, x + fz * s * w * 0.42, h + 7.7, z - fx * s * w * 0.42, 0.18, 0.9, { lod: 1 }); }
    if (random() < 0.4) box(awning, x + fx * (out + 0.9), 3, z + fz * (out + 0.9), w * 0.8, 0.14, 1.9, { ry, color: awnings[(random() * 4) | 0], lod: 1 });
  };
  const free = (x, z, m = 0) => {
    if (z > -330 - m && z < -112 + m) return false;                        // Seine et ses quais
    if (Math.abs(x) < 142 + m && z > -120 && z < 965 + m) return false;    // parvis, Champ-de-Mars, École Militaire
    return !(Math.abs(x) < 205 + m && z < -300 && z > -690 - m);           // Trocadéro
  };
  const BX = 92, BZ = 64, ST = 15;
  for (let cx = -13; cx <= 13; cx++) for (let cz = -16; cz <= 18; cz++) {
    const x0 = cx * (BX + ST), z0 = cz * (BZ + ST) + 10;
    if (![-1, 1].every(a => [-1, 1].every(b => free(x0 + a * BX / 2, z0 + b * BZ / 2, 6)))) continue;
    if (Math.hypot(x0, z0) > 1350) continue;
    for (let i = 0; i < 6; i++) { const x = x0 - BX / 2 + (i + 0.5) * BX / 6; building(x, z0 + BZ / 2 - 6.5, BX / 6, 13, 0); building(x, z0 - BZ / 2 + 6.5, BX / 6, 13, Math.PI); }
    for (let i = 0; i < 2; i++) { const z = z0 - 19 + (i + 0.5) * 19; building(x0 + BX / 2 - 6.5, z, 19, 13, Math.PI / 2); building(x0 - BX / 2 + 6.5, z, 19, 13, -Math.PI / 2); }
    addWall(x0 - BX / 2, z0 - BZ / 2, x0 + BX / 2, z0 + BZ / 2, 0, 28);
    if (Math.hypot(x0, z0) > 560) continue;
    for (let x = -BX / 2 + 5; x < BX / 2; x += 6) for (const s of [-1, 1]) if (random() < 0.6) decor.auto(x0 + x, z0 + s * (BZ / 2 + 3.4), Math.PI / 2, random);
    for (let x = -BX / 2 + 8; x < BX / 2; x += 25) decor.lampe(x0 + x, z0 + BZ / 2 + 1.8);
  }

  // Au-delà : toits regroupés, fondus dans la brume.
  const haze = mat({ color: 0xc5b79c, roughness: 1 }), top = mat({ color: 0x737d87, roughness: 0.8 }); haze.userData.noShadow = top.userData.noShadow = true;
  for (let i = 0; i < 2600; i++) {
    const a = random() * 6.283, r = 1370 + 3900 * random() ** 1.4, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z, 40)) continue;
    const w = 50 + random() * 60, d = 40 + random() * 50, h = 16 + random() * 9, ry = random() * 3;
    box(haze, x, h / 2, z, w, h, d, { ry }); box(top, x, h + 1.6, z, w * 0.9, 3.4, d * 0.88, { ry });
  }

  // Monuments : -Z est au nord-ouest ; positions tirées des coordonnées réelles.
  const pale = mat({ color: 0xe6dfd0, roughness: 0.9 }), dark = mat({ color: 0x3a3632, roughness: 0.5 }), gold = mat({ color: 0xd2a243, metalness: 0.8, roughness: 0.35 }), glassy = mat({ color: 0x66788a, roughness: 0.25, metalness: 0.5 });
  for (const m of [pale, dark, gold, glassy]) m.userData.noShadow = true;
  box(dark, 140, 105, 2700, 50, 210, 32);                                                       // tour Montparnasse
  const [ix, iz] = [668, 1205];                                                                  // Invalides
  box(pale, ix, 15, iz, 60, 30, 60); cyl(pale, ix, 42, iz, 15, 26); sph(gold, ix, 57, iz, 14.5, 24, 14.5); cyl(gold, ix, 88, iz, 1.6, 18); cone(gold, ix, 101, iz, 1.4, 10);
  const [ax, az] = [1213, -1213];                                                                // Arc de triomphe
  for (const s of [-1, 1]) box(pale, ax + s * 15, 15, az, 15, 30, 22); box(pale, ax, 40, az, 45, 20, 22);
  const [sx, sz] = [4740, 290];                                                                  // Sacré-Cœur, sur sa butte
  sph(top, sx, 0, sz, 420, 85, 420); box(pale, sx, 98, sz, 60, 30, 40); sph(pale, sx, 128, sz, 15, 34, 15); for (const [a, b] of [[-20, -14], [20, -14], [-20, 14], [20, 14]]) sph(pale, sx + a, 116, sz + b, 6, 15, 6);
  for (let i = 0; i < 26; i++) { const h = 90 + random() * 130; box(glassy, -290 + (random() - 0.5) * 1100, h / 2, -5550 + (random() - 0.5) * 500, 32 + random() * 28, h, 32 + random() * 24); } // La Défense
}
