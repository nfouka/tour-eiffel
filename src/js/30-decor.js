// Outils communs aux décors de Paris : pièces fusionnées, arbres, bancs, lampadaires, voitures, promeneurs.
const decor = {};
{
  const time = { value: 0 };
  updates.push(t => { time.value = t; });
  const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  // parts : [géométrie, couleur, matrice] ; une seule géométrie colorée par sommet.
  function fuse(parts) {
    return mergeGeometries(parts.map(([geometry, color, matrix]) => {
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      if (matrix) g.applyMatrix4(matrix);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      const c = new THREE.Color(color), n = g.attributes.position.count, data = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(data, 3));
      return g;
    }));
  }
  const B = new THREE.BoxGeometry(1, 1, 1), C = new THREE.CylinderGeometry(0.5, 0.5, 1, 6), S = new THREE.SphereGeometry(0.5, 7, 5);
  const paint = mat({ vertexColors: true, roughness: 0.75 });
  const glow = mat({ color: 0xffe2b0, emissive: 0xffb868, emissiveIntensity: 3, roughness: 1 });
  glow.userData.noShadow = true;

  // Promeneurs : la couleur d'instance ne teinte que le vêtement (blanc), pas la peau ni les cheveux.
  const people = mat({ vertexColors: true, roughness: 0.85 });
  addCompile(people, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if (min(color.r, min(color.g, color.b)) < 0.99) vColor.rgb = color.rgb;
      #endif`);
  }, 'peau');

  // Arbres : grappes de feuilles découpées, agitées par le vent. Le coin opaque de l'image sert aux troncs.
  const leafTexture = canvasTex(256, 256, (ctx, w, h) => {
    const random = rng(303);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 270; i++) {
      const a = random() * 6.283, r = Math.sqrt(random()) * 90, k = 135 + random() * 120;
      ctx.save(); ctx.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); ctx.rotate(random() * 6.283);
      ctx.fillStyle = `rgb(${k},${k},${k * 0.9})`; ctx.beginPath(); ctx.ellipse(0, 0, 13 + random() * 6, 6 + random() * 4, 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 240, 16, 16);
  });
  const leaves = mat({ vertexColors: true, map: leafTexture, alphaTest: 0.4, roughness: 0.95, side: THREE.DoubleSide });
  addCompile(leaves, shader => {
    shader.uniforms.uWind = time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float windPhase = uWind * 1.3 + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
        transformed.x += (sin(windPhase) + 0.4 * sin(windPhase * 2.7 + position.y * 9.0)) * 0.018 * max(position.y - 0.3, 0.0);
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  }, 'vent');
  function tree(seed, rx, ry, cy, count) {
    const random = rng(seed), wood = (a, b, h, matrix) => {
      const g = new THREE.CylinderGeometry(a, b, h, 5), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.03, 0.03);
      return [g, 0x4b4035, matrix];
    };
    const parts = [wood(0.014, 0.026, 0.5, M4(0, 0.25, 0))];
    for (let i = 0; i < 3; i++) parts.push(wood(0.006, 0.012, 0.3, M4(Math.cos(i * 2.1) * 0.07, 0.5, Math.sin(i * 2.1) * 0.07, 1, 1, 1, Math.sin(i * 2.1) * 0.5, 0, -Math.cos(i * 2.1) * 0.5)));
    for (let i = 0; i < count; i++) {
      const u = random() * 2 - 1, a = i * 2.39996, r = 0.4 + 0.45 * Math.sqrt(random()), q = Math.sqrt(1 - u * u);
      const x = Math.cos(a) * q * rx * r, y = cy + u * ry * r, z = Math.sin(a) * q * rx * r, size = 0.23 + random() * 0.1;
      const g = new THREE.PlaneGeometry(size, size), uv = g.attributes.uv;
      // on évite le coin opaque réservé aux troncs, qui dessinait des carrés flottants
      for (let k = 0; k < 4; k++) uv.setXY(k, 0.07 + 0.93 * uv.getX(k), 0.07 + 0.93 * uv.getY(k));
      g.applyMatrix4(M4(x, y, z, 1, 1, 1, (random() - 0.5) * 1.8, random() * 6.283, random() * 6.283));
      const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
      for (let k = 0; k < 4; k++) { v.set(p.getX(k) / rx, (p.getY(k) - cy) / ry + 0.25, p.getZ(k) / rx).normalize(); n.setXYZ(k, v.x, v.y, v.z); }
      parts.push([g, new THREE.Color(0x66803c).multiplyScalar(0.45 + 0.4 * r + 0.25 * u), null]);
    }
    return fuse(parts);
  }
  regGeo('arbre0', tree(11, 0.31, 0.33, 0.66, 62));
  regGeo('arbre1', tree(12, 0.25, 0.36, 0.63, 56));

  regGeo('globe', new THREE.SphereGeometry(0.5, 7, 5)); regGeo('fleur', new THREE.IcosahedronGeometry(0.5, 0));
  const bench = [];
  for (let i = 0; i < 4; i++) bench.push([B, 0x3f5a3c, M4(0, 0.45, -0.18 + i * 0.12, 1.9, 0.035, 0.09)]);
  for (let i = 0; i < 3; i++) bench.push([B, 0x3f5a3c, M4(0, 0.6 + i * 0.13, -0.26 - i * 0.03, 1.9, 0.09, 0.03)]);
  for (const x of [-0.8, 0.8]) bench.push([B, 0x23282a, M4(x, 0.22, 0, 0.05, 0.44, 0.42)], [B, 0x23282a, M4(x, 0.68, -0.31, 0.05, 0.5, 0.04)]);
  regGeo('banc', fuse(bench));
  regGeo('mat', fuse([[C, 0x26302c, M4(0, 0.35, 0, 0.42, 0.7, 0.42)], [C, 0x26302c, M4(0, 2.4, 0, 0.13, 3.8, 0.13)], [C, 0x26302c, M4(0, 4.25, 0, 0.36, 0.1, 0.36)], [C, 0x26302c, M4(0, 4.86, 0, 0.3, 0.12, 0.3)]]));
  const car = [[B, 0xffffff, M4(0, 0.62, 0, 1.76, 0.56, 4.2)], [B, 0x14181c, M4(0, 1.1, -0.15, 1.5, 0.5, 2.1)], [B, 0xffffff, M4(0, 1.37, -0.15, 1.42, 0.06, 1.8)],
    [B, 0xfff0d0, M4(0, 0.68, 2.11, 1.5, 0.14, 0.02)], [B, 0xa01010, M4(0, 0.72, -2.11, 1.5, 0.12, 0.02)]];
  for (const x of [-0.8, 0.8]) for (const z of [-1.3, 1.3]) car.push([C, 0x101010, M4(x, 0.33, z, 0.66, 0.24, 0.66, 0, 0, Math.PI / 2)]);
  regGeo('auto', fuse(car));
  // Promeneurs : buste effilé, épaules rondes, membres fins.
  const head = new THREE.SphereGeometry(0.5, 8, 6), torso = new THREE.CylinderGeometry(0.5, 0.36, 1, 8), limb = new THREE.CylinderGeometry(0.5, 0.36, 1, 5, 1, true), skin = 0xb99a86;
  const bust = (y, high) => [[torso, 0xffffff, M4(0, y, 0, 0.4, high, 0.23)], [head, 0xffffff, M4(0, y + high / 2, 0, 0.4, 0.14, 0.23)],
    [limb, skin, M4(0, y + high / 2 + 0.08, 0, 0.09, 0.1, 0.09)], [head, skin, M4(0, y + high / 2 + 0.21, 0, 0.19, 0.24, 0.2)], [head, 0x3a2c22, M4(0, y + high / 2 + 0.26, -0.02, 0.21, 0.18, 0.22)]];
  const standing = bust(1.17, 0.56);
  for (const s of [-1, 1]) standing.push([limb, 0x2b3140, M4(s * 0.09, 0.47, s * 0.07, 0.15, 0.9, 0.15, -s * 0.16)], [limb, 0xffffff, M4(s * 0.23, 1.14, s * -0.04, 0.095, 0.6, 0.095, s * 0.14, 0, s * 0.09)]);
  regGeo('debout', fuse(standing));
  const sitting = bust(0.4, 0.54);
  for (const s of [-1, 1]) sitting.push([limb, 0x2b3140, M4(s * 0.11, 0.13, 0.26, 0.15, 0.52, 0.15, -Math.PI / 2)], [limb, 0x2b3140, M4(s * 0.12, 0.09, 0.56, 0.12, 0.38, 0.12, Math.PI / 2 + 0.5)],
    [limb, 0xffffff, M4(s * 0.23, 0.42, 0.05, 0.09, 0.48, 0.09, -0.4)]);
  regGeo('assis', fuse(sitting));

  const put = (name, material, x, y, z, s = 1, ry = 0, color = null, lod = 0) => inst(name, material, M4(x, y, z, s, s, s, 0, ry), color, lod);
  Object.assign(decor, { time, M4, fuse, B, C, S, paint, glow, leaves, put });
  decor.arbre = (x, z, h, random, y = 0) => put(random() < 0.5 ? 'arbre0' : 'arbre1', leaves, x, y, z, h, random() * 6.28, new THREE.Color().setHSL(0.24 - random() * 0.09, 0.12, 0.72 + random() * 0.2));
  decor.banc = (x, z, ry, y = 0) => put('banc', paint, x, y, z, 1, ry, null, 2);
  decor.lampe = (x, z, y = 0) => { put('mat', paint, x, y, z, 1, 0, null, 1); inst('globe', glow, M4(x, y + 4.58, z, 0.4, 0.5, 0.4)); };
  const carColors = [0x1b1d20, 0xd8d8d6, 0x8f9498, 0x3a4148, 0x7a1d1d, 0x22395c, 0xf0efe8];
  decor.auto = (x, z, ry, random, y = 0) => put('auto', paint, x, y, z, 1, ry, carColors[(random() * carColors.length) | 0], 1);
  const clothes = [0xb8433a, 0x3d5f8c, 0xe5e0d2, 0x2f3338, 0xc79a3d, 0x5d7d52, 0x8a5a78, 0xd9d9dc];
  decor.passant = (x, z, random, assis = false, y = 0) => put(assis ? 'assis' : 'debout', people, x, y, z, 0.93 + random() * 0.14, random() * 6.28, clothes[(random() * clothes.length) | 0], 2);
  decor.grain = (color, spread, seed) => canvasTex(256, 256, (ctx, w, h) => {
    const random = rng(seed), base = new THREE.Color(color), image = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const k = 255 * (1 + (random() - 0.5) * spread), c = base.clone().convertLinearToSRGB();
      image.data.set([c.r * k, c.g * k, c.b * k, 255], i * 4);
    }
    ctx.putImageData(image, 0, 0);
  });
}
