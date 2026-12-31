// Champ-de-Mars : pelouses, allées, arbres, massifs, clôtures basses, bancs, lampadaires, promeneurs, École Militaire.
{
  const { M4, fuse, B, paint, put } = decor, random = rng(4001);
  const grass = decor.grain(0x66723f, 0.5, 41), sand = decor.grain(0xb49c78, 0.22, 42);
  grass.repeat.set(10, 26); sand.repeat.set(30, 90);
  const lawn = mat({ map: grass, roughness: 1 }), path = mat({ map: sand, roughness: 1 }), iron = mat({ color: 0x2c3a30, roughness: 0.7 }), flower = mat({ roughness: 0.9 });
  for (const m of [lawn, path]) m.userData.noCastShadow = true;
  path.userData.renderOrder = 1;
  box(path, 0, 0.05, 475, 236, 0.1, 770);

  const fence = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.5));
    for (const y of [0.28, 0.5]) beam(iron, x0, y + 0.1, z0, x1, y + 0.1, z1, 0.03, 0.03, { lod: 1 });
    for (let i = 0; i <= n; i++) box(iron, x0 + (x1 - x0) * i / n, 0.38, z0 + (z1 - z0) * i / n, 0.05, 0.6, 0.05, { lod: 2 });
  };
  const green = (x0, z0, x1, z1) => {
    box(lawn, (x0 + x1) / 2, 0.14, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0);
    fence(x0, z0, x1, z0); fence(x0, z1, x1, z1); fence(x0, z0, x0, z1); fence(x1, z0, x1, z1);
  };
  // Couleurs des massifs : mauve, jaune, rouge, blanc, bleu.
  const petals = [0xb465b8, 0xf0c033, 0xc83232, 0xf4eee2, 0x5a62c0];
  const bed = (cx, cz, w, d) => {
    box(lawn, cx, 0.2, cz, w, 0.3, d);
    const color = petals[(random() * 5) | 0], second = petals[(random() * 5) | 0];
    for (let x = -w / 2 + 0.3; x < w / 2; x += 0.55) for (let z = -d / 2 + 0.3; z < d / 2; z += 0.55) {
      const edge = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)) < 0.8;
      inst('fleur', flower, M4(cx + x + random() * 0.2, 0.45, cz + z + random() * 0.2, 0.46, 0.34 + random() * 0.2, 0.46), edge ? second : color, 2);
    }
  };
  const sections = [[98, 205], [222, 318], [362, 470], [490, 600], [630, 735], [750, 838]];
  sections.forEach(([z0, z1], i) => {
    green(-27, z0, 27, z1);
    for (const s of [-1, 1]) {
      const a = s < 0 ? -108 : 66, b = s < 0 ? -66 : 108;
      green(a, z0, b, z1);
      for (let z = z0 + 5; z < z1; z += 9) for (const x of [38, 47, 57]) decor.arbre(s * x, z, 12 + random() * 3, random, 0.1);
      for (let k = 0; k < 9; k++) decor.arbre(a + 5 + random() * 32, z0 + 6 + random() * (z1 - z0 - 12), 11 + random() * 8, random, 0.2);
      for (let z = z0 + 8; z < z1; z += 18) decor.banc(s * 31, z, s * -Math.PI / 2, 0.1);
      for (let z = z0 + 14; z < z1; z += 27) decor.lampe(s * 33.5, z, 0.1);
      bed(s * 20, z0 + 6, 9, 4); bed(s * 20, z1 - 6, 9, 4);
    }
    if (i % 2 === 0) bed(0, z0 + 6, 12, 4);
    for (let k = 0; k < 11; k++) {
      const x = (random() - 0.5) * 44, z = z0 + 14 + random() * (z1 - z0 - 28), count = 2 + (random() * 4 | 0);
      for (let j = 0; j < count; j++) decor.passant(x + Math.cos(j * 1.7) * 1.1, z + Math.sin(j * 1.7) * 1.1, random, true, 0.22);
    }
    for (let k = 0; k < 16; k++) decor.passant((random() < 0.5 ? -1 : 1) * (29 + random() * 6), z0 + random() * (z1 - z0), random, false, 0.1);
  });

}
