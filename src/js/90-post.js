{
  const initialSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  let width = Math.max(1, Math.floor(initialSize.x));
  let height = Math.max(1, Math.floor(initialSize.y));
  let aoWidth = Math.max(1, Math.floor(width / 4));
  let aoHeight = Math.max(1, Math.floor(height / 4));
  let bloomWidth = Math.max(1, Math.floor(width / 4));
  let bloomHeight = Math.max(1, Math.floor(height / 4));

  const depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedInt24Type);
  depthTexture.format = THREE.DepthFormat;
  const rtScene = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 2,
    depthBuffer: true,
    stencilBuffer: false
  });
  rtScene.depthTexture = depthTexture;
  rtScene.texture.colorSpace = THREE.LinearSRGBColorSpace;
  rtScene.texture.generateMipmaps = false;

  const rtAO = new THREE.WebGLRenderTarget(aoWidth, aoHeight, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false
  });
  const rtAOBlur = new THREE.WebGLRenderTarget(aoWidth, aoHeight, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false
  });
  const rtBloom = new THREE.WebGLRenderTarget(bloomWidth, bloomHeight, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false
  });
  rtAO.texture.colorSpace = THREE.LinearSRGBColorSpace;
  rtAOBlur.texture.colorSpace = THREE.LinearSRGBColorSpace;
  rtBloom.texture.colorSpace = THREE.LinearSRGBColorSpace;
  rtBloom.texture.minFilter = THREE.LinearFilter;
  rtBloom.texture.magFilter = THREE.LinearFilter;
  rtBloom.texture.generateMipmaps = false;

  const quadVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

  function fullscreenMaterial(fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: quadVertex,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
  }

  const depthFunctions = `
uniform sampler2D tDepth;
uniform mat4 uProjectionInverse;
float depthAt(vec2 uv) {
  return texture2D(tDepth, uv).x;
}
vec3 viewPosition(vec2 uv) {
  float depth = depthAt(uv);
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 view = uProjectionInverse * clip;
  return view.xyz / view.w;
}`;

  const aoFragment = `
varying vec2 vUv;
uniform mat4 uProjection;
uniform vec2 uScreenSize;
${depthFunctions}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453);
}
void main() {
  if (depthAt(vUv) >= 0.999999) {
    gl_FragColor = vec4(1.0);
    return;
  }
  vec3 position = viewPosition(vUv);
  vec3 normal = cross(dFdx(position), dFdy(position));
  float normalLength = length(normal);
  normal = normalLength > 1e-8 ? normal / normalLength : vec3(0.0, 0.0, 1.0);
  if (dot(normal, -position) < 0.0) normal = -normal;
  float radiusPx = min(60.0, 1.2 * uProjection[1][1] * 0.5 * uScreenSize.y / max(-position.z, 0.1));
  float angle = hash12(gl_FragCoord.xy) * 6.2831853;
  float occlusion = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float a = angle + fi * 2.39996323;
    float r = sqrt((fi + 0.5) / 10.0);
    vec2 offset = vec2(cos(a), sin(a)) * r;
    vec2 sampleUv = vUv + offset * vec2(radiusPx / uScreenSize.x, radiusPx / uScreenSize.y);
    if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) continue;
    if (depthAt(sampleUv) >= 0.999999) continue;
    vec3 samplePosition = viewPosition(sampleUv);
    vec3 delta = samplePosition - position;
    float distance = length(delta);
    if (distance < 0.02 || distance > 1.2) continue;
    float facing = dot(normal, delta / max(distance, 1e-4));
    if (facing <= 0.0) continue;
    occlusion += facing * (1.0 - smoothstep(0.0, 1.2, distance));
  }
  float ao = 1.0 - clamp(occlusion * 0.12, 0.0, 0.65);
  float cameraDistance = length(position);
  ao = mix(1.0, ao, 1.0 - smoothstep(150.0, 400.0, cameraDistance));
  gl_FragColor = vec4(vec3(ao), 1.0);
}`;

  const blurFragment = `
varying vec2 vUv;
uniform sampler2D tAO;
uniform vec2 uTexel;
${depthFunctions}
void main() {
  if (depthAt(vUv) >= 0.999999) {
    gl_FragColor = vec4(1.0);
    return;
  }
  vec3 center = viewPosition(vUv);
  vec3 sum = vec3(0.0);
  float weights = 0.0;
  for (int x = 0; x < 4; x++) {
    for (int y = 0; y < 4; y++) {
      vec2 pixel = vec2(float(x), float(y)) - 1.5;
      vec2 sampleUv = vUv + pixel * uTexel;
      if (depthAt(sampleUv) >= 0.999999) continue;
      vec3 samplePosition = viewPosition(sampleUv);
      float depthDelta = abs(samplePosition.z - center.z);
      float weight = exp(-depthDelta * 2.0) * exp(-dot(pixel, pixel) * 0.25);
      sum += texture2D(tAO, sampleUv).rgb * weight;
      weights += weight;
    }
  }
  gl_FragColor = vec4(weights > 0.0 ? sum / weights : vec3(1.0), 1.0);
}`;

  const bloomFragment = `
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tAO;
uniform float uAOEnabled;
void main() {
  vec3 color = texture2D(tScene, vUv).rgb;
  float ao = mix(1.0, texture2D(tAO, vUv).r, uAOEnabled);
  vec3 bloomSource = min(color * ao, vec3(4.0));
  gl_FragColor = vec4(bloomSource, 1.0);
}`;

  const finalFragment = `
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tAO;
uniform sampler2D tBloom;
uniform float uAOEnabled;
uniform float uBloomEnabled;
uniform vec2 uResolution;
uniform float uTime;
uniform float uExposure;
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453);
}
void main() {
  vec3 color = texture2D(tScene, vUv).rgb;
  float ao = mix(1.0, texture2D(tAO, vUv).r, uAOEnabled);
  color *= ao;
  if (uBloomEnabled > 0.5) color += texture2D(tBloom, vUv).rgb;
  color *= uExposure;
  color = aces(color);
  vec3 srgb = mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), color));
  float luma = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadowTint = vec3(0.94, 0.98, 1.06);
  vec3 highlightTint = vec3(1.06, 1.02, 0.96);
  srgb *= mix(shadowTint, highlightTint, smoothstep(0.1, 0.9, luma));
  srgb = mix(vec3(luma), srgb, 1.10);
  srgb = clamp(srgb, 0.0, 1.0);
  srgb = mix(srgb, srgb * srgb * (3.0 - 2.0 * srgb), 0.15);
  vec2 q = vUv - 0.5;
  srgb *= 1.0 - 0.12 * dot(q, q);
  float grain = (hash12(gl_FragCoord.xy + uTime * uResolution) - 0.5) * 0.004;
  srgb = 0.015 + 0.985 * clamp(srgb + grain, 0.0, 1.0);
  gl_FragColor = vec4(srgb, 1.0);
}`;

  const aoMaterial = fullscreenMaterial(aoFragment, {
    tDepth: { value: rtScene.depthTexture },
    uProjectionInverse: { value: new THREE.Matrix4() },
    uProjection: { value: new THREE.Matrix4() },
    uScreenSize: { value: new THREE.Vector2(width, height) }
  });
  const blurMaterial = fullscreenMaterial(blurFragment, {
    tDepth: { value: rtScene.depthTexture },
    tAO: { value: rtAO.texture },
    uProjectionInverse: { value: new THREE.Matrix4() },
    uTexel: { value: new THREE.Vector2(1 / aoWidth, 1 / aoHeight) }
  });
  const bloomMaterial = fullscreenMaterial(bloomFragment, {
    tScene: { value: rtScene.texture },
    tAO: { value: rtAOBlur.texture },
    uAOEnabled: { value: 1 }
  });
  const bloom = new UnrealBloomPass(new THREE.Vector2(bloomWidth, bloomHeight), 0.22, 0.9, 1.2);
  bloom.compositeMaterial.uniforms.bloomFactors.value = [0.0, 0.0, 0.0, 0.35, 1.0];
  bloom.renderToScreen = false;
  const finalMaterial = fullscreenMaterial(finalFragment, {
    tScene: { value: rtScene.texture },
    tAO: { value: rtAOBlur.texture },
    tBloom: { value: bloom.renderTargetsHorizontal[0].texture },
    uAOEnabled: { value: 1 },
    uBloomEnabled: { value: 1 },
    uResolution: { value: new THREE.Vector2(width, height) },
    uTime: { value: 0 },
    uExposure: { value: 0.8 }
  });

  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
  quad.frustumCulled = false;
  quadScene.add(quad);

  function drawQuad(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
  }

  function resizePost() {
    const drawingSize = renderer.getDrawingBufferSize(new THREE.Vector2());
    width = Math.max(1, Math.floor(drawingSize.x));
    height = Math.max(1, Math.floor(drawingSize.y));
    aoWidth = Math.max(1, Math.floor(width / 4));
    aoHeight = Math.max(1, Math.floor(height / 4));
    bloomWidth = Math.max(1, Math.floor(width / 4));
    bloomHeight = Math.max(1, Math.floor(height / 4));
    rtScene.setSize(width, height);
    rtScene.depthTexture.image.width = width;
    rtScene.depthTexture.image.height = height;
    rtScene.depthTexture.needsUpdate = true;
    rtAO.setSize(aoWidth, aoHeight);
    rtAOBlur.setSize(aoWidth, aoHeight);
    rtBloom.setSize(bloomWidth, bloomHeight);
    bloom.setSize(bloomWidth, bloomHeight);
    aoMaterial.uniforms.uScreenSize.value.set(width, height);
    blurMaterial.uniforms.uTexel.value.set(1 / aoWidth, 1 / aoHeight);
    finalMaterial.uniforms.uResolution.value.set(width, height);
    finalMaterial.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture;
  }

  window.__quality = { ...(window.__quality || {}), ao: true, bloom: true };
  window.__render = () => {
    aoMaterial.uniforms.uProjection.value.copy(camera.projectionMatrix);
    aoMaterial.uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
    blurMaterial.uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
    finalMaterial.uniforms.uTime.value = performance.now() * 0.001;
    renderer.autoClear = false;
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera);
    if (window.__quality.ao) {
      drawQuad(aoMaterial, rtAO);
      drawQuad(blurMaterial, rtAOBlur);
    }
    const aoEnabled = window.__quality.ao ? 1 : 0;
    bloomMaterial.uniforms.uAOEnabled.value = aoEnabled;
    drawQuad(bloomMaterial, rtBloom);
    const bloomEnabled = window.__quality.bloom ? 1 : 0;
    if (window.__quality.bloom) bloom.render(renderer, null, rtBloom, 0, false);
    finalMaterial.uniforms.uAOEnabled.value = aoEnabled;
    finalMaterial.uniforms.uBloomEnabled.value = bloomEnabled;
    drawQuad(finalMaterial, null);
    renderer.setRenderTarget(null);
  };

  window.addEventListener('resize', resizePost);
  resizePost();
}
