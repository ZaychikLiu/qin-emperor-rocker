import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WebGLPathTracer } from 'three-gpu-pathtracer';

import './style.css';
import {
  createImperialBrocadeTextures,
  createEmperorSkinTextures,
  createCheapPlasticTextures,
  createKiddyStickerTexture,
  createPleasantGoatFaceTexture,
  createQinFloorTileTextures,
  createQinStoneTextures,
  createDanbiReliefTextures,
  createQinLacquerPillarTextures,
  createQinBronzeTextures,
  createImperialScreenTexture,
  createDreamcoreEquirectEnvMap,
  createSoftGlowSpriteTexture,
} from './textures/proceduralTextures.js';
import { createQinPalace } from './models/qinPalace.js';
import { createRockingCar } from './models/rockingCar.js';
import { createQinEmperor } from './models/emperor.js';
import { RideMotionController } from './animation/rideMotion.js';
import { KiddyMusicSynth } from './audio/kiddyMusic.js';
import { ShowcaseRecorder } from './video/showcaseRecorder.js';

const container = document.getElementById('canvas-container');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const ptStatus = document.getElementById('pt-status');
const btnRenderMode = document.getElementById('btn-render-mode');
const btnDreamcoreFilter = document.getElementById('btn-dreamcore-filter');
const dreamcoreVignette = document.getElementById('dreamcore-vignette');
const btnRecordVideo = document.getElementById('btn-record-video');
const btnCoin = document.getElementById('btn-coin');
const btnMusic = document.getElementById('btn-music');
const btnVocalMode = document.getElementById('btn-vocal-mode');
const sliderSpeed = document.getElementById('slider-speed');
const valSpeed = document.getElementById('val-speed');
const sliderMoon = document.getElementById('slider-moon');
const valMoon = document.getElementById('val-moon');
const sliderKey = document.getElementById('slider-key');
const valKey = document.getElementById('val-key');
const sliderNeon = document.getElementById('slider-neon');
const valNeon = document.getElementById('val-neon');
const sliderLamp = document.getElementById('slider-lamp');
const valLamp = document.getElementById('val-lamp');
const sliderFog = document.getElementById('slider-fog');
const valFog = document.getElementById('val-fog');
const sliderExposure = document.getElementById('slider-exposure');
const valExposure = document.getElementById('val-exposure');
const sliderAo = document.getElementById('slider-ao');
const valAo = document.getElementById('val-ao');
const btnToggleHud = document.getElementById('btn-toggle-hud');
const hudEl = document.getElementById('hud');
const lyricBar = document.getElementById('lyric-bar');
const lyricSong = document.getElementById('lyric-song');
const lyricText = document.getElementById('lyric-text');

// 1. Renderer
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

// 2. Scene, Environment & Dreamcore Fog
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090c13);
const dreamcoreFog = new THREE.FogExp2(0x0b0f17, 0.026);
scene.fog = dreamcoreFog;

const envMap = createDreamcoreEquirectEnvMap();
scene.environment = envMap;
scene.environmentIntensity = 0.92;

// 3. Camera & OrbitControls
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 90);
camera.position.set(2.35, 2.35, 3.35);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.55, 0.22);
controls.minDistance = 0.55;
controls.maxDistance = 16;
controls.maxPolarAngle = Math.PI * 0.49;
controls.update();

// 4. Lighting Rig (Dreamcore Moonlit Clerestory + Warm Imperial Key + Rim)
const hemiLight = new THREE.HemisphereLight(0x6380a6, 0x261a14, 0.62);
scene.add(hemiLight);

const moonDirLight = new THREE.DirectionalLight(0x9ec5f2, 1.95);
moonDirLight.position.set(-6.5, 9.2, 5.2);
moonDirLight.castShadow = true;
moonDirLight.shadow.mapSize.set(2048, 2048);
moonDirLight.shadow.camera.near = 1.0;
moonDirLight.shadow.camera.far = 26;
moonDirLight.shadow.camera.left = -8;
moonDirLight.shadow.camera.right = 8;
moonDirLight.shadow.camera.top = 8;
moonDirLight.shadow.camera.bottom = -8;
moonDirLight.shadow.bias = -0.0005;
moonDirLight.shadow.normalBias = 0.035;
scene.add(moonDirLight);

