// Seine, quais de pierre, pont d'Iéna et ses cavaliers, péniches amarrées, bateaux-mouches en mouvement.
const eauMaterial = (() => {
  const n = 256, waves = [], random = rng(77);
  for (let i = 0; i < 26; i++) waves.push([Math.round((random() - 0.5) * 22), Math.round((random() - 0.5) * 22), random() * 6.28]);
  const map = canvasTex(n, n, ctx => {
    const image = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let dx = 0, dy = 0;
      for (const [a, b, p] of waves) {
        const c = Math.cos((a * x + b * y) / n * Math.PI * 2 + p) / (1 + Math.hypot(a, b) * 0.35);
        dx += c * a; dy += c * b;
      }
      const v = new THREE.Vector3(-dx * 0.03, -dy * 0.03, 1).normalize();
      image.data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (y * n + x) * 4);
    }
    ctx.putImageData(image, 0, 0);
  }, { srgb: false });
  const make = (rx, ry, color, strength) => {
    const normalMap = map.clone(); normalMap.repeat.set(rx, ry); normalMap.needsUpdate = true;
    const material = mat({ color, roughness: 0.09, metalness: 0.35, normalMap, normalScale: new THREE.Vector2(strength, strength), envMapIntensity: 1.25 });
    material.userData.noCastShadow = true;
    updates.push(t => normalMap.offset.set(t * 0.012, t * 0.007));
    return material;
  };
  return make;
})();
{
  const { M4, fuse, B, C, S, paint, glow } = decor, random = rng(5001), Z0 = -150, Z1 = -290, L = 3000;
  const water = eauMaterial(170, 9, 0x2f4238, 0.5);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(L * 2, 150).rotateX(-Math.PI / 2), water);
  river.position.set(0, -7, -220); river.receiveShadow = true; scene.add(river);

  const masonry = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8f8371'; ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
      const k = 150 + random() * 40;
      ctx.fillStyle = `rgb(${k},${k * 0.93},${k * 0.8})`; ctx.fillRect(i * 64 + (j % 2) * 32 + 1, j * 32 + 1, 62, 30);
    }
  });
  const wallTex = masonry.clone(); wallTex.repeat.set(700, 1.6); wallTex.needsUpdate = true;
  const quay = mat({ map: wallTex, roughness: 0.95 }), stone = mat({ color: 0xc4b599, roughness: 0.9 }), paving = mat({ color: 0x8d8475, roughness: 1 }), road = mat({ color: 0x3c3d40, roughness: 0.95 });
  road.userData.noCastShadow = true;
  for (const [z, s] of [[Z0, 1], [Z1, -1]]) {
    box(quay, 0, -4.5, z + s * 0.6, L * 2, 9, 1.2);
    box(paving, 0, -7.2, z - s * 5, L * 2, 3.4, 10);
    for (const side of [-1, 1]) {
      box(stone, side * (L / 2 + 18), 0.5, z + s * 0.5, L, 1, 0.6);
      addWall(side < 0 ? -L : 18, z - 0.5, side < 0 ? -18 : L, z + 0.5, -10, 1.6);
    }
    box(road, 0, 0.06, z + s * 20, L * 2, 0.12, 16);
    for (let x = -600; x <= 600; x += 11) {
      if (Math.abs(x) < 26) continue;
      decor.arbre(x, z + s * 6, 12 + random() * 4, random);
      if (random() < 0.55) decor.auto(x + random() * 3, z + s * 13.6, Math.PI / 2, random, 0.12);
      if (random() < 0.3) decor.auto(x + random() * 6, z + s * (18 + random() * 5), random() < 0.5 ? Math.PI / 2 : -Math.PI / 2, random, 0.12);
    }
    for (let x = -594; x <= 600; x += 33) if (Math.abs(x) > 26) decor.lampe(x, z + s * 3);
  }

  // Pont d'Iéna : cinq arches, tablier de 35 m.
  const outline = new THREE.Shape(); outline.moveTo(-70, -10); outline.lineTo(-70, 0); outline.lineTo(70, 0); outline.lineTo(70, -10);
  for (let i = 4; i >= 0; i--) {
    const c = -56 + i * 28;
    outline.lineTo(c + 12.4, -10); outline.lineTo(c + 12.4, -6.4);
    outline.absellipse(c, -6.4, 12.4, 4.9, 0, Math.PI, false);
    outline.lineTo(c - 12.4, -10);
  }
  outline.closePath();
  const span = new THREE.ExtrudeGeometry(outline, { depth: 35, bevelEnabled: false, curveSegments: 16 });
  span.translate(0, 0, -17.5); span.rotateY(Math.PI / 2);
  const bridgeTex = masonry.clone(); bridgeTex.repeat.set(0.12, 0.24); bridgeTex.needsUpdate = true;
  const bridge = new THREE.Mesh(span, mat({ map: bridgeTex, roughness: 0.9 }));
  bridge.position.set(0, 0.02, -220); bridge.castShadow = bridge.receiveShadow = true; scene.add(bridge);
  box(road, 0, 0.08, -220, 21, 0.12, 156);
  for (const s of [-1, 1]) {
    box(stone, s * 17.2, 0.55, -220, 0.6, 1.1, 141); addWall(s * 17.2 - 0.4, Z1 - 1, s * 17.2 + 0.4, Z0 + 1, -10, 1.6);
    for (let i = 0; i < 4; i++) sph(stone, s * 17.7, -3.6, -178 - i * 28, 0.4, 1.3, 1.6);
    for (let z = -276; z <= -164; z += 14) decor.lampe(s * 15.6, z);
    for (let k = 0; k < 26; k++) decor.passant(s * (11.8 + random() * 3.4), -155 - random() * 130, random);
  }
  for (let k = 0; k < 9; k++) { const s = k % 2 ? 1 : -1; decor.auto(s * (3 + (k % 3) * 2.8), -160 - k * 13.5, s > 0 ? 0 : Math.PI, random, 0.14); }

  // Quatre cavaliers debout près de leur cheval, sur de hauts socles.
  const rider = [[S, 0xb3a78f, M4(0, 1.75, 0, 0.95, 1.05, 2.3)], [C, 0xb3a78f, M4(0, 2.45, 1.15, 0.5, 1.35, 0.6, 0.65)], [S, 0xb3a78f, M4(0, 3.05, 1.65, 0.42, 0.5, 0.95, 0.5)], [C, 0xb3a78f, M4(0, 1.45, -1.25, 0.2, 1.3, 0.22, 0.35)],
    [C, 0xb3a78f, M4(0.95, 1.75, 0.55, 0.55, 1, 0.42)], [S, 0xb3a78f, M4(0.95, 2.5, 0.55, 0.34, 0.42, 0.36)], [C, 0xb3a78f, M4(0.8, 2.05, 0.9, 0.16, 0.9, 0.16, 1)]];
  for (const x of [-0.27, 0.27]) for (const z of [-0.75, 0.8]) rider.push([C, 0xb3a78f, M4(x, 0.65, z, 0.22, 1.4, 0.24)]);
  for (const x of [0.82, 1.08]) rider.push([C, 0xb3a78f, M4(x, 0.65, 0.55, 0.22, 1.35, 0.25)]);
  regGeo('cavalier', fuse(rider));
  for (const x of [-20.5, 20.5]) for (const z of [Z0 + 4, Z1 - 4]) {
    box(stone, x, 0.4, z, 4.6, 0.8, 5.6); box(stone, x, 3.2, z, 3.2, 5, 4.2); box(stone, x, 5.9, z, 3.8, 0.4, 4.8);
    inst('cavalier', paint, M4(x, 6.1, z, 1.25, 1.25, 1.25, 0, z > -220 ? 0 : Math.PI)); addWall(x - 2.3, z - 2.8, x + 2.3, z + 2.8, 0, 7);
  }

  // Coques pointues ; repère local : longueur sur X.
  const hull = (length, width, height, color) => {
    const h = length / 2, w = width / 2, shape = new THREE.Shape();
    shape.moveTo(-h, -w * 0.8); shape.lineTo(h * 0.72, -w); shape.quadraticCurveTo(h * 0.95, -w * 0.6, h, 0); shape.quadraticCurveTo(h * 0.95, w * 0.6, h * 0.72, w); shape.lineTo(-h, w * 0.8); shape.closePath();
    return [new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2), color, M4(0, -0.5, 0)];
  };
  const barge = [hull(36, 5.4, 2.1, 0x23303a), [B, 0x6d5136, M4(-1, 1.7, 0, 24, 0.35, 4.6)], [B, 0xe6e0d0, M4(-12.5, 2.7, 0, 7, 2.1, 4)], [B, 0x7b2a24, M4(-12.5, 3.85, 0, 7.6, 0.18, 4.6)], [B, 0x1c2429, M4(-12.5, 2.9, 0, 7.05, 0.7, 4.05)]];
  for (let i = 0; i < 6; i++) barge.push([B, 0x4f6b36, M4(-6 + i * 3.4, 2.1, i % 2 ? 1.7 : -1.7, 1.3, 0.55, 0.6)]);
  regGeo('peniche', fuse(barge));
  for (let i = 0; i < 12; i++) {
    const left = i % 2, x = (i < 6 ? -1 : 1) * (62 + (i % 6) * 44 + random() * 5);
    inst('peniche', paint, M4(x, -6.8, left ? Z0 - 14 : Z1 + 14, 1, 1, 1, 0, random() < 0.5 ? 0 : Math.PI), new THREE.Color().setHSL(random(), 0.18, 0.75));
  }
  const glass = mat({ color: 0x9fc0cc, roughness: 0.08, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }); glass.userData.noShadow = true;
  const tour = [hull(58, 9, 2.2, 0xf1eee6), [B, 0xa3241f, M4(-2, 1.35, 0, 50, 0.16, 8.9)], [B, 0xe9e6dd, M4(-24, 3.1, 0, 7, 2.6, 6.5)], [B, 0x20262b, M4(-24, 3.5, 0, 7.1, 0.9, 6.6)]];
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) tour.push([B, 0xc7772c, M4(-17 + i * 1.35, 2.15, s * 2, 0.5, 0.8, 3)]);
  for (let i = 0; i < 12; i++) tour.push([B, 0xf1eee6, M4(-18 + i * 3.3, 4.55, 0, 0.12, 0.12, 8)]);
  const tourGeometry = fuse(tour), canopy = new THREE.CylinderGeometry(4, 4, 38, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  const boats = [[-1, -196, 5.2, 0], [1, -244, 4.4, 700], [-1, -206, 4.8, 1100]].map(([way, z, speed, start]) => {
    const boat = new THREE.Group(), body = new THREE.Mesh(tourGeometry, paint), top = new THREE.Mesh(canopy, glass), light = new THREE.Mesh(new THREE.BoxGeometry(38, 0.08, 0.3), glow);
    body.castShadow = body.receiveShadow = true; top.scale.y = 0.7; top.position.set(0, 1.9, 0); light.position.set(0, 4.4, 0);
    boat.add(body, top, light); boat.rotation.y = way > 0 ? 0 : Math.PI; scene.add(boat);
    return { boat, way, z, speed, start };
  });
  updates.push(t => {
    for (const b of boats) {
      const x = ((b.start + t * b.speed) % 1600) - 800;
      b.boat.position.set(x * b.way, -6.8 + Math.sin(t * 0.7 + b.start) * 0.06, b.z);
      b.boat.rotation.x = Math.sin(t * 0.5 + b.start) * 0.008;
    }
  });
}
