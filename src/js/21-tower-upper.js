{
  const upperRandom = rng(202604);
  const upperStart = instanceRecords.length;
  const Y = new THREE.Vector3(0, 1, 0);
  const deg = THREE.MathUtils.degToRad;
  regGeo('torus', new THREE.TorusGeometry(0.95, 0.055, 4, 16));
  regGeo('octagon', new THREE.CylinderGeometry(0.5, 0.5, 1, 8));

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
    return {
      x: faceVector(face, 1, 0, 0),
      y: Y.clone(),
      n: faceVector(face, 0, 0, 1)
    };
  }

  function localBeam(face, a, b, width, height, material = matIron, lod = 0) {
    const pa = localPoint(face, a);
    const pb = localPoint(face, b);
    const color = ironColor((a[1] + b[1]) * 0.5, upperRandom);
    beam(material, pa.x, pa.y, pa.z, pb.x, pb.y, pb.z, width, height, { color, lod });
  }

  function localTruss(face, a, b, width, prof, normal = [0, 0, 1], options = {}) {
    const material = options.material || matIron;
    const n = localVector(face, normal);
    truss(material, localPoint(face, a).toArray(), localPoint(face, b).toArray(), width, prof, n.toArray(), {
      random: upperRandom,
      flat: options.flat === true,
      lod: options.lod ?? 0,
      c: options.c ?? 0.12
    });
  }

  function localBox(face, center, sx, sy, sz, color, lod = 0, material = matIron) {
    const basis = faceBasis(face);
    frameBox(material, localPoint(face, center), basis.x, basis.y, basis.n, sx, sy, sz, color, lod);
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

  function planeFrame(y, nFunction) {
    const slope = (nFunction(y + 0.01) - nFunction(y - 0.01)) / 0.02;
    return {
      x: new THREE.Vector3(1, 0, 0),
      y: new THREE.Vector3(0, 1, slope).normalize(),
      n: new THREE.Vector3(0, -slope, 1).normalize()
    };
  }

  function diagonalIntersection(a, d, b, c) {
    const r = d.clone().sub(a);
    const s = c.clone().sub(b);
    const w = b.clone().sub(a);
    const aa = r.dot(r);
    const bb = r.dot(s);
    const cc = s.dot(s);
    const dd = r.dot(w);
    const ee = s.dot(w);
    const denominator = aa * cc - bb * bb;
    if (Math.abs(denominator) < 1e-8) return a.clone().add(d).add(b).add(c).multiplyScalar(0.25);
    const t = (cc * dd - bb * ee) / denominator;
    const u = (bb * dd - aa * ee) / denominator;
    const p = a.clone().addScaledVector(r, t);
    const q = b.clone().addScaledVector(s, u);
    return p.add(q).multiplyScalar(0.5);
  }

  function panelGusset(face, bottomLeft, bottomRight, topLeft, topRight, lod = 1) {
    const a = localPoint(face, bottomLeft);
    const b = localPoint(face, bottomRight);
    const c = localPoint(face, topLeft);
    const d = localPoint(face, topRight);
    const center = diagonalIntersection(a, d, b, c);
    const edge = b.clone().sub(a).normalize();
    const rising = c.clone().sub(a).add(d.clone().sub(b)).multiplyScalar(0.5);
    rising.addScaledVector(edge, -rising.dot(edge)).normalize();
    const normal = new THREE.Vector3().crossVectors(edge, rising).normalize();
    frameBox(matIron, center, edge, rising, normal, 0.8, 0.8, 0.06, ironColor(center.y, upperRandom), lod);
  }

  function archPoint(radius, angle, offset = 0) {
    const x = radius * Math.cos(angle);
    const y = 2 + radius * Math.sin(angle);
    return [x, y, towerW(y) + 0.35 + offset];
  }

  function archBand(face, radius, a0, a1, offset, lod) {
    const p0 = archPoint(radius, a0, offset);
    const p1 = archPoint(radius, a1, offset);
    const center = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5];
    const direction = new THREE.Vector3(...p1).sub(new THREE.Vector3(...p0)).normalize();
    const normal = planeFrame(center[1], towerW).n;
    const radial = new THREE.Vector3().crossVectors(direction, normal).normalize();
    const length = new THREE.Vector3(...p1).distanceTo(new THREE.Vector3(...p0));
    frameBox(
      matIron,
      localPoint(face, center),
      localVector(face, radial),
      localVector(face, direction),
      localVector(face, normal),
      0.62,
      length + 0.12,
      1.3,
      ironColor(center[1], upperRandom),
      lod
    );
  }

  function buildArch(face, offset, rings, lod) {
    const start = deg(4);
    const end = deg(176);
    const segments = 44;
    for (let i = 0; i < segments; i++) {
      const a0 = start + (end - start) * i / segments;
      const a1 = start + (end - start) * (i + 1) / segments;
      const mid = (a0 + a1) * 0.5;
      archBand(face, 37, a0, a1, offset, lod);
      archBand(face, 40.4, a0, a1, offset, lod);
      localBeam(face, archPoint(37, mid, offset), archPoint(40.4, mid, offset), 0.22, 0.22, matIron, lod);
      const i0 = archPoint(37, a0, offset);
      const o0 = archPoint(40.4, a0, offset);
      const i1 = archPoint(37, a1, offset);
      const o1 = archPoint(40.4, a1, offset);
      const normal = planeFrame((i0[1] + o1[1]) * 0.5, towerW).n;
      localTruss(face, i0, o1, 0.35, 0.18, normal, { flat: true, lod: 1 });
      localTruss(face, o0, i1, 0.35, 0.18, normal, { flat: true, lod: 1 });
      if (rings) {
        const center = archPoint(38.7, mid, offset);
        const frame = planeFrame(center[1], towerW);
        const ringCenter = [
          center[0] + frame.n.x * 0.5,
          center[1] + frame.n.y * 0.5,
          center[2] + frame.n.z * 0.5
        ];
        orientedLocal(
          matIron,
          'torus',
          face,
          ringCenter,
          frame.x,
          frame.y,
          frame.n,
          new THREE.Vector3(1, 1, 1),
          ironColor(center[1], upperRandom),
          1
        );
      }
    }
  }

  function horizontalBeam(face, interior) {
    const y0 = 45;
    const y1 = 50.5;
    const half = Math.max(1, towerI(y0) - 0.2);
    const nFunction = interior ? towerI : towerW;
    const offset = interior ? 0 : 0.35;
    const point = (x, y) => [x, y, nFunction(y) + offset];
    const lod = interior ? 1 : 0;
    for (const y of [y0, y1]) {
      const frame = planeFrame(y, nFunction);
      orientedLocal(
        matIron,
        'box',
        face,
        point(0, y),
        frame.x,
        frame.y,
        frame.n,
        new THREE.Vector3(2 * half, 0.35, 0.9),
        ironColor(y, upperRandom),
        lod
      );
    }
    const bays = 12;
    const step = 2 * half / bays;
    for (let i = 0; i <= bays; i++) {
      const x = -half + i * step;
      localBeam(face, point(x, y0), point(x, y1), 0.25, 0.25, matIron, lod);
    }
    const normal = planeFrame((y0 + y1) * 0.5, nFunction).n;
    for (let i = 0; i < bays; i++) {
      const x0 = -half + i * step;
      const x1 = x0 + step;
      if (interior) {
        localTruss(face, point(x0, y0), point(x1, y1), 0.35, 0.18, normal, { flat: true, lod: 1 });
      } else {
        localTruss(face, point(x0, y0), point(x1, y1), 0.35, 0.18, normal, { flat: false, lod: 0 });
        localTruss(face, point(x0, y1), point(x1, y0), 0.35, 0.18, normal, { flat: false, lod: 0 });
      }
    }
  }

  function tympan(face) {
    const yTop = 45;
    const maxX = Math.min(towerI(yTop) - 0.25, 40.4 - 0.25);
    const xs = [];
    for (let x = -maxX; x <= maxX + 1e-6; x += 2.4) xs.push(x);
    if (xs[xs.length - 1] < maxX - 0.1) xs.push(maxX);
    const point = (x, y) => [x, y, towerW(y) + 0.35];
    const archY = x => 2 + Math.sqrt(Math.max(0, 40.4 * 40.4 - x * x));
    for (const x of xs) {
      localBeam(face, point(x, archY(x)), point(x, yTop), 0.22, 0.22, matIron, 1);
    }
    for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i];
      const x1 = xs[i + 1];
      const y0 = archY(x0);
      const y1 = archY(x1);
      if (Math.min(yTop - y0, yTop - y1) < 0.2) continue;
      const normal = planeFrame((y0 + y1) * 0.5, towerW).n;
      localTruss(face, point(x0, y0), point(x1, yTop), 0.35, 0.18, normal, { flat: true, lod: 1 });
      localTruss(face, point(x0, yTop), point(x1, y1), 0.35, 0.18, normal, { flat: true, lod: 1 });
    }
  }

  function frise() {
    const y0 = 51.2;
    const y1 = 53.4;
    const half = 34.9;
    const color = ironColor((y0 + y1) * 0.5, upperRandom).multiplyScalar(1.18);
    for (let face = 0; face < 4; face++) {
      localBox(face, [0, (y0 + y1) * 0.5, half], 2 * half, y1 - y0, 0.35, color, 0);
      for (const y of [y0, y1]) {
        localBox(face, [0, y, 35.35], 2 * 35.35, 0.12, 0.5, color, 1);
      }
      for (let x = -half; x <= half + 1e-6; x += 3) {
        const startN = Math.abs(x) <= towerI(y0) ? towerI(y0) : towerW(y0);
        const p0 = [x, y0, startN];
        const p1 = [x, y0 + 0.55, THREE.MathUtils.lerp(startN, 35.35, 0.35)];
        const p2 = [x, y0 + 1.25, THREE.MathUtils.lerp(startN, 35.35, 0.72)];
        const p3 = [x, y1, 35.35];
        localBeam(face, p0, p1, 0.22, 0.22, matIron, 1);
        localBeam(face, p1, p2, 0.22, 0.22, matIron, 1);
        localBeam(face, p2, p3, 0.22, 0.22, matIron, 1);
      }
    }
  }

  for (let face = 0; face < 4; face++) {
    buildArch(face, 0, true, 0);
    buildArch(face, -1.6, false, 1);
    for (let i = 0; i <= 44; i += 4) {
      const angle = deg(4) + deg(172) * i / 44;
      localBeam(face, archPoint(38.7, angle, 0), archPoint(38.7, angle, -1.6), 0.18, 0.18, matIron, 1);
    }
    horizontalBeam(face, false);
    horizontalBeam(face, true);
    tympan(face);
  }
  frise();

  const columnLevels = [116];
  let columnY = 116;
  while (columnY < 276 - 1e-6) {
    const t = THREE.MathUtils.clamp((columnY - 116) / 160, 0, 1);
    const step = THREE.MathUtils.lerp(9.5, 5, t);
    columnY = Math.min(276, columnY + step);
    columnLevels.push(columnY);
  }
  const columnWidth = y => THREE.MathUtils.lerp(0.95, 0.6, THREE.MathUtils.clamp((y - 116) / 160, 0, 1));
  const columnSize = y => THREE.MathUtils.lerp(1.0, 0.65, THREE.MathUtils.clamp((y - 116) / 160, 0, 1));
  const columnPoint = (face, x, y) => [x, y, towerW(y)];

  for (let i = 0; i < columnLevels.length - 1; i++) {
    const y0 = columnLevels[i];
    const y1 = columnLevels[i + 1];
    const mid = (y0 + y1) * 0.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const a = new THREE.Vector3(sx * towerW(y0), y0, sz * towerW(y0));
        const b = new THREE.Vector3(sx * towerW(y1), y1, sz * towerW(y1));
        const size = columnSize(mid);
        beam(matIron, a.x, a.y, a.z, b.x, b.y, b.z, size, size, { color: ironColor(mid, upperRandom), lod: 0 });
      }
    }
  }

  for (let i = 0; i < columnLevels.length; i++) {
    const y = columnLevels[i];
    const width = columnWidth(y);
    const normal = planeFrame(y, towerW).n;
    for (let face = 0; face < 4; face++) {
      localTruss(face, columnPoint(face, -towerW(y), y), columnPoint(face, towerW(y), y), width, width / 2, normal, { flat: false, lod: 0 });
    }
  }

  for (let i = 0; i < columnLevels.length - 1; i++) {
    const y0 = columnLevels[i];
    const y1 = columnLevels[i + 1];
    const mid = (y0 + y1) * 0.5;
    const width = columnWidth(mid);
    const normal = planeFrame(mid, towerW).n;
    const innerActive = towerI(mid) > 0.4;
    for (let face = 0; face < 4; face++) {
      const ol0 = columnPoint(face, -towerW(y0), y0);
      const or0 = columnPoint(face, towerW(y0), y0);
      const ol1 = columnPoint(face, -towerW(y1), y1);
      const or1 = columnPoint(face, towerW(y1), y1);
      if (innerActive) {
        const il0 = columnPoint(face, -towerI(y0), y0);
        const ir0 = columnPoint(face, towerI(y0), y0);
        const il1 = columnPoint(face, -towerI(y1), y1);
        const ir1 = columnPoint(face, towerI(y1), y1);
        localBeam(face, il0, il1, 0.35, 0.35, matIron, 0);
        localBeam(face, ir0, ir1, 0.35, 0.35, matIron, 0);
        localTruss(face, ol0, il1, width, width / 2, normal, { flat: false, lod: 0 });
        localTruss(face, il0, ol1, width, width / 2, normal, { flat: false, lod: 0 });
        localTruss(face, ir0, or1, width, width / 2, normal, { flat: false, lod: 0 });
        localTruss(face, or0, ir1, width, width / 2, normal, { flat: false, lod: 0 });
        localTruss(face, il0, ir1, 0.35, 0.18, normal, { flat: true, lod: 1 });
        localTruss(face, ir0, il1, 0.35, 0.18, normal, { flat: true, lod: 1 });
        panelGusset(face, ol0, il0, ol1, il1, 1);
        panelGusset(face, ir0, or0, ir1, or1, 1);
        panelGusset(face, il0, ir0, il1, ir1, 1);
      } else {
        localTruss(face, ol0, or1, width, width / 2, normal, { flat: false, lod: 0 });
        localTruss(face, or0, ol1, width, width / 2, normal, { flat: false, lod: 0 });
        localTruss(face, columnPoint(face, -towerW(mid), mid), columnPoint(face, towerW(mid), mid), 0.35, 0.18, normal, { flat: true, lod: 1 });
        panelGusset(face, ol0, or0, ol1, or1, 1);
      }
    }
  }

  for (let i = 1; i < columnLevels.length - 1; i += 2) {
    const y = columnLevels[i];
    const w = towerW(y);
    const points = [
      new THREE.Vector3(w, y, w),
      new THREE.Vector3(-w, y, w),
      new THREE.Vector3(-w, y, -w),
      new THREE.Vector3(w, y, -w)
    ];
    for (let diagonal = 0; diagonal < 2; diagonal++) {
      truss(matIron, points[diagonal].toArray(), points[diagonal + 2].toArray(), columnWidth(y), columnWidth(y) / 2, Y.toArray(), {
        random: upperRandom,
        flat: true,
        lod: 1
      });
    }
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam(matIron, sx * 1.9, 116, sz * 1.9, sx * 1.9, 276, sz * 1.9, 0.12, 0.12, {
        color: ironColor(196, upperRandom),
        lod: 1
      });
    }
  }
  for (let y = 116; y <= 276; y += 5) {
    const points = [
      new THREE.Vector3(1.9, y, 1.9),
      new THREE.Vector3(-1.9, y, 1.9),
      new THREE.Vector3(-1.9, y, -1.9),
      new THREE.Vector3(1.9, y, -1.9)
    ];
    for (let side = 0; side < 4; side++) {
      const a = points[side];
      const b = points[(side + 1) % 4];
      beam(matIron, a.x, a.y, a.z, b.x, b.y, b.z, 0.1, 0.1, { color: ironColor(y, upperRandom), lod: 1 });
    }
  }

  const platformY = 196;
  const platformHalf = 10.2;
  box(matIron, 0, platformY - 0.25, 0, 2 * platformHalf, 0.5, 2 * platformHalf, {
    color: ironColor(platformY, upperRandom),
    lod: 0
  });
  addFloor(-platformHalf, -platformHalf, platformHalf, platformHalf, platformY);
  for (let face = 0; face < 4; face++) {
    localBox(face, [0, platformY + 1.1, platformHalf], 2 * platformHalf, 0.12, 0.12, ironColor(platformY + 1.1, upperRandom), 1);
    for (const x of [-platformHalf, 0, platformHalf]) {
      localBeam(face, [x, platformY, platformHalf], [x, platformY + 1.1, platformHalf], 0.1, 0.1, matIron, 1);
    }
    for (const x of [-platformHalf * 0.5, platformHalf * 0.5]) {
      localBeam(face, [x, platformY - 0.8, towerW(platformY - 0.8)], [x, platformY, platformHalf], 0.25, 0.25, matIron, 1);
    }
  }

  for (let face = 0; face < 4; face++) {
    for (let i = 0; i < 4; i++) {
      const startX = (i - 1.5) * 1.2;
      const endX = (i - 1.5) * 4.1;
      const p0 = [startX, 268, towerW(268)];
      const p1 = [THREE.MathUtils.lerp(startX, endX, 0.35), 271.2, THREE.MathUtils.lerp(towerW(268), 8.2, 0.35)];
      const p2 = [THREE.MathUtils.lerp(startX, endX, 0.7), 273.8, THREE.MathUtils.lerp(towerW(268), 8.2, 0.7)];
      const p3 = [endX, 275.6, 8.2];
      localBeam(face, p0, p1, 0.25, 0.25, matIron, 0);
      localBeam(face, p1, p2, 0.25, 0.25, matIron, 0);
      localBeam(face, p2, p3, 0.25, 0.25, matIron, 0);
    }
  }
  orientedLocal(
    matIron,
    'octagon',
    0,
    [0, 275.85, 0],
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    new THREE.Vector3(16.4, 0.5, 16.4),
    ironColor(276.1, upperRandom),
    0
  );
  addFloor(-8.2, -8.2, 8.2, 8.2, 276.1);
  orientedLocal(
    matIron,
    'octagon',
    0,
    [0, 279.75, 0],
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    new THREE.Vector3(12.8, 0.5, 12.8),
    ironColor(280, upperRandom),
    0
  );
  addFloor(-6.4, -6.4, 6.4, 6.4, 280);
  orientedLocal(
    matIron,
    'octagon',
    0,
    [0, 277.85, 0],
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    new THREE.Vector3(8.8, 3.5, 8.8),
    ironColor(277.85, upperRandom),
    0
  );
  addWall(-4.4, 4.2, 4.4, 4.6, 276.1, 279.6);
  addWall(-4.4, -4.6, 4.4, -4.2, 276.1, 279.6);
  addWall(4.2, -4.4, 4.6, 4.4, 276.1, 279.6);
  addWall(-4.6, -4.4, -4.2, 4.4, 276.1, 279.6);

  for (let face = 0; face < 4; face++) {
    for (let i = 0; i < 12; i++) {
      const x0 = -6.4 + 12.8 * i / 12;
      const x1 = -6.4 + 12.8 * (i + 1) / 12;
      const y0 = 280 + 14 * (1 - (x0 / 6.4) ** 2);
      const y1 = 280 + 14 * (1 - (x1 / 6.4) ** 2);
      localTruss(face, [x0, y0, 0], [x1, y1, 0], 0.35, 0.18, [0, 0, 1], { flat: true, lod: 1 });
    }
  }
  cyl(matIron, 0, 294, 0, 1.7, 0.25, { color: ironColor(294, upperRandom), lod: 1 });

  const matGlass = mat({
    color: 0xfff1d0,
    roughness: 0.25,
    metalness: 0,
    emissive: 0xffddaa,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.55
  });
  matGlass.userData.noShadow = true;
  cyl(matGlass, 0, 295.5, 0, 1.4, 3, {});

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam(matIron, sx * 0.7, 294, sz * 0.7, sx * 0.7, 308, sz * 0.7, 0.12, 0.12, {
        color: ironColor(301, upperRandom),
        lod: 1
      });
    }
  }
  for (let y = 294; y <= 308; y += 2) {
    const points = [
      new THREE.Vector3(0.7, y, 0.7),
      new THREE.Vector3(-0.7, y, 0.7),
      new THREE.Vector3(-0.7, y, -0.7),
      new THREE.Vector3(0.7, y, -0.7)
    ];
    for (let side = 0; side < 4; side++) {
      const a = points[side];
      const b = points[(side + 1) % 4];
      beam(matIron, a.x, a.y, a.z, b.x, b.y, b.z, 0.1, 0.1, { color: ironColor(y, upperRandom), lod: 1 });
    }
  }
  for (let face = 0; face < 4; face++) {
    for (let y = 294; y < 308; y += 2) {
      localTruss(face, [-0.7, y, 0.7], [0.7, y + 2, 0.7], 0.18, 0.1, [0, 0, 1], { flat: true, lod: 1 });
      localTruss(face, [0.7, y, 0.7], [-0.7, y + 2, 0.7], 0.18, 0.1, [0, 0, 1], { flat: true, lod: 1 });
    }
  }

  const matWhite = mat({ color: 0xd8d8d8, roughness: 0.7 });
  const matGray = mat({ color: 0x888888, roughness: 0.65 });
  cyl(matWhite, 0, 310, 0, 0.55, 4, {});
  cyl(matGray, 0, 314, 0, 0.55, 4, {});
  cyl(matWhite, 0, 318, 0, 0.55, 4, {});
  cyl(matGray, 0, 325, 0, 0.18, 10, {});

  const matPanel = mat({ color: 0xd8d8d8, roughness: 0.6, metalness: 0.1 });
  for (let face = 0; face < 4; face++) {
    for (const y of [298, 301, 304]) {
      localBox(face, [0, y, 1.0], 1.2, 2.0, 0.12, null, 1, matPanel);
    }
    for (const y of [281, 291]) {
      const basis = faceBasis(face);
      orientedLocal(
        matPanel,
        'sphere',
        face,
        [0, y, 1.0],
        basis.x,
        basis.y,
        basis.n,
        new THREE.Vector3(1.6, 0.7, 0.35),
        null,
        1
      );
      const start = facePoint(face, 0, y, 1.0);
      const end = facePoint(face, 0, y + 2.5, 2.0);
      beam(matGray, start.x, start.y, start.z, end.x, end.y, end.z, 0.035, 0.035, { lod: 1 });
    }
  }

  const matBeacon = mat({ color: 0xff2200, emissive: 0xff2200, emissiveIntensity: 1, roughness: 0.4 });
  matBeacon.userData.noShadow = true;
  sph(matBeacon, 0, 330.4, 0, 0.25, 0.25, 0.25, {});
  updates.push(t => {
    matBeacon.emissiveIntensity = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.2));
  });

  window.__upperInstanceCount = instanceRecords.length - upperStart;
  window.__upperTotalInstances = instanceRecords.length;
}