// Soft warm imperial spotlight framing Qin Shi Huang & Pleasant Goat
const imperialKeySpot = new THREE.SpotLight(0xffbe7a, 14, 18, Math.PI / 4.6, 0.78, 1.6);
imperialKeySpot.position.set(2.5, 4.2, 3.8);
imperialKeySpot.target.position.set(0, 1.55, 0.2);
imperialKeySpot.castShadow = true;
imperialKeySpot.shadow.mapSize.set(1024, 1024);
imperialKeySpot.shadow.bias = -0.0004;
imperialKeySpot.shadow.normalBias = 0.032;
scene.add(imperialKeySpot);
scene.add(imperialKeySpot.target);

// Cool slate rim light separating black robe & crown from obsidian screen
const rimLight = new THREE.DirectionalLight(0x6990c9, 0.85);
rimLight.position.set(1.5, 4.2, -3.5);
scene.add(rimLight);

// 5. Generate Procedural PBR Textures & Build Models
const textures = {
  imperialBrocade: createImperialBrocadeTextures(maxAnisotropy),
  emperorSkin: createEmperorSkinTextures(maxAnisotropy),
  plasticWhite: createCheapPlasticTextures('#f0e7d0', 0.68, 101, maxAnisotropy),
  plasticBlue: createCheapPlasticTextures('#3f9fd6', 0.62, 202, maxAnisotropy),
  plasticYellow: createCheapPlasticTextures('#e8c34a', 0.60, 303, maxAnisotropy),
  stickerSide: createKiddyStickerTexture('side', maxAnisotropy),
  stickerCoin: createKiddyStickerTexture('coin', maxAnisotropy),
  stickerDash: createKiddyStickerTexture('dash', maxAnisotropy),
  goatFace: createPleasantGoatFaceTexture(maxAnisotropy),
  floorTiles: createQinFloorTileTextures(maxAnisotropy),
  qinStone: createQinStoneTextures(maxAnisotropy),
  danbiRelief: createDanbiReliefTextures(maxAnisotropy),
  lacquerPillar: createQinLacquerPillarTextures(maxAnisotropy),
  bronze: createQinBronzeTextures(maxAnisotropy),
  imperialScreen: createImperialScreenTexture(maxAnisotropy),
  glowSprite: createSoftGlowSpriteTexture(),
};

const palace = createQinPalace(textures);
scene.add(palace.group);

const rockingCar = createRockingCar(textures);
rockingCar.group.position.set(0, palace.daisTopY, 0.16);
scene.add(rockingCar.group);

const emperor = createQinEmperor(textures);
// Mount Emperor inside rockerPivot so he inherits rocking car base frame,
// then his coupled multi-body spring physics drives 前仰后合 & 2-bone handlebar IK!
rockingCar.rockerPivot.add(emperor.group);

// 6. Animation & Audio Controllers
const motionCtrl = new RideMotionController(rockingCar, emperor.rig);
const musicSynth = new KiddyMusicSynth();

// Initial step so pose + IK are settled on frame 0
motionCtrl.update(0.016, 0, 0.65);

// 7. Real-Time Post-Processing (PBR + GTAO + UnrealBloom + OutputPass)
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const drawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const gtaoPass = new GTAOPass(scene, camera, drawSize.x, drawSize.y);
gtaoPass.output = GTAOPass.OUTPUT.Default;
gtaoPass.blendIntensity = 0.78;
gtaoPass.updateGtaoMaterial({
  radius: 0.42,
  distanceExponent: 1.4,
  thickness: 1.15,
  samples: 16,
});
gtaoPass.updatePdMaterial({
  lumaPhi: 10,
  depthPhi: 2.0,
  normalPhi: 3.0,
  radius: 5,
  rings: 2,
  samples: 16,
});
// Hide raster-only dreamcore sprites & light-shaft cones during GTAO G-buffer pass
// so giant transparent quads never occlude ambient occlusion
const origGtaoRender = gtaoPass.render.bind(gtaoPass);
gtaoPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
  const prevVisible = palace.rasterOnlyGroup.visible;
  palace.rasterOnlyGroup.visible = false;
  origGtaoRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
  palace.rasterOnlyGroup.visible = prevVisible;
};
composer.addPass(gtaoPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(drawSize.x, drawSize.y),
  0.16, // restrained dreamcore halo only on LED bulbs & lamp flames
  0.42,
  0.96
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// 8. GPU Path Tracer (Lazy-initialized on toggle)
let pathTracer = null;
let pathTracingMode = false;
let pathTracerReady = false;
let pathTracerBusy = false;
const MAX_PT_SAMPLES = 256;
const savedClearcoatMap = new Map();

function applyPathTracerMaterialCompat() {
  savedClearcoatMap.clear();
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat && !savedClearcoatMap.has(mat) && 'clearcoat' in mat && mat.clearcoat > 0) {
        savedClearcoatMap.set(mat, {
          clearcoat: mat.clearcoat,
          roughness: mat.roughness,
        });
        // three-gpu-pathtracer@0.0.25 clearcoatInvBasis requires tangents; convert clearcoat sheen into specular roughness
        mat.clearcoat = 0;
        mat.roughness = Math.max(0.18, mat.roughness * 0.72);
      }
    }
  });
}

