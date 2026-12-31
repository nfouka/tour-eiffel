import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 9000);
camera.position.set(120, 80, 160);
camera.lookAt(0, 40, 0);
camera.layers.enable(1);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const updates = [];
const SUN_DIR = new THREE.Vector3(-0.5, 0.21, -0.866).normalize();
const maxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
window.__quality = { auto: true, ao: true, bloom: true };
let slidingFps = 0;
const fpsTimes = [];
let qualityStart = -1;
let lastQualityAdjustment = -Infinity;
updates.push(t => {
  if (qualityStart < 0) qualityStart = t;
  fpsTimes.push(t);
  while (fpsTimes.length && fpsTimes[0] < t - 2) fpsTimes.shift();
  const elapsed = Math.min(2, Math.max(t - qualityStart, 0.001));
  slidingFps = fpsTimes.length / elapsed;
  if (t - qualityStart < 4 || document.hidden || !window.__quality.auto || t - lastQualityAdjustment < 2) return;
  lastQualityAdjustment = t;
  const ratio = renderer.getPixelRatio();
  if (slidingFps < 28 && ratio > 0.6) {
    const next = Math.max(0.6, ratio - 0.1);
    if (next !== ratio) {
      renderer.setPixelRatio(next);
      window.dispatchEvent(new Event('resize'));
    }
  } else if (slidingFps > 55 && ratio < maxPixelRatio) {
    const next = Math.min(maxPixelRatio, ratio + 0.05);
    if (next !== ratio) {
      renderer.setPixelRatio(next);
      window.dispatchEvent(new Event('resize'));
    }
  }
});

function rng(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const matHooks = [];
function mat(opts) {
  const material = new THREE.MeshStandardMaterial(opts);
  for (const hook of matHooks) hook(material);
  return material;
}

function addCompile(material, fn, key = '') {
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  const fnKey = fn.toString();
  material.onBeforeCompile = function(shader, renderer) {
    previousCompile.call(this, shader, renderer);
    fn.call(this, shader, renderer);
  };
  material.customProgramCacheKey = () => `${previousKey}|${key}|${fnKey}`;
}

function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const geometries = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 10),
  sphere: new THREE.SphereGeometry(0.5, 12, 8)
};

function regGeo(name, bufferGeometry) {
  geometries[name] = bufferGeometry;
}

const instanceRecords = [];
const lodMeshes = [];
const tempPosition = new THREE.Vector3();
const tempScale = new THREE.Vector3();
const tempQuaternion = new THREE.Quaternion();
const tempMatrix = new THREE.Matrix4();
const tempDirection = new THREE.Vector3();
const yAxis = new THREE.Vector3(0, 1, 0);
const zAxis = new THREE.Vector3(0, 0, 1);
const white = new THREE.Color(1, 1, 1);
let matIron, matLattice;

function inst(geoName, material, matrix4, color = null, lod = 0) {
  if (!geometries[geoName]) throw new Error(`Géométrie inconnue : ${geoName}`);
  const elements = matrix4.elements;
  const instanceColor = color == null ? null : color.isColor ? color.clone() : new THREE.Color(color);
  instanceRecords.push({
    geoName,
    material,
    lod,
    cellX: Math.floor(elements[12] / 5000),
    cellY: Math.floor(elements[13] / 1000),
    cellZ: Math.floor(elements[14] / 5000),
    matrix: Array.from(elements),
    color: instanceColor
  });
}

function matrixFor(x, y, z, sx, sy, sz, ry = 0) {
  tempPosition.set(x, y, z);
  tempScale.set(sx, sy, sz);
  tempQuaternion.setFromAxisAngle(yAxis, ry);
  return tempMatrix.compose(tempPosition, tempQuaternion, tempScale);
}

function box(material, x, y, z, sx, sy, sz, o = {}) {
  inst('box', material, matrixFor(x, y, z, sx, sy, sz, o.ry ?? 0), o.color ?? null, o.lod ?? 0);
}

function cyl(material, x, y, z, rayon, hauteur, o = {}) {
  inst('cyl', material, matrixFor(x, y, z, rayon * 2, hauteur, rayon * 2, o.ry ?? 0), o.color ?? null, o.lod ?? 0);
}

function cone(material, x, y, z, rayon, hauteur, o = {}) {
  inst('cone', material, matrixFor(x, y, z, rayon * 2, hauteur, rayon * 2, o.ry ?? 0), o.color ?? null, o.lod ?? 0);
}

function sph(material, x, y, z, rx, ry, rz, o = {}) {
  inst('sphere', material, matrixFor(x, y, z, rx * 2, ry * 2, rz * 2, o.ry ?? 0), o.color ?? null, o.lod ?? 0);
}

function beam(material, ax, ay, az, bx, by, bz, w, h, o = {}) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const length = Math.hypot(dx, dy, dz);
  if (length === 0) return;
  tempPosition.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  tempDirection.set(dx / length, dy / length, dz / length);
  tempQuaternion.setFromUnitVectors(zAxis, tempDirection);
  tempScale.set(w, h, length);
  inst('box', material, tempMatrix.compose(tempPosition, tempQuaternion, tempScale), o.color ?? null, o.lod ?? 0);
}

