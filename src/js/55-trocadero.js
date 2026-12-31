// Trocadéro : jardins, fontaines de Varsovie (jets animés), terrasse et palais de Chaillot.
{
  const { M4, paint } = decor, random = rng(6001), CZ = -470, H = 8;
  const grass = decor.grain(0x616d3b, 0.5, 61); grass.repeat.set(12, 24);
  const lawn = mat({ map: grass, roughness: 1 }), stone = mat({ color: 0xd9cbad, roughness: 0.88 }), path = mat({ color: 0xb8a98c, roughness: 1 }), gold = mat({ color: 0xc99a3a, metalness: 0.85, roughness: 0.3 });
  lawn.userData.noCastShadow = path.userData.noCastShadow = true;
  path.userData.renderOrder = 1;
  box(path, 0, 0.05, -430, 330, 0.1, 200);

  // Grand bassin et ses jets : gerbes verticales et canons tournés vers la Seine.
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(38, 150).rotateX(-Math.PI / 2), eauMaterial(3, 12, 0x3a6066, 0.6));
  pool.position.set(0, 0.55, -425); scene.add(pool);
  for (const s of [-1, 1]) { box(stone, s * 19.6, 0.5, -425, 1.2, 1, 152.4); box(stone, 0, 0.5, -425 + s * 75.6, 40.4, 1, 1.2); }
  addWall(-20.2, -501.2, 20.2, -348.8, 0, 1.2);
  const jets = [];
  for (let i = 0; i < 20; i++) jets.push([(i % 10 - 4.5) * 2.6, 1.5, -496 + (i > 9 ? 4 : 0), 0, 13, 15]);
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) jets.push([s * 14.5, 0.6, -474 + i * 10.5, -s * 1.2, 11, 0]);
  for (let i = 0; i < 8; i++) jets.push([0, 0.6, -462 + i * 13, 0, 15.5, 0]);
  const PER = 130, n = jets.length * PER, start = new Float32Array(n * 3), speed = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = jets[(i / PER) | 0], k = 0.94 + random() * 0.12;
    start.set(j.slice(0, 3), i * 3);
    speed.set([j[3] * k + (random() - 0.5) * 0.7, j[4] * k, j[5] * k + (random() - 0.5) * 0.7], i * 3); seed[i] = random();
  }
  const spray = new THREE.BufferGeometry();
  spray.setAttribute('position', new THREE.BufferAttribute(start, 3)); spray.setAttribute('speed', new THREE.BufferAttribute(speed, 3)); spray.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const points = new THREE.Points(spray, new THREE.ShaderMaterial({
    uniforms: { uTime: decor.time }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 speed; attribute float seed; uniform float uTime; varying float vA;
      void main() { float life = speed.y / 4.905, t = fract(uTime / life + seed) * life;
        vec4 mv = modelViewMatrix * vec4(position + speed * t - vec3(0.0, 4.905 * t * t, 0.0), 1.0);
        vA = 0.55 - 0.3 * t / life; gl_PointSize = clamp((0.16 + 0.22 * t) * 700.0 / -mv.z, 1.0, 26.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(1.0, 0.86, 0.74) * 0.9, vA * smoothstep(0.5, 0.1, d)); }`
  }));
  points.frustumCulled = false; points.layers.set(1); scene.add(points);

  for (const s of [-1, 1]) {
    for (const [x, w] of [[43, 30], [95, 58]]) box(lawn, s * x, 0.16, -418, w, 0.2, 170);
    for (let z = -500; z < -340; z += 10) { decor.arbre(s * 29, z, 8.5 + random() * 2, random, 0.2); if (((z / 10) | 0) % 2) decor.banc(s * 25, z + 4, s * -Math.PI / 2, 0.1); }
    for (let k = 0; k < 48; k++) decor.arbre(s * (44 + random() * 86), -335 - random() * 165, 10 + random() * 9, random, 0.2);
    for (let z = -495; z < -340; z += 25) decor.lampe(s * 23, z, 0.1);
    for (let k = 0; k < 40; k++) decor.passant(s * (21.5 + random() * 5), -340 - random() * 170, random, false, 0.1);
  }

  // Terrasse centrale, à 8 m, avec ses escaliers et ses statues dorées.
  box(stone, 0, H / 2, -615, 74, H, 110); addFloor(-37, -670, 37, -560, H);
  const flags = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a59880'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = 168 + random() * 20; ctx.fillStyle = `rgb(${k},${k * 0.93},${k * 0.8})`; ctx.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); }
  }, { repeat: [15, 22] });
  const terrace = mat({ map: flags, roughness: 0.95 }); terrace.userData.noCastShadow = true;
  box(terrace, 0, H + 0.01, -615, 73.6, 0.02, 109.6);
  for (let i = 0; i < 24; i++) box(stone, 0, (i + 1) * H / 48, -531 - i * 1.25, 34, (i + 1) * H / 24, 1.25);
  addRamp(-17, -561, 17, -530, H, 0, 'z');
  for (const s of [-1, 1]) {
    addWall(s < 0 ? -37 : 17, -562, s < 0 ? -17 : 37, -559.5, 0, H + 1.1); addWall(s * 17.5 - 0.5, -560, s * 17.5 + 0.5, -530, 0, H + 1.1); addWall(s * 37.4 - 0.5, -670, s * 37.4 + 0.5, -560, 0, H + 1.1);
    box(stone, s * 27, H + 0.5, -560.6, 20, 1, 0.6);
    for (let i = 0; i < 4; i++) {
      const x = s * 21, z = -572 - i * 15;
      box(stone, x, H + 0.8, z, 1.4, 1.6, 1.4); cyl(gold, x, H + 2.5, z, 0.34, 1.8); sph(gold, x, H + 3.7, z, 0.27, 0.33, 0.27); beam(gold, x, H + 3.1, z, x + s * 0.8, H + 3.8, z + 0.2, 0.17, 0.17);
    }
  }
  for (let k = 0; k < 45; k++) decor.passant((random() - 0.5) * 34, -562 - random() * 95, random, false, H);

  // Ailes courbes : hautes baies entre piliers, corniche ; pavillons de tête.
  const bays = canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d9cbad'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = '#bba988'; ctx.fillRect(i * 128 + 26, 60, 76, 400);
      const g = ctx.createLinearGradient(0, 60, 0, 460); g.addColorStop(0, '#53483c'); g.addColorStop(1, '#2a2f35');
      ctx.fillStyle = g; ctx.fillRect(i * 128 + 34, 68, 60, 384);
      ctx.fillStyle = '#a79c88'; for (let y = 116; y < 450; y += 48) ctx.fillRect(i * 128 + 34, y, 60, 3); ctx.fillRect(i * 128 + 62, 68, 4, 384);
    }
  });
  const wing = mat({ map: bays, roughness: 0.85 }), roof = mat({ color: 0x8b8a84, roughness: 0.9 }), R = 165, N = 22;
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const a = s * (0.32 + (i + 0.5) / N * 1.12), x = Math.sin(a) * R, z = CZ - Math.cos(a) * R, w = R * 1.12 / N * 1.09;
      box(stone, x, H / 2, z, w, H, 24, { ry: -a }); box(wing, x, H + 8, z, w, 16, 19, { ry: -a });
      box(stone, x, H + 16.6, z, w, 1.4, 20.4, { ry: -a }); box(roof, x, H + 17.5, z, w, 0.5, 17, { ry: -a });
      addWall(x - 9, z - 9, x + 9, z + 9, 0, 30);
    }
    for (const a of [0.255, 1.5]) {
      const x = s * Math.sin(a) * R, z = CZ - Math.cos(a) * R, big = a < 1 ? 27 : 23;
      box(stone, x, H / 2, z, big + 3, H, big + 3, { ry: -s * a }); box(wing, x, H + 11, z, big, 22, big, { ry: -s * a }); box(stone, x, H + 22.8, z, big + 1.6, 1.6, big + 1.6, { ry: -s * a });
      addWall(x - big / 2, z - big / 2, x + big / 2, z + big / 2, 0, 34);
    }
  }
}