function restorePathTracerMaterialCompat() {
  for (const [mat, saved] of savedClearcoatMap.entries()) {
    mat.clearcoat = saved.clearcoat;
    mat.roughness = saved.roughness;
  }
  savedClearcoatMap.clear();
}

async function enablePathTracing() {
  if (pathTracerBusy) return;
  pathTracerBusy = true;
  pathTracingMode = true;
  btnRenderMode.classList.add('active');
  btnRenderMode.textContent = '⏳ 正在构建光线追踪 BVH…';
  ptStatus.textContent = '正在准备场景加速结构，请稍候…';

  // Hide raster-only dreamcore cones/sprites and fog for physical path tracing
  palace.rasterOnlyGroup.visible = false;
  scene.fog = null;
  applyPathTracerMaterialCompat();
  // Boost physical lights & environment IBL since HemisphereLight is raster-only
  scene.environmentIntensity = 2.0;
  moonDirLight.intensity = 3.2;
  imperialKeySpot.intensity = 36;

  if (!pathTracer) {
    pathTracer = new WebGLPathTracer(renderer);
    pathTracer.bounces = 4;
    pathTracer.transmissiveBounces = 3;
    pathTracer.filterGlossyFactor = 0.55;
    pathTracer.multipleImportanceSampling = true;
    pathTracer.renderScale = 0.75;
    pathTracer.renderDelay = 0;
    pathTracer.minSamples = 1;
    pathTracer.fadeDuration = 160;
    pathTracer.dynamicLowRes = false;
    pathTracer.rasterizeScene = true;
    pathTracer.textureSize.set(1024, 1024);
  }

  // Let status text paint first, then build BVH synchronously via setScene
  await new Promise((r) => setTimeout(r, 40));

  try {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    pathTracer.setScene(scene, camera);
    pathTracerReady = true;
    btnRenderMode.textContent = '✦ 返回实时渲染 (PBR+GTAO)';
    ptStatus.textContent = '路径追踪采样中: 0 / 256 SPP';
  } catch (err) {
    console.error('PathTracer init failed:', err);
    disablePathTracing();
    ptStatus.textContent = '路径追踪初始化失败，已回退实时渲染';
  } finally {
    pathTracerBusy = false;
  }
}

function disablePathTracing() {
  pathTracingMode = false;
  pathTracerReady = false;
  palace.rasterOnlyGroup.visible = true;
  scene.fog = dreamcoreFog;
  restorePathTracerMaterialCompat();
  scene.environmentIntensity = 0.92;
  applyLightingState();
  btnRenderMode.classList.remove('active');
  btnRenderMode.textContent = '✦ 切换路径追踪 (Path Tracing)';
  ptStatus.textContent = '实时 PBR + GTAO 环境光闭塞 + 梦核泛光';
}