function flushInstances() {
  const groups = new Map();
  for (const record of instanceRecords) {
    // Hors de la tour, regroupement par zone de 600 m : ce qui est derrière le visiteur n'est pas dessiné.
    const [px, pz] = [record.matrix[12], record.matrix[14]];
    const zone = Math.hypot(px, pz) < 110 ? '' : `${Math.round(px / 600)}_${Math.round(pz / 600)}`;
    const key = `${record.geoName}\u0000${record.material.id}\u0000${record.lod}\u0000${zone}`;
    let group = groups.get(key);
    if (!group) {
      group = { geoName: record.geoName, material: record.material, lod: record.lod, records: [] };
      groups.set(key, group);
    }
    group.records.push(record);
  }
  for (const group of groups.values()) {
    const mesh = new THREE.InstancedMesh(geometries[group.geoName], group.material, group.records.length);
    mesh.userData.lod = group.lod;
    const hasColor = group.records.some(record => record.color !== null);
    for (let i = 0; i < group.records.length; i++) {
      const record = group.records[i];
      mesh.setMatrixAt(i, tempMatrix.fromArray(record.matrix));
      if (hasColor) mesh.setColorAt(i, record.color || white);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (group.material.userData.depthMaterial) mesh.customDepthMaterial = group.material.userData.depthMaterial;
    const noShadow = group.material.userData.noShadow === true;
    const noCastShadow = group.material.userData.noCastShadow === true;
    // Les petits objets (lod 2 et 3) ne portent pas d'ombre, sauf les promeneurs.
    const small = group.lod >= 2 && group.geoName !== 'debout' && group.geoName !== 'assis';
    mesh.castShadow = !noShadow && !noCastShadow && !small;
    mesh.receiveShadow = !noShadow;
    mesh.renderOrder = group.material.userData.renderOrder || 0;
    mesh.computeBoundingSphere();
    if (group.lod >= 2) mesh.layers.set(1);
    scene.add(mesh);
    lodMeshes.push(mesh);
  }
}

let lastLodUpdate = -Infinity;
const lodDistances = [0, 700, 260, 90];
updates.push(t => {
  if (t - lastLodUpdate < 0.2) return;
  lastLodUpdate = t;
  for (const mesh of lodMeshes) {
    const lod = mesh.userData.lod;
    if (lod === 0) {
      mesh.visible = true;
      continue;
    }
    const sphere = mesh.boundingSphere;
    const distance = sphere ? camera.position.distanceTo(sphere.center) - sphere.radius : Infinity;
    mesh.visible = distance < lodDistances[lod];
  }
});

const floors = [];
const walls = [];
const ramps = [];
function addFloor(x0, z0, x1, z1, y) {
  floors.push({ x0, z0, x1, z1, y });
}
function addWall(x0, z0, x1, z1, y0, y1) {
  walls.push({ x0, z0, x1, z1, y0, y1 });
}
function addRamp(x0, z0, x1, z1, yStart, yEnd, axis) {
  ramps.push({ x0, z0, x1, z1, yStart, yEnd, axis });
}

function towerW(y) {
  return 2.2 + 60.3 * Math.exp(-y / 88);
}

function towerI(y) {
  if (y <= 57.6) {
    const t = THREE.MathUtils.clamp(y / 57.6, 0, 1);
    return towerW(y) - (25 + (15 - 25) * t);
  }
  if (y <= 115.7) {
    const t = THREE.MathUtils.clamp((y - 57.6) / 58.1, 0, 1);
    return towerW(y) - (15 + (10.3 - 15) * t);
  }
  return (towerW(115.7) - 10.3) * Math.max(0, 1 - (y - 115.7) / 74);
}

function ironColor(y, rand) {
  const t = THREE.MathUtils.clamp(y / 276.1, 0, 1);
  const variation = 1 + (rand() * 2 - 1) * 0.05;
  const r = (96 + (136 - 96) * t) * variation;
  const g = (82 + (118 - 82) * t) * variation;
  const b = (70 + (100 - 70) * t) * variation;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}

function frameBox(material, center, xAxis, yAxis, zAxis, sx, sy, sz, color = null, lod = 0) {
  const x = xAxis.clone().normalize();
  const y = yAxis.clone().normalize();
  const z = zAxis.clone().normalize();
  const rotation = new THREE.Matrix4().makeBasis(x, y, z);
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(rotation);
  const matrix = new THREE.Matrix4().compose(center, quaternion, new THREE.Vector3(sx, sy, sz));
  inst('box', material, matrix, color, lod);
}

function truss(material, A, B, largeur, prof, upVector, o = {}) {
  const start = new THREE.Vector3(...A);
  const end = new THREE.Vector3(...B);
  const direction = end.clone().sub(start);
  const length = direction.length();
  if (length < 1e-4) return;
  direction.normalize();
  let up = Array.isArray(upVector) ? new THREE.Vector3(...upVector) : upVector.clone();
  up.addScaledVector(direction, -up.dot(direction));
  if (up.lengthSq() < 1e-6) {
    up.set(1, 0, 0).addScaledVector(direction, -direction.x);
    if (up.lengthSq() < 1e-6) up.set(0, 0, 1).addScaledVector(direction, -direction.z);
  }
  up.normalize();
  const side = new THREE.Vector3().crossVectors(up, direction).normalize();
  const up2 = new THREE.Vector3().crossVectors(direction, side).normalize();
  const random = o.random || rng(1);
  const c = o.c ?? 0.12;
  const flat = o.flat === true;
  const depth = flat ? 0.10 : prof;
  const center = start.clone().add(end).multiplyScalar(0.5);
  const color = ironColor(center.y, random);
  frameBox(matLattice, center, side, up2, direction, largeur + c, depth + c, length + c, color, o.lod ?? 0);
  if (!flat) {
    const offsets = [
      [-largeur / 2, -depth / 2],
      [-largeur / 2, depth / 2],
      [largeur / 2, -depth / 2],
      [largeur / 2, depth / 2]
    ];
    for (const [sideOffset, upOffset] of offsets) {
      const memberCenter = center.clone().addScaledVector(side, sideOffset).addScaledVector(up2, upOffset);
      frameBox(matIron, memberCenter, side, up2, direction, 0.10, 0.10, length + c, color, 2);
    }
  }
}
