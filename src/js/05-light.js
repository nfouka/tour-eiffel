{
  scene.fog = new THREE.FogExp2(0x8794a8, 0.00022);
  const sunGLSL = `vec3(${SUN_DIR.x.toFixed(8)}, ${SUN_DIR.y.toFixed(8)}, ${SUN_DIR.z.toFixed(8)})`;
  const skyVertex = `
varying vec3 vWorldPosition;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPosition = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
  const skyFragment = `
    varying vec3 vWorldPosition;
    uniform float uEnvironment;
    uniform vec3 uGroundColor;
    const vec3 SUN = ${sunGLSL};
    const float PI = 3.141592653589793;
const float R_PLANET = 6360000.0;
const float R_ATMO = 6420000.0;
const vec3 BETA_R = vec3(5.802e-6, 13.558e-6, 33.1e-6);
const vec3 BETA_M = vec3(8.0e-6);
const vec3 BETA_OZONE = vec3(0.650e-6, 1.881e-6, 0.085e-6);
const float G = 0.78;
float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise21(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise21(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    amplitude *= 0.5;
  }
  return value;
}
float altitude(vec3 p, vec3 planetCenter) {
  return length(p - planetCenter) - R_PLANET;
}
float ozoneDensity(float h) {
  return max(0.0, 1.0 - abs(h - 25000.0) / 15000.0);
}
float atmosphereExit(vec3 p, vec3 direction, vec3 planetCenter) {
  vec3 ro = p - planetCenter;
  float b = dot(ro, direction);
  float c = dot(ro, ro) - R_ATMO * R_ATMO;
  float discriminant = b * b - c;
  if (discriminant < 0.0) return 0.0;
  float exitDistance = -b + sqrt(discriminant);
  float planetC = dot(ro, ro) - R_PLANET * R_PLANET;
  float planetDiscriminant = b * b - planetC;
  if (planetDiscriminant > 0.0) {
    float planetDistance = -b - sqrt(planetDiscriminant);
    if (planetDistance > 0.0 && planetDistance < exitDistance) return 0.0;
  }
  return max(exitDistance, 0.0);
}
void main() {
  vec3 direction = normalize(vWorldPosition - cameraPosition);
  float minimumElevation = 0.0052359878;
  if (direction.y < minimumElevation) {
    vec2 horizontal = direction.xz;
    float horizontalLength = length(horizontal);
    vec2 horizontalDirection = horizontalLength > 1e-5 ? horizontal / horizontalLength : vec2(1.0, 0.0);
    direction = vec3(horizontalDirection.x * cos(minimumElevation), sin(minimumElevation), horizontalDirection.y * cos(minimumElevation));
  }
  vec3 observer = vec3(0.0, 200.0, 0.0);
  vec3 planetCenter = vec3(0.0, -R_PLANET, 0.0);
  float viewLength = atmosphereExit(observer, direction, planetCenter);
  vec3 color = vec3(0.0);
  if (viewLength > 0.0) {
    vec3 viewTau = vec3(0.0);
    float dt = viewLength / 24.0;
    float cosTheta = dot(direction, SUN);
    float rayleighPhase = 3.0 / (16.0 * PI) * (1.0 + cosTheta * cosTheta);
    float hgPhase = (1.0 - G * G) / (4.0 * PI * pow(1.0 - 2.0 * G * cosTheta + G * G, 1.5));
    for (int i = 0; i < 24; i++) {
      vec3 p = observer + direction * ((float(i) + 0.5) * dt);
      float h = altitude(p, planetCenter);
      float dr = exp(-max(h, 0.0) / 8000.0);
      float dm = exp(-max(h, 0.0) / 1200.0);
      float doz = ozoneDensity(h);
      float sunLength = atmosphereExit(p, SUN, planetCenter);
      vec3 sunTau = vec3(0.0);
      float ds = sunLength / 8.0;
      for (int j = 0; j < 8; j++) {
        vec3 q = p + SUN * ((float(j) + 0.5) * ds);
        float hq = altitude(q, planetCenter);
        sunTau += (BETA_R * exp(-max(hq, 0.0) / 8000.0) + BETA_M * 1.11 * exp(-max(hq, 0.0) / 1200.0) + BETA_OZONE * ozoneDensity(hq)) * ds;
      }
      vec3 trans = exp(-viewTau);
      vec3 sunTrans = exp(-sunTau);
      vec3 direct = (BETA_R * dr * rayleighPhase + BETA_M * dm * hgPhase) * sunTrans * trans * (20.0 * dt);
      vec3 multiple = 0.25 * BETA_R * dr * (1.0 / (4.0 * PI)) * trans * (0.2 + 0.8 * sqrt(sunTrans)) * vec3(0.35, 0.45, 0.8) * (20.0 * dt);
      color += direct + multiple;
      viewTau += (BETA_R * dr + BETA_M * 1.11 * dm + BETA_OZONE * doz) * dt;
    }
  }
  float elevation = direction.y;
  float elevationAngle = asin(clamp(elevation, -1.0, 1.0));
  vec2 sunHorizontal = normalize(SUN.xz);
  vec2 directionHorizontal = direction.xz;
  float horizontalLength = length(directionHorizontal);
  float cosAzimuth = horizontalLength > 1e-5 ? dot(directionHorizontal / horizontalLength, sunHorizontal) : 1.0;
  float sunSide2 = pow(0.5 + 0.5 * cosAzimuth, 2.0);
  vec2 cloudUv = direction.xz / max(elevation, 0.08);
  cloudUv = vec2(cloudUv.x * 0.22, cloudUv.y * 2.8);
  float cirrus = smoothstep(0.55, 0.75, fbm(cloudUv * 2.2));
  vec3 cloudColor = mix(vec3(0.75, 0.6, 0.72), vec3(1.0, 0.62, 0.42) * 1.6, sunSide2);
  float cloudFade = smoothstep(0.0872, 0.25, elevation);
  color = mix(color, cloudColor, cirrus * 0.45 * cloudFade);
  color = max(color, vec3(0.0));
  float lowBand = 1.0 - smoothstep(0.05, 0.35, elevationAngle);
  float highBand = smoothstep(0.45, 0.80, elevationAngle);
  color *= vec3(1.05, 1.0, 1.08) * 0.62;
  color *= mix(1.0, 0.5, lowBand);
  color *= mix(1.0, 1.5, highBand);
  float midSun = sunSide2 * smoothstep(0.25, 0.50, elevationAngle);
  color *= mix(vec3(1.0), vec3(1.25, 1.15, 0.90), midSun);
  float warmWeight = exp(-elevationAngle * 7.0) * (0.35 + 0.65 * sunSide2);
  color *= mix(vec3(1.0), vec3(1.35, 0.88, 0.55), warmWeight);
  float lowSun = lowBand * sunSide2;
  color *= mix(vec3(1.0), vec3(1.25, 0.75, 0.35), lowSun);
  float opposite = pow(max(0.0, -cosAzimuth), 2.0);
  float pinkBand = smoothstep(0.0, 0.0523599, elevationAngle) * (1.0 - smoothstep(0.2617994, 0.3490659, elevationAngle));
  color *= mix(vec3(1.0), vec3(1.12, 0.94, 1.0), pinkBand * opposite);
  color = min(color, vec3(3.0));
  if (uEnvironment > 0.5) {
    float groundBlend = smoothstep(-0.0698131701, 0.0, direction.y);
    color = mix(uGroundColor, color, groundBlend);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uEnvironment: { value: 0 },
      uGroundColor: { value: new THREE.Vector3(0.1, 0.1, 0.1) }
    },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false
  });
  const skySphere = new THREE.Mesh(new THREE.SphereGeometry(7000, 48, 24), skyMaterial);
  skySphere.frustumCulled = false;
  const skyScene = new THREE.Scene();
  skyScene.add(skySphere);
  const skyCube = new THREE.WebGLCubeRenderTarget(1024, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    colorSpace: THREE.LinearSRGBColorSpace,
    depthBuffer: false,
    stencilBuffer: false
  });
  skyCube.texture.mapping = THREE.CubeReflectionMapping;
  const cubeCamera = new THREE.CubeCamera(1, 10000, skyCube);
  cubeCamera.position.set(0, 200, 0);
  cubeCamera.update(renderer, skyScene);
  scene.background = skyCube.texture;

  const horizonTarget = new THREE.WebGLRenderTarget(360, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter
  });
  const horizonMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tSky: { value: skyCube.texture },
      uSun: { value: SUN_DIR.clone() }
    },
    vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
    fragmentShader: `
varying vec2 vUv;
uniform samplerCube tSky;
uniform vec3 uSun;
void main() {
  float angle = floor(vUv.x * 360.0) / 360.0 * 6.28318530718;
  vec2 sunH = normalize(vec2(uSun.x, uSun.z));
  vec2 perpendicular = vec2(-sunH.y, sunH.x);
  vec2 horizontal = sunH * cos(angle) + perpendicular * sin(angle);
  float elevation = 0.01745240644;
  vec3 direction = normalize(vec3(horizontal.x * cos(elevation), sin(elevation), horizontal.y * cos(elevation)));
  gl_FragColor = vec4(textureCube(tSky, direction).rgb, 1.0);
}`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });
  const horizonScene = new THREE.Scene();
  const horizonCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const horizonQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), horizonMaterial);
  horizonQuad.frustumCulled = false;
  horizonScene.add(horizonQuad);
  renderer.setRenderTarget(horizonTarget);
  renderer.clear();
  renderer.render(horizonScene, horizonCamera);
  const fallbackColors = [
    [0.8, 0.35, 0.16],
    [0.65, 0.32, 0.30],
    [0.32, 0.42, 0.62],
    [0.42, 0.32, 0.52]
  ];
  const horizonColors = [0, 40, 90, 180].map((angle, index) => {
    const buffer = new Uint16Array(4);
    renderer.readRenderTargetPixels(horizonTarget, angle, 0, 1, 1, buffer);
    const color = [
      THREE.DataUtils.fromHalfFloat(buffer[0]),
      THREE.DataUtils.fromHalfFloat(buffer[1]),
      THREE.DataUtils.fromHalfFloat(buffer[2])
    ];
    return color.every(value => value === 0) ? fallbackColors[index] : color;
  });
  renderer.setRenderTarget(null);
  scene.fog.color.setRGB(horizonColors[2][0], horizonColors[2][1], horizonColors[2][2]);
  const horizonLuma = horizonColors[2][0] * 0.2126 + horizonColors[2][1] * 0.7152 + horizonColors[2][2] * 0.0722;
  skyMaterial.uniforms.uGroundColor.value.set(0.35 * horizonLuma, 0.35 * horizonLuma * 0.88, 0.35 * horizonLuma * 0.78);
  const environmentCube = new THREE.WebGLCubeRenderTarget(1024, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    colorSpace: THREE.LinearSRGBColorSpace,
    depthBuffer: false,
    stencilBuffer: false
  });
  environmentCube.texture.mapping = THREE.CubeReflectionMapping;
  const environmentCamera = new THREE.CubeCamera(1, 10000, environmentCube);
  environmentCamera.position.set(0, 200, 0);
  skyMaterial.uniforms.uEnvironment.value = 1;
  environmentCamera.update(renderer, skyScene);
  skyMaterial.uniforms.uEnvironment.value = 0;
  renderer.setRenderTarget(null);
  horizonTarget.dispose();
  horizonQuad.geometry.dispose();
  horizonMaterial.dispose();
  skySphere.geometry.dispose();
  skyMaterial.dispose();

  const colorGLSL = color => `vec3(${color.map(value => Math.max(0, Math.min(3, value)).toFixed(8)).join(', ')})`;
  const fogConstants = `
const vec3 FOG_0 = ${colorGLSL(horizonColors[0])};
const vec3 FOG_40 = ${colorGLSL(horizonColors[1])};
const vec3 FOG_90 = ${colorGLSL(horizonColors[2])};
const vec3 FOG_180 = ${colorGLSL(horizonColors[3])};`;
  THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogW;