// 8b. Lighting Presets & Live Parameter Sync
const LIGHTING_PRESETS = {
  dreamcore: {
    moon: 1.95,
    key: 14.0,
    neon: 1.0,
    lamp: 1.0,
    fog: 1.0,
    exposure: 1.12,
    ao: 0.78,
    bloom: 0.16,
    moonColor: '#9ec5f2',
    fogColor: '#0b0f17',
    beamColor: '#8bbbe8',
  },
  moonlight: {
    moon: 2.85,
    key: 7.0,
    neon: 1.25,
    lamp: 0.45,
    fog: 1.55,
    exposure: 1.08,
    ao: 0.86,
    bloom: 0.22,
    moonColor: '#6daeff',
    fogColor: '#07101f',
    beamColor: '#66aaff',
  },
  candle: {
    moon: 0.75,
    key: 24.0,
    neon: 0.55,
    lamp: 1.95,
    fog: 0.75,
    exposure: 1.18,
    ao: 0.72,
    bloom: 0.20,
    moonColor: '#ffcb8a',
    fogColor: '#140d0a',
    beamColor: '#ffc886',
  },
  disco: {
    moon: 0.55,
    key: 6.0,
    neon: 2.2,
    lamp: 0.35,
    fog: 1.25,
    exposure: 1.15,
    ao: 0.78,
    bloom: 0.26,
    moonColor: '#b48cff',
    fogColor: '#0d0816',
    beamColor: '#b690ff',
  },
};

const lightingState = { ...LIGHTING_PRESETS.dreamcore };

function syncLightingSliders() {
  sliderMoon.value = lightingState.moon;
  valMoon.textContent = lightingState.moon.toFixed(2);
  sliderKey.value = lightingState.key;
  valKey.textContent = lightingState.key.toFixed(1);
  sliderNeon.value = lightingState.neon;
  valNeon.textContent = lightingState.neon.toFixed(2);
  sliderLamp.value = lightingState.lamp;
  valLamp.textContent = lightingState.lamp.toFixed(2);
  sliderFog.value = lightingState.fog;
  valFog.textContent = lightingState.fog.toFixed(2);
  sliderExposure.value = lightingState.exposure;
  valExposure.textContent = lightingState.exposure.toFixed(2);
  sliderAo.value = lightingState.ao;
  valAo.textContent = lightingState.ao.toFixed(2);
}

function applyLightingState() {
  moonDirLight.color.set(lightingState.moonColor);
  moonDirLight.intensity = pathTracingMode ? lightingState.moon * 1.6 : lightingState.moon;
  imperialKeySpot.intensity = pathTracingMode ? lightingState.key * 2.5 : lightingState.key;

  dreamcoreFog.color.set(lightingState.fogColor);
  dreamcoreFog.density = 0.026 * lightingState.fog;
  scene.background.set(lightingState.fogColor).multiplyScalar(0.82);

  palace.setAtmosphereStrength({
    lampMul: lightingState.lamp,
    beamMul: lightingState.fog,
    beamColor: lightingState.beamColor,
  });

  renderer.toneMappingExposure = lightingState.exposure;
  gtaoPass.blendIntensity = lightingState.ao;
  bloomPass.strength = lightingState.bloom;

  if (pathTracingMode && pathTracerReady && pathTracer) {
    pathTracer.updateLights();
  }
  syncLightingSliders();
}

function applyLightingPreset(presetId) {
  const p = LIGHTING_PRESETS[presetId];
  if (!p) return;
  Object.assign(lightingState, p);
  document.querySelectorAll('.light-preset-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.light === presetId);
  });
  applyLightingState();
}

applyLightingState();

controls.addEventListener('change', () => {
  if (pathTracingMode && pathTracerReady && pathTracer) {
    pathTracer.updateCamera();
  }
});

// 9. Smooth Camera Presets
const CAMERA_PRESETS = {
  hero: {
    pos: new THREE.Vector3(2.35, 2.25, 3.45),
    target: new THREE.Vector3(-0.12, 1.50, 0.20),
  },
  face: {
    pos: new THREE.Vector3(0.46, 2.26, 1.18),
    target: new THREE.Vector3(-0.04, 2.04, 0.10),
  },
  ride: {
    pos: new THREE.Vector3(-1.72, 1.54, 1.85),
    target: new THREE.Vector3(0.0, 1.20, 0.24),
  },
  palace: {
    pos: new THREE.Vector3(3.6, 3.3, 8.6),
    target: new THREE.Vector3(0, 2.0, -0.4),
  },
  low: {
    pos: new THREE.Vector3(-1.85, 0.95, 2.75),
    target: new THREE.Vector3(0, 1.78, 0.08),
  },
};

