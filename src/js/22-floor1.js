{
  const floorRandom = rng(202605);
  const floorStart = instanceRecords.length;
  const Y = new THREE.Vector3(0, 1, 0);
  const FACE_Y = 57.6;
  const deg = THREE.MathUtils.degToRad;

  function facePoint(face, x, y, n) {
    const angle = face * Math.PI / 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new THREE.Vector3(x * c + n * s, y, -x * s + n * c);
  }

  function faceVector(face, x, y, n) {
    const angle = face * Math.PI / 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new THREE.Vector3(x * c + n * s, y, -x * s + n * c);
  }

  function localPoint(face, p) {
    return facePoint(face, p[0], p[1], p[2]);
  }

  function localVector(face, v) {
    const x = Array.isArray(v) ? v[0] : v.x;
    const y = Array.isArray(v) ? v[1] : v.y;
    const z = Array.isArray(v) ? v[2] : v.z;
    return faceVector(face, x, y, z);
  }

  function faceBasis(face) {
    return { x: faceVector(face, 1, 0, 0), y: Y.clone(), n: faceVector(face, 0, 0, 1) };
  }

  function localBox(face, center, sx, sy, sz, color, lod = 0, material = matIron) {
    const basis = faceBasis(face);
    const tint = color ?? (material === matIron ? ironColor(center[1], () => 0.5) : null);
    frameBox(material, localPoint(face, center), basis.x, basis.y, basis.n, sx, sy, sz, tint, lod);
  }

  function localBeam(face, a, b, width, height, material = matIron, lod = 0) {
    const pa = localPoint(face, a);
    const pb = localPoint(face, b);
    const color = material === matIron ? ironColor((pa.y + pb.y) / 2, () => 0.5) : null;
    beam(material, pa.x, pa.y, pa.z, pb.x, pb.y, pb.z, width, height, { color, lod });
  }

  function localTruss(face, a, b, width, prof, normal = [0, 0, 1], options = {}) {
    const material = options.material || matIron;
    const n = localVector(face, normal);
    truss(material, localPoint(face, a).toArray(), localPoint(face, b).toArray(), width, prof, n.toArray(), {
      random: floorRandom,
      flat: options.flat === true,
      lod: options.lod ?? 0
    });
  }

  function orientedLocal(material, geoName, face, center, xAxis, yAxis, zAxis, scale, color = null, lod = 0) {
    const x = localVector(face, xAxis).normalize();
    const y = localVector(face, yAxis).normalize();
    const z = localVector(face, zAxis).normalize();
    const rotation = new THREE.Matrix4().makeBasis(x, y, z);
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(rotation);
    const matrix = new THREE.Matrix4().compose(localPoint(face, center), quaternion, scale);
    inst(geoName, material, matrix, color, lod);
  }

  function worldRect(face, x0, x1, n0, n1) {
    const a = facePoint(face, x0, 0, n0);
    const b = facePoint(face, x1, 0, n1);
    return {
      x0: Math.min(a.x, b.x),
      x1: Math.max(a.x, b.x),
      z0: Math.min(a.z, b.z),
      z1: Math.max(a.z, b.z)
    };
  }

  function addLocalFloor(face, x0, x1, n0, n1, y = FACE_Y) {
    const r = worldRect(face, x0, x1, n0, n1);
    addFloor(r.x0, r.z0, r.x1, r.z1, y);
  }

  function addLocalWall(face, x0, x1, n0, n1, y0, y1) {
    const r = worldRect(face, x0, x1, n0, n1);
    addWall(r.x0, r.z0, r.x1, r.z1, y0, y1);
  }

  function panelBetween(material, a, b, c, d, color = null, lod = 1) {
    const edge = b.clone().sub(a);
    const length = edge.length();
    edge.normalize();
    const rising = c.clone().sub(a);
    const height = rising.length();
    rising.addScaledVector(edge, -rising.dot(edge)).normalize();
    const normal = new THREE.Vector3().crossVectors(edge, rising).normalize();
    const center = a.clone().add(b).add(c).add(d).multiplyScalar(0.25);
    frameBox(material, center, edge, rising, normal, length, height, 0.06, color, lod);
  }

  regGeo('namePanel', new THREE.PlaneGeometry(1, 1));
  regGeo('telescope', new THREE.CylinderGeometry(0.12, 0.18, 1, 8));

  const floorTexture = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b9b9b1';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? '#c4c4bc' : '#b1b1aa';
      ctx.fillRect(0, y + 2, w, 60);
      ctx.strokeStyle = '#858585';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      for (let x = (y / 64 % 2) * 64; x < w; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 64);
        ctx.stroke();
      }
    }
  }, { repeat: [8, 8] });
  const matFloor = mat({ map: floorTexture, roughness: 0.78 });
  const parquetTexture = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9a6845';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#a87550' : '#8f5e3e';
      ctx.fillRect(0, y + 1, w, 30);
      ctx.strokeStyle = '#65432e';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, { repeat: [6, 3] });
  const matParquet = mat({ map: parquetTexture, roughness: 0.72 });
  const matGlassFloor = mat({
    color: 0xb8d4df,
    transparent: true,
    opacity: 0.25,
    roughness: 0.08,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  matGlassFloor.userData.noShadow = true;
  const matRailGlass = mat({
    color: 0xc4dce2,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  matRailGlass.userData.noShadow = true;
  const matBronzeGlass = mat({
    color: 0x3a281f,
    transparent: true,
    opacity: 0.38,
    roughness: 0.18,
    metalness: 0.15,
    side: THREE.DoubleSide
  });
  const matFrame = mat({ color: 0x3b2a22, roughness: 0.55, metalness: 0.35 });
  const matCeiling = mat({ color: 0xe4d8c4, roughness: 0.8, side: THREE.DoubleSide });
  const matAwning = mat({ color: 0xd8c7a8, roughness: 0.8, side: THREE.DoubleSide });
  const matWhite = mat({ color: 0xe8e8e8, roughness: 0.6 });
  const matGray = mat({ color: 0x777777, roughness: 0.65 });
  const matGold = mat({ color: 0xd8a84e, roughness: 0.35, metalness: 0.5 });
  const matGreen = mat({ color: 0x4f7a45, roughness: 0.8 });
  const matWarm = mat({
    color: 0xffddaa,
    emissive: new THREE.Color(1.0, 0.72, 0.42),
    emissiveIntensity: 2.2,
    roughness: 0.4
  });

  const netTexture = canvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, h);
      ctx.lineTo(i + h, 0);
      ctx.stroke();
    }
  }, { repeat: [24, 2], srgb: false });
  const matNet = mat({ color: 0x4e4036, map: netTexture, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, roughness: 1 });
  matNet.userData.noShadow = true;

  const photoTexture = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b89a72';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5a3a28';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 20);
    ctx.lineTo(128, 220);
    ctx.moveTo(70, 220);
    ctx.lineTo(128, 70);
    ctx.lineTo(186, 220);
    ctx.moveTo(88, 160);
    ctx.lineTo(168, 160);
    ctx.moveTo(105, 110);
    ctx.lineTo(151, 110);
    ctx.stroke();
    ctx.fillStyle = '#5a3a28';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOUR EIFFEL', 128, 245);
  });
  const matPhoto = mat({ map: photoTexture, roughness: 0.8, side: THREE.DoubleSide });
  const menuTexture = canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d2520';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4d49a';
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Café 3 € · Crêpe 6 € · Gaufre 6 € · Glace 5 €', w / 2, h / 2, w - 24);
  });
  const matMenu = mat({ map: menuTexture, roughness: 0.7, side: THREE.DoubleSide });
  const orientationTexture = canvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2b211b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4d49a';
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Champ-de-Mars · Trocadéro · École Militaire', w / 2, h / 2, w - 20);
  });
  const matOrientation = mat({ map: orientationTexture, roughness: 0.7, side: THREE.DoubleSide });

  function signMaterial(text) {
    const texture = canvasTex(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#2b211b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffddaa';
      ctx.font = '36px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2, w - 24);
    });
    return mat({ map: texture, emissive: 0xffddaa, emissiveIntensity: 0.18, roughness: 0.6, side: THREE.DoubleSide });
  }

  const outer = 35.35;
  const inner = 12.5;
  const floorRects = [
    { x0: -outer, x1: outer, z0: inner, z1: outer },
    { x0: -outer, x1: outer, z0: -outer, z1: -inner },
    { x0: inner, x1: outer, z0: -inner, z1: inner },
    { x0: -outer, x1: -inner, z0: -inner, z1: inner }
  ];
  for (const r of floorRects) {
    box(matFloor, (r.x0 + r.x1) * 0.5, FACE_Y - 0.225, (r.z0 + r.z1) * 0.5, r.x1 - r.x0, 0.45, r.z1 - r.z0, {});
    addFloor(r.x0, r.z0, r.x1, r.z1, FACE_Y);
    for (let z = Math.ceil(r.z0 / 5) * 5; z <= r.z1; z += 5) {
      truss(matIron, [r.x0, 57.0, z], [r.x1, 57.0, z], 0.35, 0.18, Y.toArray(), { random: floorRandom, flat: true, lod: 1 });
    }
    for (let x = Math.ceil(r.x0 / 5) * 5; x <= r.x1; x += 5) {
      truss(matIron, [x, 57.0, r.z0], [x, 57.0, r.z1], 0.35, 0.18, Y.toArray(), { random: floorRandom, flat: true, lod: 1 });
    }
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z0 = -6 + i * 1.5;
      const z1 = z0 + 1.5;
      const x = side * 11.4;
      box(matGlassFloor, x, FACE_Y - 0.04, (z0 + z1) * 0.5, 2.2, 0.08, 1.5, {});
      addFloor(side > 0 ? 10.3 : -12.5, z0, side > 0 ? 12.5 : -10.3, z1, FACE_Y);
      box(matFrame, x, FACE_Y + 0.02, z0, 2.2, 0.12, 0.06, { lod: 2 });
    }
    box(matFrame, side * 10.3, FACE_Y + 0.02, 0, 0.06, 0.12, 12, { lod: 2 });
    box(matFrame, side * 12.5, FACE_Y + 0.02, 0, 0.06, 0.12, 12, { lod: 2 });
  }

  function railSegment(a, b, outward) {
    const topA = a.clone().add(Y.clone().multiplyScalar(1.35)).addScaledVector(outward, 0.35);
    const topB = b.clone().add(Y.clone().multiplyScalar(1.35)).addScaledVector(outward, 0.35);
    panelBetween(matRailGlass, a, b, topA, topB, null, 2);
    beam(matIron, topA.x, topA.y, topA.z, topB.x, topB.y, topB.z, 0.08, 0.08, { color: ironColor(FACE_Y, () => 0.5), lod: 2 });
    addWall(
      Math.min(a.x, b.x) - 0.075,
      Math.min(a.z, b.z) - 0.075,
      Math.max(a.x, b.x) + 0.075,
      Math.max(a.z, b.z) + 0.075,
      FACE_Y,
      FACE_Y + 1.35
    );
  }

  for (const zSign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x0 = -inner + i * (2 * inner / 4);
      const x1 = x0 + 2 * inner / 4;
      railSegment(
        new THREE.Vector3(x0, FACE_Y, zSign * inner),
        new THREE.Vector3(x1, FACE_Y, zSign * inner),
        new THREE.Vector3(0, 0, zSign)
      );
    }
  }
  for (const xSign of [-1, 1]) {
    for (const [z0, z1] of [[-inner, -6], [6, inner]]) {
      railSegment(
        new THREE.Vector3(xSign * inner, FACE_Y, z0),
        new THREE.Vector3(xSign * inner, FACE_Y, z1),
        new THREE.Vector3(xSign, 0, 0)
      );
    }
    railSegment(
      new THREE.Vector3(xSign * 10.3, FACE_Y, -6),
      new THREE.Vector3(xSign * 10.3, FACE_Y, 6),
      new THREE.Vector3(xSign, 0, 0)
    );
    railSegment(
      new THREE.Vector3(xSign * 10.3, FACE_Y, -6),
      new THREE.Vector3(xSign * inner, FACE_Y, -6),
      new THREE.Vector3(0, 0, -1)
    );
    railSegment(
      new THREE.Vector3(xSign * 10.3, FACE_Y, 6),
      new THREE.Vector3(xSign * inner, FACE_Y, 6),
      new THREE.Vector3(0, 0, 1)
    );
  }

  for (let face = 0; face < 4; face++) {
    addLocalWall(face, -outer, outer, outer - 0.075, outer + 0.075, FACE_Y, FACE_Y + 2.7);
    for (let x = -outer; x <= outer + 1e-6; x += 1.5) {
      localBeam(face, [x, FACE_Y, outer], [x, FACE_Y + 1.15, outer], 0.07, 0.07, matIron, 2);
    }
    for (const y of [FACE_Y + 0.15, FACE_Y + 1.15]) {
      localBeam(face, [-outer, y, outer], [outer, y, outer], 0.08, 0.08, matIron, 2);
    }
    for (let x = -outer; x <= outer + 1e-6; x += 3) {
      localBeam(face, [x, FACE_Y, outer], [x, FACE_Y + 2.7, outer], 0.12, 0.12, matIron, 2);
    }
    localBox(face, [0, FACE_Y + 1.925, outer], 2 * outer, 1.55, 0.02, null, 2, matNet);
    localBox(face, [0, 61.2, 33.75], 2 * outer, 0.12, 3.2, null, 1, matIron);
    localBox(face, [0, FACE_Y - 0.25, outer + 0.04], 2 * outer + 0.1, 0.52, 0.06, null, 1);
    localBeam(face, [-outer, 61.1, 32.15], [outer, 61.1, 32.15], 0.12, 0.12, matIron, 1);
    for (let x = -30; x <= 30; x += 8.5) {
      const p0 = [x - 3, 59.0, 32.15];
      const p1 = [x - 1, 60.5, 32.15];
      const p2 = [x + 1, 60.5, 32.15];
      const p3 = [x + 3, 59.0, 32.15];
      localTruss(face, p0, p1, 0.25, 0.12, [0, 0, 1], { flat: true, lod: 2 });
      localTruss(face, p1, p2, 0.25, 0.12, [0, 0, 1], { flat: true, lod: 2 });
      localTruss(face, p2, p3, 0.25, 0.12, [0, 0, 1], { flat: true, lod: 2 });
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addWall(
        Math.min(sx * 18.5, sx * 33.5),
        Math.min(sz * 18.5, sz * 33.5),
        Math.max(sx * 18.5, sx * 33.5),
        Math.max(sz * 18.5, sz * 33.5),
        FACE_Y,
        FACE_Y + 6
      );
    }
  }

  function pavilionWallSegment(face, a, b, c, d) {
    panelBetween(matBronzeGlass, a, b, c, d, null, 1);
    beam(matFrame, a.x, a.y, a.z, b.x, b.y, b.z, 0.12, 0.12, { lod: 2 });
    beam(matFrame, c.x, c.y, c.z, d.x, d.y, d.z, 0.12, 0.12, { lod: 2 });
    beam(matFrame, a.x, a.y, a.z, c.x, c.y, c.z, 0.12, 0.12, { lod: 2 });
    beam(matFrame, b.x, b.y, b.z, d.x, d.y, d.z, 0.12, 0.12, { lod: 2 });
  }

  function pavilionWall(face, side, door, height) {
    const shift = Math.tan(deg(10)) * height;
    if (side === 'inner' || side === 'outer') {
      const n = side === 'inner' ? 14.5 : 30;
      const sign = side === 'inner' ? -1 : 1;
      const ranges = door ? [[-17, -1.2], [1.2, 17]] : [[-17, 17]];
      for (const [x0, x1] of ranges) {
        const a = facePoint(face, x0, FACE_Y, n);
        const b = facePoint(face, x1, FACE_Y, n);
        const c = facePoint(face, x0, FACE_Y + height, n + sign * shift);
        const d = facePoint(face, x1, FACE_Y + height, n + sign * shift);
        pavilionWallSegment(face, a, b, c, d);
        addLocalWall(face, x0, x1, n - 0.075, n + 0.075, FACE_Y, FACE_Y + height);
      }
    } else {
      const x = side === 'left' ? -17 : 17;
      const sign = side === 'left' ? -1 : 1;
      const a = facePoint(face, x, FACE_Y, 14.5);
      const b = facePoint(face, x, FACE_Y, 30);
      const c = facePoint(face, x + sign * shift, FACE_Y + height, 14.5);
      const d = facePoint(face, x + sign * shift, FACE_Y + height, 30);
      pavilionWallSegment(face, a, b, c, d);
      addLocalWall(face, x - 0.075, x + 0.075, 14.5, 30, FACE_Y, FACE_Y + height);
    }
  }

  function chair(face, x, n) {
    localBox(face, [x, 58.05, n], 0.55, 0.08, 0.55, null, 2, matFrame);
    localBox(face, [x, 58.35, n + 0.25], 0.55, 0.55, 0.08, null, 2, matFrame);
    for (const dx of [-0.22, 0.22]) {
      for (const dn of [-0.22, 0.22]) {
        localBeam(face, [x + dx, FACE_Y, n + dn], [x + dx, 58.05, n + dn], 0.06, 0.06, matFrame, 2);
      }
    }
  }

  function table(face, x, n, index) {
    const leg = localPoint(face, [x, 58.0, n]);
    cyl(matFrame, leg.x, leg.y, leg.z, 0.12, 0.8, { lod: 2 });
    const top = localPoint(face, [x, 58.42, n]);
    cyl(matWhite, top.x, top.y, top.z, 1.05, 0.08, { lod: 2 });
    const offsets = [[-1.4, 0], [1.4, 0], [0, -1.4], [0, 1.4]];
    const count = 2 + index % 3;
    for (let i = 0; i < count; i++) chair(face, x + offsets[i][0], n + offsets[i][1]);
    for (const dx of [-0.35, 0.35]) {
      const glass = localPoint(face, [x + dx, 58.55, n]);
      cyl(matGlassFloor, glass.x, glass.y, glass.z, 0.08, 0.18, { lod: 3 });
      const plate = localPoint(face, [x + dx, 58.48, n + 0.35]);
      cyl(matWhite, plate.x, plate.y, plate.z, 0.18, 0.03, { lod: 3 });
    }
    const lamp = localPoint(face, [x, 58.75, n]);
    sph(matWarm, lamp.x, lamp.y, lamp.z, 0.18, 0.18, 0.18, { lod: 3 });
  }

  function bench(face, x, n) {
    localBox(face, [x, 58.05, n], 2.0, 0.08, 0.55, null, 2, matFrame);
    localBox(face, [x, 58.35, n + 0.25], 2.0, 0.55, 0.08, null, 2, matFrame);
    for (const dx of [-0.8, 0.8]) {
      for (const dn of [-0.2, 0.2]) {
        localBeam(face, [x + dx, FACE_Y, n + dn], [x + dx, 58.05, n + dn], 0.07, 0.07, matFrame, 2);
      }
    }
  }

  function pavilion(face, type, label, height) {
    addLocalFloor(face, -17, 17, 14.5, 30, FACE_Y);
    const basis = faceBasis(face);
    orientedLocal(matParquet, 'box', face, [0, FACE_Y + 0.03, 22.25], basis.x, basis.y, basis.n, new THREE.Vector3(34, 0.06, 15.5), null, 0);
    pavilionWall(face, 'inner', type === 'brasserie', height);
    pavilionWall(face, 'outer', true, height);
    pavilionWall(face, 'left', false, height);
    pavilionWall(face, 'right', false, height);
    localBox(face, [0, FACE_Y + height, 22.25], 34, 0.12, 15.5, null, 1, matCeiling);
    orientedLocal(signMaterial(label), 'namePanel', face, [0, FACE_Y + height - 0.8, 30.25], basis.x, basis.y, basis.n, new THREE.Vector3(4, 1, 1), null, 2);
    if (type === 'brasserie') {
      for (const n of [17, 21, 25, 29]) {
        localBox(face, [0, FACE_Y + height - 0.15, n], 20, 0.08, 0.25, null, 2, matWarm);
      }
      let index = 0;
      for (const x of [-14, -9, -4, 4, 9, 14]) {
        for (const n of [17, 21, 25, 29]) {
          table(face, x, n, index++);
        }
      }
      localBox(face, [-8, 58.0, 16.5], 8, 1.0, 1.0, null, 1, matFrame);
      for (let i = 0; i < 8; i++) {
        const p = localPoint(face, [-11.5 + i, 58.8, 16.5]);
        cyl(i % 2 ? matGold : matGlassFloor, p.x, p.y, p.z, 0.08, 0.5, { lod: 2 });
      }
      for (const x of [-12, -7, -2, 3, 8, 13]) {
        const p = localPoint(face, [x, 62.5, 22]);
        sph(matWarm, p.x, p.y, p.z, 0.25, 0.25, 0.25, { lod: 2 });
      }
    } else if (type === 'boutique') {
      localBox(face, [0, 58.0, 16], 8, 1.0, 1.0, null, 1, matFrame);
      for (const x of [-15, 15]) {
        for (const n of [18, 22, 26]) {
          for (let level = 0; level < 3; level++) {
            localBox(face, [x, 58.5 + level * 0.7, n], 0.8, 0.08, 3, null, 2, matFrame);
            for (let j = 0; j < 4; j++) {
              const nn = n - 1.1 + j * 0.7;
              const p = localPoint(face, [x, 58.85 + level * 0.7, nn]);
              if ((level + j) % 3 === 0) cone(matGold, p.x, p.y, p.z, 0.25, 0.6, { lod: 2 });
              else if ((level + j) % 3 === 1) localBox(face, [x, 58.85 + level * 0.7, nn], 0.35, 0.45, 0.12, null, 2, matWhite);
              else cyl(matGreen, p.x, p.y, p.z, 0.16, 0.25, { lod: 2 });
            }
          }
        }
      }
      for (const x of [-10, 10]) {
        orientedLocal(matPhoto, 'namePanel', face, [x, 59.5, 29.8], basis.x, basis.y, basis.n, new THREE.Vector3(3, 2, 1), null, 2);
      }
    } else {
      for (const x of [-12, 0, 12]) {
        orientedLocal(matPhoto, 'namePanel', face, [x, 59.5, 14.7], basis.x, basis.y, basis.n, new THREE.Vector3(3, 2, 1), null, 2);
      }
      for (const x of [-12, 12]) {
        orientedLocal(matPhoto, 'namePanel', face, [x, 59.5, 29.8], basis.x, basis.y, basis.n, new THREE.Vector3(3, 2, 1), null, 2);
      }
      for (const x of [-10, 10]) {
        for (const n of [18, 26]) bench(face, x, n);
      }
    }
  }

  pavilion(0, 'brasserie', 'Brasserie', 6.5);
  pavilion(1, 'boutique', 'Boutique', 5.5);
  pavilion(3, 'exposition', 'Exposition', 6.0);

  const brasserieLight = new THREE.PointLight(0xffb066, 35, 18, 2);
  brasserieLight.position.copy(facePoint(0, 0, 60, 22));
  scene.add(brasserieLight);
  const boutiqueLight = new THREE.PointLight(0xffb066, 35, 18, 2);
  boutiqueLight.position.copy(facePoint(1, 0, 60, 22));
  scene.add(boutiqueLight);
  updates.push(() => {
    brasserieLight.intensity = camera.position.distanceTo(brasserieLight.position) > 150 ? 0 : 35;
    boutiqueLight.intensity = camera.position.distanceTo(boutiqueLight.position) > 150 ? 0 : 35;
  });

  localBox(2, [0, 58.0, 18], 8, 1.0, 1.0, null, 1, matFrame);
  localBox(2, [0, 61.0, 20], 10, 0.12, 4, null, 1, matAwning);
  orientedLocal(matMenu, 'namePanel', 2, [0, 60.0, 20.2], faceBasis(2).x, faceBasis(2).y, faceBasis(2).n, new THREE.Vector3(4, 1.5, 1), null, 2);
  orientedLocal(signMaterial('Snack'), 'namePanel', 2, [0, 62.0, 30.25], faceBasis(2).x, faceBasis(2).y, faceBasis(2).n, new THREE.Vector3(4, 1, 1), null, 2);
  for (const x of [-12, -4, 4, 12]) {
    for (const n of [18, 24]) {
      const top = localPoint(2, [x, 58.4, n]);
      cyl(matWhite, top.x, top.y, top.z, 0.45, 0.08, { lod: 2 });
      const leg = localPoint(2, [x, 58.0, n]);
      cyl(matFrame, leg.x, leg.y, leg.z, 0.08, 0.8, { lod: 2 });
    }
  }
  for (const x of [-12, 12]) {
    for (const n of [18, 26]) {
      const pole = localPoint(2, [x, 58.75, n]);
      cyl(matFrame, pole.x, pole.y, pole.z, 0.06, 2.5, { lod: 2 });
      const canopy = localPoint(2, [x, 60.5, n]);
      cone(matAwning, canopy.x, canopy.y, canopy.z, 1.5, 0.5, { lod: 2 });
    }
  }

  for (let face = 0; face < 4; face++) {
    for (const x of [-12, 12, 24]) {
      bench(face, x, 34.5);
      const foot = localPoint(face, [x, 58.1, 34.7]);
      cyl(matFrame, foot.x, foot.y, foot.z, 0.12, 1.0, { lod: 2 });
      const direction = new THREE.Vector3(0, 0.35, 1).normalize();
      const zAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), direction).normalize();
      orientedLocal(matFrame, 'telescope', face, [x, 58.55, 34.7], [1, 0, 0], direction, zAxis, new THREE.Vector3(1, 1.4, 1), null, 2);
    }
    for (const x of [-24, 24]) {
      const p = localPoint(face, [x, 58.0, 32.5]);
      cyl(matGray, p.x, p.y, p.z, 0.35, 0.8, { lod: 2 });
    }
    orientedLocal(matOrientation, 'namePanel', face, [-6.8, 59.5, 35.0], [-1, 0, 0], [0, 1, 0], [0, 0, -1], new THREE.Vector3(3, 1.2, 1), null, 2);
    for (const x of [-18, 18]) {
      localBox(face, [x, 58.0, 32.5], 1.2, 0.8, 0.8, null, 2, matFrame);
      for (const dx of [-0.35, 0, 0.35]) {
        const p = localPoint(face, [x + dx, 58.65, 32.5]);
        sph(matGreen, p.x, p.y, p.z, 0.35, 0.45, 0.35, { lod: 2 });
      }
    }
  }

  const names = [
    ['SEGUIN', 'LALANDE', 'TRESCA', 'PONCELET', 'BRESSE', 'LAGRANGE', 'BELANGER', 'CUVIER', 'LAPLACE', 'DULONG', 'CHASLES', 'LAVOISIER', 'AMPERE', 'CHEVREUL', 'FLACHAT', 'NAVIER', 'LEGENDRE', 'CHAPTAL'],
    ['JAMIN', 'GAY-LUSSAC', 'FIZEAU', 'SCHNEIDER', 'LE CHATELIER', 'BERTHIER', 'BARRAL', 'DE DION', 'GOUIN', 'JOUSSELIN', 'BROCA', 'BECQUEREL', 'CORIOLIS', 'CAIL', 'TRIGER', 'GIFFARD', 'PERRIER', 'STURM'],
    ['CAUCHY', 'BELGRAND', 'REGNAULT', 'FRESNEL', 'DE PRONY', 'VICAT', 'EBELMEN', 'COULOMB', 'POINSOT', 'FOUCAULT', 'DELAUNAY', 'MORIN', 'HAUY', 'COMBES', 'THENARD', 'ARAGO', 'POISSON', 'MONGE'],
    ['PETIT', 'DAGUERRE', 'WURTZ', 'LE VERRIER', 'PERDONNET', 'DELAMBRE', 'MALUS', 'BREGUET', 'POLONCEAU', 'DUMAS', 'CLAPEYRON', 'BORDA', 'FOURIER', 'BICHAT', 'SAUVAGE', 'PELOUZE', 'CARNOT', 'LAME']
  ];
  const paint = ironColor(52.3, () => 0.5).getStyle();
  for (let face = 0; face < 4; face++) {
    const texture = canvasTex(4096, 128, (ctx, w, h) => {
      ctx.fillStyle = paint;
      ctx.fillRect(0, 0, w, h);
      const cell = w / 18;
      ctx.strokeStyle = 'rgba(216,179,106,0.35)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 18; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, h);
        ctx.stroke();
      }
      ctx.fillStyle = '#d8b36a';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 18; i++) ctx.fillText(names[face][i], (i + 0.5) * cell, h / 2, cell - 18);
    });
    const material = mat({ map: texture, roughness: 0.65, side: THREE.DoubleSide });
    const basis = faceBasis(face);
    orientedLocal(material, 'namePanel', face, [0, 52.3, 35.12], [1, 0, 0], [0, 1, 0], [0, 0, 1], new THREE.Vector3(69.8, 2.2, 1), null, 1);
  }

  window.__floor1InstanceCount = instanceRecords.length - floorStart;
  window.__floor1TotalInstances = instanceRecords.length;
}