#endif`;
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogW = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;
uniform float fogDensity;
varying vec3 vFogW;
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
const vec3 SUN = ${sunGLSL};
${fogConstants}
float d = length(vFogW);
vec3 dir = vFogW / max(d, 1e-3);
const float H = 1.0 / 900.0;
float dy = dir.y * H;
dy = abs(dy) < 1e-6 ? 1e-6 : dy;
float od = fogDensity * exp(-max(cameraPosition.y, 0.0) * H) * (1.0 - exp(-d * dy)) / dy;
float f = 1.0 - exp(-od);
vec2 sunH = normalize(vec2(SUN.x, SUN.z));
vec2 dirH = vec2(dir.x, dir.z);
float azimuth = 180.0;
if (length(dirH) > 1e-5) azimuth = degrees(acos(clamp(dot(normalize(dirH), sunH), -1.0, 1.0)));
vec3 haze;
if (azimuth < 40.0) haze = mix(FOG_0, FOG_40, smoothstep(0.0, 40.0, azimuth));
else if (azimuth < 90.0) haze = mix(FOG_40, FOG_90, smoothstep(40.0, 90.0, azimuth));
else haze = mix(FOG_90, FOG_180, smoothstep(90.0, 180.0, azimuth));
gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, f);
#endif`;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentTarget = pmrem.fromCubemap(environmentCube.texture);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 1.0;
  pmrem.dispose();
  environmentCube.dispose();

  const solarDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7000 * Math.tan(THREE.MathUtils.degToRad(0.45)), 48),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false })
  );
  solarDisc.material.color.setRGB(20, 20, 20);
  solarDisc.frustumCulled = false;
  scene.add(solarDisc);

  const solarHaloMaterial = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float halo = exp(-r * r * 7.0) * (1.0 - smoothstep(0.85, 1.0, r));
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.25) * halo * 0.8, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide
  });
  const solarHaloRadius = 7000 * Math.tan(THREE.MathUtils.degToRad(4.5));
  const solarHalo = new THREE.Mesh(new THREE.PlaneGeometry(solarHaloRadius * 2, solarHaloRadius * 2), solarHaloMaterial);
  solarHalo.frustumCulled = false;
  scene.add(solarHalo);

  const csm = new CSM({
    camera,
    parent: scene,
    cascades: 3,
    maxFar: 900,
    mode: 'custom',
    customSplitsCallback: (cascades, near, far, target) => {
      target.length = 0;
      for (const distance of [28, 170, 900]) target.push(Math.min(distance, far) / far);
    },
    shadowMapSize: 2048,
    lightDirection: SUN_DIR.clone().negate(),
    lightNear: 1,
    lightFar: 5000,
    lightMargin: 1600,
    shadowBias: -0.0002
  });
  csm.fade = true;
  const normalBias = [0.15, 0.4, 0.9];
  const shadowBias = [-0.0002, -0.0003, -0.0005];
  const shadowRadius = [2, 1.5, 1];
  csm.lights.forEach((light, index) => {
    light.color.setRGB(1.0, 0.68, 0.42);
    light.intensity = 8.5;
    light.shadow.bias = shadowBias[index];
    light.shadow.normalBias = normalBias[index];
    light.shadow.radius = shadowRadius[index];
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
  });
  // En mouvement, chaque cascade est redessinée à son rythme (en images) : la lointaine change peu.
  const shadowPeriod = [2, 6, 24];
  const shadowStale = [false, false, false];
  let shadowFrame = 0;
  csm.updateFrustums();
  csm.update();
  renderer.shadowMap.needsUpdate = true;

  matHooks.push(m => {
    const previousCompile = m.onBeforeCompile;
    csm.setupMaterial(m);
    const csmCompile = m.onBeforeCompile;
    m.onBeforeCompile = previousCompile;
    addCompile(m, csmCompile);
  });

  const hemisphere = new THREE.HemisphereLight(0x9db9e8, 0x8a6a58, 0.85);
  scene.add(hemisphere);

  let csmNear = camera.near;
  let shadowDirty = true;
  const lastShadowPosition = camera.position.clone();
  const lastShadowQuaternion = camera.quaternion.clone();
  window.addEventListener('resize', () => {
    csm.updateFrustums();
    shadowDirty = true;
  });
  updates.push(() => {
    camera.updateMatrixWorld();
    const nearChanged = camera.near !== csmNear;
    if (nearChanged) {
      csm.updateFrustums();
      csmNear = camera.near;
      shadowDirty = true;
    }
    const moved = camera.position.distanceTo(lastShadowPosition) > 0.02;
    const rotated = camera.quaternion.angleTo(lastShadowQuaternion) > THREE.MathUtils.degToRad(0.1);
    const jumped = camera.position.distanceTo(lastShadowPosition) > 8;
    if (shadowDirty || nearChanged || moved || rotated) {
      shadowStale.fill(true);
      lastShadowPosition.copy(camera.position);
      lastShadowQuaternion.copy(camera.quaternion);
    }
    shadowFrame++;
    const due = shadowStale.map((stale, i) => shadowDirty || nearChanged || jumped || (stale && shadowFrame % shadowPeriod[i] === i));
    if (due.some(Boolean)) {
      csm.update();
      csm.lights.forEach((light, i) => {
        if (!due[i]) return;
        light.shadow.needsUpdate = true;
        shadowStale[i] = false;
      });
      renderer.shadowMap.needsUpdate = true;
      shadowDirty = false;
    }
    solarDisc.position.copy(camera.position).addScaledVector(SUN_DIR, 7000);
    solarDisc.lookAt(camera.position);
    solarHalo.position.copy(solarDisc.position);
    solarHalo.quaternion.copy(solarDisc.quaternion);
  });
}