let camTransition = null;

function flyToPreset(name) {
  const preset = CAMERA_PRESETS[name];
  if (!preset) return;
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === name);
  });
  camTransition = {
    startPos: camera.position.clone(),
    endPos: preset.pos.clone(),
    startTarget: controls.target.clone(),
    endTarget: preset.target.clone(),
    t: 0,
    duration: 0.95,
  };
}

// 10. UI Event Handlers
document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => flyToPreset(btn.dataset.cam));
});

btnToggleHud.addEventListener('click', () => {
  hudEl.classList.toggle('collapsed');
});

function updateCoinButtonUI() {
  const active = motionCtrl.isActive();
  btnCoin.textContent = active ? '⏸ 暂停摇摆 (投币待机)' : '🪙 投币启动摇摆';
}
updateCoinButtonUI();

btnCoin.addEventListener('click', async () => {
  const nextState = motionCtrl.toggleRun();
  const starting = nextState === 'starting' || nextState === 'running';
  rockingCar.setCoinDisplay(starting ? '01' : '00');
  musicSynth.playCoinClink(starting);
  if (starting && !musicSynth.isPlaying) {
    await musicSynth.start();
    btnMusic.textContent = '🎵 儿歌：播放中';
    btnMusic.classList.add('active');
  }
  updateCoinButtonUI();
});

function updateVocalButtonUI() {
  const v = musicSynth.vocalsEnabled;
  btnVocalMode.textContent = v ? '🗣️ 模式：带童声' : '🎼 模式：纯儿歌';
  btnVocalMode.classList.toggle('active', v);
}
updateVocalButtonUI();

btnVocalMode.addEventListener('click', () => {
  musicSynth.toggleVocals();
  updateVocalButtonUI();
});

btnMusic.addEventListener('click', async () => {
  const playing = await musicSynth.toggle();
  btnMusic.textContent = playing ? '🎵 儿歌：播放中' : '🎵 儿歌：关闭';
  btnMusic.classList.toggle('active', playing);
});

document.querySelectorAll('.track-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    document.querySelectorAll('.track-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const track = btn.dataset.track;
    musicSynth.setMode(track);
    if (!musicSynth.isPlaying) {
      await musicSynth.start(track === 'medley' ? 'jiazu' : track);
      btnMusic.textContent = '🎵 儿歌：播放中';
      btnMusic.classList.add('active');
    }
  });
});

document.querySelectorAll('.light-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyLightingPreset(btn.dataset.light));
});

const bindSlider = (el, key) => {
  el.addEventListener('input', (e) => {
    lightingState[key] = parseFloat(e.target.value);
    document.querySelectorAll('.light-preset-btn').forEach((b) => b.classList.remove('active'));
    applyLightingState();
  });
};
bindSlider(sliderMoon, 'moon');
bindSlider(sliderKey, 'key');
bindSlider(sliderNeon, 'neon');
bindSlider(sliderLamp, 'lamp');
bindSlider(sliderFog, 'fog');
bindSlider(sliderExposure, 'exposure');
bindSlider(sliderAo, 'ao');

let dreamcoreFilterOn = true;
btnDreamcoreFilter.addEventListener('click', () => {
  dreamcoreFilterOn = !dreamcoreFilterOn;
  dreamcoreVignette.classList.toggle('off', !dreamcoreFilterOn);
  btnDreamcoreFilter.textContent = dreamcoreFilterOn ? '🎞️ 梦核胶片：开启' : '🎞️ 梦核胶片：关闭';
  btnDreamcoreFilter.classList.toggle('active', dreamcoreFilterOn);
});

