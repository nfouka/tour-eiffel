{
  const ironVertexPars = `
    varying vec3 vIronB;
    varying vec3 vIronSize;
    varying vec3 vIronNormal;
    varying vec3 vIronWorld;
    varying float vIronDistance;`;
  const ironVertexBody = `
    vec3 ironScale = vec3(1.0);
    vec4 ironWorld = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      ironScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      ironWorld = instanceMatrix * ironWorld;
    #endif
    vIronB = position * ironScale;
    vIronSize = ironScale;
    vIronNormal = normal;
    vIronWorld = (modelMatrix * ironWorld).xyz;
    vIronDistance = distance(vIronWorld, cameraPosition);`;
  const patineTexture = canvasTex(256, 256, (ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    const random = rng(7319);
    for (let i = 0; i < w * h; i++) {
      const value = Math.floor(random() * 256);
      image.data[i * 4] = value;
      image.data[i * 4 + 1] = value;
      image.data[i * 4 + 2] = value;
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }, { srgb: false });
  patineTexture.generateMipmaps = true;
  patineTexture.minFilter = THREE.LinearMipmapLinearFilter;
  patineTexture.magFilter = THREE.LinearFilter;
  const ironFragmentPars = `
    varying vec3 vIronB;
    varying vec3 vIronSize;
    varying vec3 vIronNormal;
    varying vec3 vIronWorld;
    varying float vIronDistance;
    uniform sampler2D patineTexture;
    float ironLatticeSD(vec3 b, vec3 size, vec3 normal, out float pitch, out float u, out float z, out float border) {
      pitch = 1.0;
      u = 0.0;
      z = b.z;
      border = 1.0;
      if (abs(normal.z) > 0.5) return 1.0;
      float width = abs(normal.x) > 0.5 ? size.y : size.x;
      float beamLength = size.z;
      u = abs(normal.x) > 0.5 ? b.y : b.x;
      float e = clamp(width * 0.14, 0.05, 0.16);
      float useful = max(width - 2.0 * e, 0.05);
      pitch = beamLength / max(1.0, round(beamLength / useful));
      float borderDistance = abs(u) - (width * 0.5 - e);
      border = step(0.0, borderDistance);
      if (borderDistance > 0.0) return borderDistance;
      float q = fract(z / pitch + 0.5);
      float cellY = (q - 0.5) * pitch;
      float halfWidth = clamp(width * 0.05, 0.025, 0.05);
      float diagonalA = abs(cellY - u) * 0.7071067812;
      float diagonalB = abs(cellY + u) * 0.7071067812;
      float crossDistance = halfWidth - min(diagonalA, diagonalB);
      float traverseDistance = halfWidth - min(q, 1.0 - q) * pitch;
      return max(borderDistance, max(crossDistance, traverseDistance));
    }`;
  const ironPatina = `
    float ironPatina = (texture2D(patineTexture, vec2((vIronWorld.x + vIronWorld.z) / 1.5, vIronWorld.y / 1.5)).r - 0.5) * 0.08;
    float ironStreak = texture2D(patineTexture, vec2((vIronWorld.x + vIronWorld.z) * 2.0, vIronWorld.y * 2.0)).r - 0.5;
    ironPatina += ironStreak * 0.08;
    diffuseColor.rgb *= 1.0 + ironPatina;
    float ironRust = (1.0 - smoothstep(0.0, 8.0, vIronWorld.y)) * 0.12;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.08, 0.025), ironRust);`;
  const ironRivets = `
    if (abs(vIronNormal.z) < 0.5) {
      float ironWidth = abs(vIronNormal.x) > 0.5 ? vIronSize.y : vIronSize.x;
      if (ironWidth >= 0.2) {
        float ironAcross = abs(vIronNormal.x) > 0.5 ? vIronB.y : vIronB.x;
        float ironRow = ironWidth * 0.5 - 0.07;
        float ironDU = abs(abs(ironAcross) - ironRow);
        float ironDZ = abs(fract(vIronB.z / 0.28 + 0.5) - 0.5) * 0.28;
        float ironDistance = length(vec2(ironDU, ironDZ));
        float ironAA = clamp(fwidth(ironDistance), 0.001, 0.02);
        float ironRivet = 1.0 - smoothstep(0.025 - ironAA, 0.025 + ironAA, ironDistance);
        ironRivet *= ironBorderMask;
        ironRivet *= 1.0 - smoothstep(20.0, 25.0, vIronDistance);
        float ironHemisphere = 0.5 + 0.5 * clamp(vIronB.y / max(vIronSize.y, 0.001), -1.0, 1.0);
        diffuseColor.rgb *= 1.0 + ironRivet * (ironHemisphere - 0.5) * 0.35;
      }
    }`;
  function compileIron(material, lattice) {
    addCompile(material, function(shader) {
      shader.uniforms.patineTexture = { value: patineTexture };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${ironVertexPars}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${ironVertexBody}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${ironFragmentPars}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float ironBorderMask = 1.0;
          ${lattice ? `
            float ironPitch = 1.0;
            float ironU = 0.0;
            float ironZ = vIronB.z;
            float ironBorder = 1.0;
            float ironSD = ironLatticeSD(vIronB, vIronSize, vIronNormal, ironPitch, ironU, ironZ, ironBorder);
            ironBorderMask = ironBorder;
            float ironFine = 0.0;
            if (abs(vIronNormal.z) < 0.5 && ironBorder < 0.5) {
              ironFine = max(fwidth(ironU), fwidth(ironZ)) / max(ironPitch, 0.0001);
            }
            float ironAlpha = clamp(ironSD / max(fwidth(ironSD), 0.0001) + 0.5, 0.0, 1.0);
            float ironDetail = 1.0 - smoothstep(0.25, 0.45, ironFine);
            ironAlpha = mix(0.5, ironAlpha, ironDetail);
            diffuseColor.a *= ironAlpha;
            if (ironAlpha < 0.02) discard;` : ''}
          ${ironPatina}
          ${ironRivets}
          if (!gl_FrontFacing) diffuseColor.rgb *= 0.75;`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          // Peinture mate brun-beige : le soleil couchant ne doit pas la faire virer à l'orange.
          float ironLight = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, ironLight * vec3(1.2, 0.97, 0.76), 0.48);`);
    }, lattice ? 'lattice' : 'iron');
  }
  function compileLatticeDepth(material) {
    addCompile(material, function(shader) {
      shader.uniforms.patineTexture = { value: patineTexture };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${ironVertexPars}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${ironVertexBody}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${ironFragmentPars}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float ironPitch;
          float ironU;
          float ironZ;
          float ironBorder;
          float ironSD = ironLatticeSD(vIronB, vIronSize, vIronNormal, ironPitch, ironU, ironZ, ironBorder);
          if (ironSD < 0.0) discard;
          float ironFine = max(fwidth(ironU), fwidth(ironZ)) / max(ironPitch, 0.0001);
          if (abs(vIronNormal.z) < 0.5 && ironBorder < 0.5 && ironFine > 0.35 &&
              mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;`);
    }, 'lattice-depth');
  }
  matIron = mat({ roughness: 0.68, metalness: 0.08 });
  matLattice = mat({
    roughness: 0.68,
    metalness: 0.08,
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    transparent: false
  });
  compileIron(matIron, false);
  compileIron(matLattice, true);
  const latticeDepth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide
  });
  compileLatticeDepth(latticeDepth);
  matLattice.userData.depthMaterial = latticeDepth;

  const towerRandom = rng(202603);
  const A = [2.5, 14.5, 26, 36.5, 46, 54.5];
  const B = [61.5, 72.5, 83, 93, 102, 110.5];
  const levels = [...A, ...B, 116];
  const vertical = new THREE.Vector3(0, 1, 0);

  function corner(sx, sz, outerA, outerB, y) {
    const w = towerW(y);
    const i = towerI(y);
    return new THREE.Vector3(sx * (outerA ? w : i), y, sz * (outerB ? w : i));
  }

  function cornersAt(sx, sz, y) {
    return [
      corner(sx, sz, true, true, y),
      corner(sx, sz, false, true, y),
      corner(sx, sz, false, false, y),
      corner(sx, sz, true, false, y)
    ];
  }

  function faceNormal(a, b) {
    const edge = b.clone().sub(a).normalize();
    return new THREE.Vector3().crossVectors(edge, vertical).normalize();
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

  function beamBetween(material, a, b, width, height, options = {}) {
    beam(material, a.x, a.y, a.z, b.x, b.y, b.z, width, height, options);
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let cornerIndex = 0; cornerIndex < 4; cornerIndex++) {
        for (let level = 0; level < levels.length - 1; level++) {
          const y0 = levels[level];
          const y1 = levels[level + 1];
          const a = cornersAt(sx, sz, y0)[cornerIndex];
          const b = cornersAt(sx, sz, y1)[cornerIndex];
          const direction = b.clone().sub(a).normalize();
          const extendedA = a.clone().addScaledVector(direction, -0.15);
          const extendedB = b.clone().addScaledVector(direction, 0.15);
          const size = THREE.MathUtils.lerp(1.45, 1.0, (y0 + y1) / 2 / 116);
          const color = ironColor((y0 + y1) / 2, towerRandom);
          beamBetween(matIron, extendedA, extendedB, size, size, { color, lod: 0 });
          const outward = [
            new THREE.Vector3(sx, 0, 0),
            new THREE.Vector3(0, 0, sz)
          ];
          const plateLength = extendedB.distanceTo(extendedA);
          for (const normal of outward) {
            normal.addScaledVector(direction, -normal.dot(direction)).normalize();
            const across = new THREE.Vector3().crossVectors(normal, direction).normalize();
            for (const sign of [-1, 1]) {
              const plateCenter = extendedA.clone().add(extendedB).multiplyScalar(0.5)
                .addScaledVector(normal, size * 0.5 + 0.025)
                .addScaledVector(across, sign * size * 0.22);
              frameBox(matIron, plateCenter, across, normal, direction, 0.07, 0.03, plateLength, color, 1);
            }
          }
        }
      }
    }
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let level = 0; level < levels.length - 1; level++) {
        const y0 = levels[level];
        const y1 = levels[level + 1];
        const bottom = cornersAt(sx, sz, y0);
        const top = cornersAt(sx, sz, y1);
        for (let face = 0; face < 4; face++) {
          const next = (face + 1) % 4;
          const b0 = bottom[face];
          const b1 = bottom[next];
          const t0 = top[face];
          const t1 = top[next];
          const normal = faceNormal(b0, b1);
          const width = THREE.MathUtils.lerp(1.25, 1.0, (y0 + y1) / 2 / 116);
          truss(matIron, b0.toArray(), t1.toArray(), width, width / 2, normal.toArray(), {
            random: towerRandom,
            lod: 0
          });
          truss(matIron, b1.toArray(), t0.toArray(), width, width / 2, normal.toArray(), {
            random: towerRandom,
            lod: 0
          });
          const leftMid = b0.clone().add(t0).multiplyScalar(0.5);
          const rightMid = b1.clone().add(t1).multiplyScalar(0.5);
          const center = diagonalIntersection(b0, t1, b1, t0);
          const edge = b1.clone().sub(b0).normalize();
          const up = t0.clone().sub(b0).add(t1.clone().sub(b1)).multiplyScalar(0.5);
          up.addScaledVector(edge, -up.dot(edge)).normalize();
          const panelNormal = new THREE.Vector3().crossVectors(edge, up).normalize();
          frameBox(matIron, center, edge, up, panelNormal, 1.3, 0.12, 0.12, ironColor(center.y, towerRandom), 0);
          frameBox(matIron, center, edge, up, panelNormal, 1.0, 1.0, 0.06, ironColor(center.y, towerRandom), 1);
          const secondaryCenter = center.clone().addScaledVector(up, (y1 - y0) * 0.25);
          frameBox(matIron, secondaryCenter, edge, up, panelNormal, 0.6, 0.10, 0.10, ironColor(secondaryCenter.y, towerRandom), 1);
          const m0 = b0.clone().add(b1).multiplyScalar(0.5);
          const m1 = rightMid;
          const m2 = t1.clone().add(t0).multiplyScalar(0.5);
          const m3 = leftMid;
          const diamond = [m0, m1, m2, m3];
          for (let side = 0; side < 4; side++) {
            truss(matIron, diamond[side].toArray(), diamond[(side + 1) % 4].toArray(), 0.45, 0.2, normal.toArray(), {
              random: towerRandom,
              flat: true,
              lod: 1
            });
          }
        }
      }
    }
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const y of levels) {
        const corners = cornersAt(sx, sz, y);
        for (let face = 0; face < 4; face++) {
          const a = corners[face];
          const b = corners[(face + 1) % 4];
          const normal = faceNormal(a, b);
          truss(matIron, a.toArray(), b.toArray(), 1.1, 0.55, normal.toArray(), {
            random: towerRandom
          });
        }
        for (let diagonal = 0; diagonal < 2; diagonal++) {
          truss(matIron, corners[diagonal].toArray(), corners[diagonal + 2].toArray(), 0.8, 0.4, vertical.toArray(), {
            random: towerRandom,
            flat: true,
            lod: 1
          });
        }
      }
    }
  }

  for (const y of [56, 114]) {
    for (const radius of [towerW(y), towerI(y)]) {
      const points = [
        new THREE.Vector3(radius, y, radius),
        new THREE.Vector3(-radius, y, radius),
        new THREE.Vector3(-radius, y, -radius),
        new THREE.Vector3(radius, y, -radius)
      ];
      for (let side = 0; side < 4; side++) {
        truss(matIron, points[side].toArray(), points[(side + 1) % 4].toArray(), 0.6, 2.2, vertical.toArray(), {
          random: towerRandom
        });
      }
    }
  }
}