const showcaseRecorder = new ShowcaseRecorder({
  renderer,
  scene,
  camera,
  controls,
  motionCtrl,
  rockingCar,
  emperorRig: emperor.rig,
  musicSynth,
  lightingState,
  applyLightingState,
  applyLightingPreset,
  enablePathTracing,
  disablePathTracing,
  stepPathTracerSample: () => {
    if (pathTracer) pathTracer.renderSample();
  },
  getPathTracerSamples: () => (pathTracer ? Math.floor(pathTracer.samples) : 0),
  renderRealtimeFrame: () => {
    composer.render();
  },
  isDreamcoreFilterOn: () => dreamcoreFilterOn,
  onStatus: (msg) => {
    ptStatus.textContent = msg;
  },
  onComplete: () => {
    btnRecordVideo.classList.remove('recording');
    btnRecordVideo.textContent = '🎬 录制导演剪辑版 (49s)';
    btnMusic.textContent = musicSynth.isPlaying ? '🎵 儿歌：播放中' : '🎵 儿歌：关闭';
    btnMusic.classList.toggle('active', musicSynth.isPlaying);
    updateVocalButtonUI();
    updateCoinButtonUI();
  },
});

btnRecordVideo.addEventListener('click', async () => {
  if (showcaseRecorder.active) {
    showcaseRecorder.stop();
    return;
  }
  btnRecordVideo.classList.add('recording');
  btnRecordVideo.textContent = '⏹ 正在录制预览视频…';
  btnMusic.textContent = '🎵 儿歌：播放中';
  btnMusic.classList.add('active');
  await showcaseRecorder.start();
  updateVocalButtonUI();
  updateCoinButtonUI();
});

sliderSpeed.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  motionCtrl.setSpeedScale(val);
  valSpeed.textContent = `${val.toFixed(2)}×`;
});

btnRenderMode.addEventListener('click', () => {
  if (pathTracingMode) {
    disablePathTracing();
  } else {
    enablePathTracing();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    btnCoin.click();
  }
});

// Resize handling (composer.setSize automatically scales & resizes all passes by pixelRatio)
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  if (pathTracer) {
    pathTracer.updateCamera();
  }
});

// Expose debug handle for automated inspection & verification
window.__QIN_SCENE__ = {
  scene,
  camera,
  controls,
  flyToPreset,
  enablePathTracing,
  disablePathTracing,
  getPathTracerSamples: () => (pathTracer ? Math.floor(pathTracer.samples) : 0),
  isPathTracingReady: () => pathTracingMode && pathTracerReady,
};

// 11. Main Loop
const clock = new THREE.Clock();
let simTime = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  simTime += dt;

  if (showcaseRecorder.active && showcaseRecorder.isBakingPT) {
    return;
  }

  if (showcaseRecorder.active) {
    showcaseRecorder.step(dt);
  } else if (camTransition) {
    // Smooth camera preset transition
    camTransition.t += dt / camTransition.duration;
    const p = Math.min(1, camTransition.t);
    const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
    controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
    if (pathTracingMode && pathTracerReady && pathTracer) {
      pathTracer.updateCamera();
    }
    if (p >= 1) camTransition = null;
  }

  controls.update();

  if (pathTracingMode && pathTracerReady && pathTracer) {
    if (pathTracer.samples < MAX_PT_SAMPLES) {
      pathTracer.renderSample();
      const spp = Math.floor(pathTracer.samples);
      if (!showcaseRecorder.active) {
        ptStatus.textContent = `路径追踪收敛中: ${spp} / ${MAX_PT_SAMPLES} SPP`;
      }
    } else if (!showcaseRecorder.active) {
      ptStatus.textContent = `路径追踪已收敛: ${MAX_PT_SAMPLES} SPP`;
    }
  } else {
    const sync = musicSynth.getSync(simTime);
    motionCtrl.update(dt, sync.beatPhase, sync.energy, lightingState.neon);
    palace.updateAtmosphere(simTime);
    composer.render();
  }

  if (showcaseRecorder.active) {
    showcaseRecorder.compositeFrame();
  }

  // Live lyric bar visibility (hide browser HUD lyric bar during clean recording so video doesn't double-render)
  const ly = musicSynth.getCurrentLyric();
  if (musicSynth.isPlaying && ly.line && !showcaseRecorder.active) {
    lyricSong.textContent = ly.songTitle;
    lyricText.textContent = `♪ ${ly.line} ♪`;
    lyricBar.classList.remove('hidden');
  } else {
    lyricBar.classList.add('hidden');
  }
}

// Dismiss loading overlay after first render settles
requestAnimationFrame(() => {
  animate();
  setTimeout(() => {
    loadingText.textContent = '御驾已就位';
    loadingOverlay.classList.add('hidden');
  }, 220);
});
