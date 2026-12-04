import * as THREE from 'three';

function createVolumetricBeamMaterial(colorHex = 0x89b8e6, opacity = 0.085) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.7);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(uTime * 0.65 + vUv.x * 12.0 + vUv.y * 4.0);
        float alpha = fresnel * verticalFade * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function createBronzeDing(matBronze, matEmber) {
  const ding = new THREE.Group();
  ding.name = 'qinBronzeDing';

  // Sculpted cauldron bowl (LatheGeometry with waist & rolled rim)
  const pts = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.22, 0.35),
    new THREE.Vector2(0.36, 0.44),
    new THREE.Vector2(0.42, 0.62),
    new THREE.Vector2(0.39, 0.78),
    new THREE.Vector2(0.45, 0.82),
    new THREE.Vector2(0.45, 0.86),
    new THREE.Vector2(0.36, 0.86),
    new THREE.Vector2(0.34, 0.74),
    new THREE.Vector2(0.0, 0.68),
  ];
  const bowlGeo = new THREE.LatheGeometry(pts, 32);
  const bowl = new THREE.Mesh(bowlGeo, matBronze);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  ding.add(bowl);

  // 3 sturdy curved Qin tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.29, 0.45, Math.sin(a) * 0.29),
      new THREE.Vector3(Math.cos(a) * 0.33, 0.25, Math.sin(a) * 0.33),
      new THREE.Vector3(Math.cos(a) * 0.30, 0.02, Math.sin(a) * 0.30),
    ]);
    const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 12, 0.055, 12, false), matBronze);
    leg.castShadow = true;
    ding.add(leg);
  }

  // Twin upright rectangular handles (双耳)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(sx * 0.42, 0.94, 0);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.045), matBronze);
    barL.position.z = -0.075;
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.045), matBronze);
    barR.position.z = 0.075;
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.20), matBronze);
    barTop.position.y = 0.08;
    ear.add(barL, barR, barTop);
    ear.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    ding.add(ear);
  }

  // Smoldering incense ember disc inside
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), matEmber);
  ember.rotation.x = -Math.PI / 2;
  ember.position.y = 0.74;
  ding.add(ember);

  return ding;
}

function createBranchingPalaceLamp(matBronze, matFlame, withPointLight = true) {
  const lamp = new THREE.Group();
  lamp.name = 'qinPalaceLamp';

  // Weighted tiered base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 0.14, 24), matBronze);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  lamp.add(base);

  // Tall fluted bronze shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.056, 1.85, 16), matBronze);
  shaft.position.y = 1.02;
  shaft.castShadow = true;
  lamp.add(shaft);

  // Branching lamp arms & shallow oil cups with flames
  const flames = [];
  const tiers = [
    { y: 1.35, r: 0.28, count: 3, rotOffset: 0 },
    { y: 1.78, r: 0.22, count: 2, rotOffset: Math.PI / 4 },
  ];

  for (const tier of tiers) {
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + tier.rotOffset;
      const dx = Math.cos(a) * tier.r;
      const dz = Math.sin(a) * tier.r;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, tier.y - 0.12, 0),
        new THREE.Vector3(dx * 0.6, tier.y - 0.05, dz * 0.6),
        new THREE.Vector3(dx, tier.y + 0.06, dz),
      ]);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.014, 8, false), matBronze);
      lamp.add(branch);

      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.04, 0.035, 16), matBronze);
      dish.position.set(dx, tier.y + 0.075, dz);
      lamp.add(dish);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 10), matFlame);
      flame.position.set(dx, tier.y + 0.125, dz);
      lamp.add(flame);
      flames.push(flame);
    }
  }

  // Top finial cup
  const topDish = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.04, 18), matBronze);
  topDish.position.y = 1.97;
  lamp.add(topDish);
  const topFlame = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.095, 10), matFlame);
  topFlame.position.y = 2.03;
  lamp.add(topFlame);
  flames.push(topFlame);

  let pointLight = null;
  if (withPointLight) {
    pointLight = new THREE.PointLight(0xff9238, 4.2, 13.5, 1.8);
    pointLight.position.set(0, 2.08, 0);
    lamp.add(pointLight);
  }

  return { lamp, flames, pointLight };
}

function createDouGongCluster(matDarkWood, matVermilion, matGold) {
  // Qin/Han-inspired stepped bracket assembly supporting crossbeams
  const g = new THREE.Group();
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.76), matDarkWood);
  baseBlock.position.y = 0.11;
  g.add(baseBlock);

  for (let tier = 0; tier < 3; tier++) {
    const w = 1.12 + tier * 0.44;
    const y = 0.30 + tier * 0.22;
    const armX = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.28), matVermilion);
    armX.position.y = y;
    const armZ = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, w), matVermilion);
    armZ.position.y = y;
    g.add(armX, armZ);

    // Small gold-trimmed bearing blocks (升)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.24), matGold);
    cap.position.set(w * 0.42, y + 0.11, 0);
    const cap2 = cap.clone();
    cap2.position.set(-w * 0.42, y + 0.11, 0);
    g.add(cap, cap2);
  }
  return g;
}

export function createQinPalace(textures) {
  const group = new THREE.Group();
  group.name = 'xianyangPalace';

  const {
    floorTiles,
    qinStone,
    danbiRelief,
    lacquerPillar,
    bronze,
    imperialScreen,
    imperialBrocade,
    glowSprite,
  } = textures;

  const matFloor = new THREE.MeshStandardMaterial({
    map: floorTiles.map,
    normalMap: floorTiles.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: floorTiles.roughnessMap,
    roughness: 0.95,
    metalness: 0.08,
    envMapIntensity: 1.05,
  });

  const matStone = new THREE.MeshStandardMaterial({
    map: qinStone.map,
    normalMap: qinStone.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: qinStone.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });

  const matDanbi = new THREE.MeshStandardMaterial({
    map: danbiRelief.map,
    normalMap: danbiRelief.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: danbiRelief.roughnessMap,
    roughness: 0.9,
    metalness: 0.06,
  });

  const matPillar = new THREE.MeshPhysicalMaterial({
    map: lacquerPillar.map,
    normalMap: lacquerPillar.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: lacquerPillar.roughnessMap,
    roughness: 0.85,
    metalness: 0.04,
    clearcoat: 0.36,
    clearcoatRoughness: 0.34,
  });

  const matDarkWood = new THREE.MeshStandardMaterial({
    color: 0x181312,
    roughness: 0.72,
    metalness: 0.06,
  });

  const matWall = new THREE.MeshStandardMaterial({
    color: 0x161920,
    normalMap: qinStone.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.88,
    metalness: 0.02,
  });

  const matBronze = new THREE.MeshStandardMaterial({
    map: bronze.map,
    normalMap: bronze.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: bronze.roughnessMap,
    metalnessMap: bronze.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
  });

  const matGoldTrim = new THREE.MeshStandardMaterial({
    color: 0xc89a42,
    roughness: 0.34,
    metalness: 0.88,
  });

  const matFlame = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: new THREE.Color(0xff8a24),
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });

  const matEmber = new THREE.MeshStandardMaterial({
    color: 0x3b1208,
    emissive: new THREE.Color(0xff420e),
    emissiveIntensity: 1.6,
    roughness: 0.85,
  });

  // =========================================================
  // 1. GRAND FLOOR & 3-TIER STEPPED STONE DAIS (daisTopY = 0.66)
  // =========================================================
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 44), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const daisGroup = new THREE.Group();
  daisGroup.name = 'imperialDais';
  group.add(daisGroup);

  const tiers = [
    { w: 7.4, h: 0.22, d: 6.2, y: 0.11 },
    { w: 6.1, h: 0.22, d: 5.2, y: 0.33 },
    { w: 4.9, h: 0.22, d: 4.2, y: 0.55 },
  ];
  for (const t of tiers) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), matStone);
    slab.position.set(0, t.y, -0.1);
    slab.castShadow = true;
    slab.receiveShadow = true;
    daisGroup.add(slab);
  }

  // Front steps (+Z side) + central carved Danbi ramp (丹陛石)
  for (let s = 0; s < 6; s++) {
    const stepW = 2.8;
    const stepD = 0.30;
    const stepH = 0.11;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, stepH, stepD), matStone);
    step.position.set(0, stepH * 0.5 + s * stepH, 3.0 - s * stepD);
    step.castShadow = true;
    step.receiveShadow = true;
    daisGroup.add(step);
  }

  // Inclined central carved Danbi stone dragon relief
  const danbiLen = 1.95;
  const danbiGeo = new THREE.BoxGeometry(1.45, 0.14, danbiLen);
  const danbi = new THREE.Mesh(danbiGeo, matDanbi);
  danbi.position.set(0, 0.34, 2.30);
  danbi.rotation.x = -0.34;
  danbi.castShadow = true;
  danbi.receiveShadow = true;
  daisGroup.add(danbi);

  // Carved Qin Stone Balustrades around Dais sides & back
  const addBalustradeRun = (x0, z0, x1, z1, posts) => {
    const yBase = 0.66;
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.14), matStone);
      post.position.set(px, yBase + 0.33, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      daisGroup.add(post);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.10, 8), matBronze);
      cap.position.set(px, yBase + 0.71, pz);
      daisGroup.add(cap);
    }
    const len = Math.hypot(x1 - x0, z1 - z0);
    const angle = Math.atan2(x1 - x0, z1 - z0);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, len), matStone);
    rail.position.set((x0 + x1) / 2, yBase + 0.25, (z0 + z1) / 2);
    rail.rotation.y = angle;
    rail.castShadow = true;
    rail.receiveShadow = true;
    daisGroup.add(rail);
  };

  addBalustradeRun(-2.35, -2.05, 2.35, -2.05, 4);
  addBalustradeRun(-2.35, -2.05, -2.35, 1.85, 4);
  addBalustradeRun(2.35, -2.05, 2.35, 1.85, 4);

  // =========================================================
  // 2. IMPERIAL 5-PANEL LACQUERED SCREEN (屏风 / 扆)
  // =========================================================
  const screenGroup = new THREE.Group();
  screenGroup.name = 'imperialScreen';
  screenGroup.position.set(0, 0.66, -1.42);
  group.add(screenGroup);

  const matScreenArt = new THREE.MeshPhysicalMaterial({
    map: imperialScreen,
    roughness: 0.30,
    metalness: 0.16,
    clearcoat: 0.75,
    clearcoatRoughness: 0.2,
  });

  const panelConfigs = [
    { w: 1.75, h: 3.15, x: 0, z: 0, ry: 0 },
    { w: 0.92, h: 2.95, x: -1.28, z: 0.22, ry: 0.36 },
    { w: 0.92, h: 2.95, x: 1.28, z: 0.22, ry: -0.36 },
    { w: 0.80, h: 2.75, x: -1.98, z: 0.65, ry: 0.72 },
    { w: 0.80, h: 2.75, x: 1.98, z: 0.65, ry: -0.72 },
  ];

  for (const cfg of panelConfigs) {
    const pGroup = new THREE.Group();
    pGroup.position.set(cfg.x, cfg.h / 2 + 0.08, cfg.z);
    pGroup.rotation.y = cfg.ry;

    // Vermilion lacquer frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.12, cfg.h + 0.12, 0.075), matPillar);
    frame.castShadow = true;
    frame.receiveShadow = true;
    pGroup.add(frame);

    // Front gold-on-obsidian artwork face
    const artFront = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w - 0.04, cfg.h - 0.06), matScreenArt);
    artFront.position.z = 0.04;
    pGroup.add(artFront);

    const artBack = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w - 0.04, cfg.h - 0.06), matScreenArt);
    artBack.position.z = -0.04;
    artBack.rotation.y = Math.PI;
    pGroup.add(artBack);

    // Gold pediment rail & bronze foot shoes
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.16, 0.08, 0.10), matGoldTrim);
    topCap.position.y = cfg.h / 2 + 0.08;
    pGroup.add(topCap);

    screenGroup.add(pGroup);
  }

  // =========================================================
  // 3. 16 TOWERING VERMILION PILLARS, DOUGONG, BEAMS & CEILING
  // =========================================================
  const pillarGeo = new THREE.CylinderGeometry(0.39, 0.43, 9.2, 24);
  const plinthGeo = new THREE.CylinderGeometry(0.54, 0.64, 0.28, 8);
  const collarGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.24, 24);

  const xCols = [-9.6, -4.7, 4.7, 9.6];
  const zRows = [-9.2, -3.2, 3.2, 9.2];

  for (const px of xCols) {
    for (const pz of zRows) {
      const pGroup = new THREE.Group();
      pGroup.position.set(px, 0, pz);

      const plinth = new THREE.Mesh(plinthGeo, matStone);
      plinth.position.y = 0.14;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      pGroup.add(plinth);

      const baseCollar = new THREE.Mesh(collarGeo, matBronze);
      baseCollar.position.y = 0.36;
      pGroup.add(baseCollar);

      const shaft = new THREE.Mesh(pillarGeo, matPillar);
      shaft.position.y = 4.95;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pGroup.add(shaft);

      const topCollar = new THREE.Mesh(collarGeo, matBronze);
      topCollar.position.y = 9.25;
      pGroup.add(topCollar);

      const dougong = createDouGongCluster(matDarkWood, matPillar, matGoldTrim);
      dougong.position.y = 9.40;
      pGroup.add(dougong);

      group.add(pGroup);
    }
  }

  // Longitudinal & Transverse Roof Beams + Dark Coffered Ceiling
  for (const px of xCols) {
    const longBeam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 26), matDarkWood);
    longBeam.position.set(px, 10.3, 0);
    group.add(longBeam);
  }
  for (const pz of zRows) {
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(22, 0.62, 0.52), matDarkWood);
    crossBeam.position.set(0, 10.45, pz);
    group.add(crossBeam);
  }

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(36, 44), matDarkWood);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 11.1;
  group.add(ceiling);

  // =========================================================
  // 4. HALL WALLS & HIGH CLERESTORY LATTICE WINDOWS (高窗)
  // =========================================================
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(34, 11.5, 0.8), matWall);
  backWall.position.set(0, 5.75, -13.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  const sideWallGeo = new THREE.BoxGeometry(0.8, 11.5, 42);
  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(sideWallGeo, matWall);
    sw.position.set(sx * 14.5, 5.75, 0);
    sw.receiveShadow = true;
    group.add(sw);
  }

  // Glowing misty clerestory lattice windows high on left & right walls
  const matMoonWindow = new THREE.MeshStandardMaterial({
    color: 0x9ac6f2,
    emissive: new THREE.Color(0x6fa4da),
    emissiveIntensity: 1.5,
    roughness: 0.4,
  });
  for (const sx of [-1, 1]) {
    for (const wz of [-3.2, 3.2]) {
      const winGroup = new THREE.Group();
      winGroup.position.set(sx * 14.0, 7.6, wz);
      winGroup.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;

      const glowPane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), matMoonWindow);
      winGroup.add(glowPane);

      // Qin vertical wooden lattice bars (直棂窗)
      for (let b = -4; b <= 4; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.12), matDarkWood);
        bar.position.set(b * 0.34, 0, 0.05);
        winGroup.add(bar);
      }
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), matDarkWood);
      hBar.position.set(0, 0, 0.05);
      winGroup.add(hBar);

      group.add(winGroup);
    }
  }

  // =========================================================
  // 5. HANGING BLACK & GOLD IMPERIAL BANNERS (玄色大幛)
  // =========================================================
  const matBanner = new THREE.MeshPhysicalMaterial({
    map: imperialBrocade.black.map,
    normalMap: imperialBrocade.black.normalMap,
    roughnessMap: imperialBrocade.black.roughnessMap,
    metalnessMap: imperialBrocade.black.metalnessMap,
    roughness: 1.0,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });

  const banners = [];
  const bannerPositions = [
    [-4.7, 9.0, -6.2],
    [4.7, 9.0, -6.2],
    [-4.7, 9.0, 0.0],
    [4.7, 9.0, 0.0],
    [-4.7, 9.0, 6.2],
    [4.7, 9.0, 6.2],
  ];
  for (const [bx, by, bz] of bannerPositions) {
    const bPivot = new THREE.Group();
    bPivot.position.set(bx, by, bz);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 12), matGoldTrim);
    rod.rotation.z = Math.PI / 2;
    bPivot.add(rod);

    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 4.4, 8, 16), matBanner);
    cloth.position.y = -2.2;
    cloth.castShadow = true;
    bPivot.add(cloth);

    const bottomHem = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.04), matGoldTrim);
    bottomHem.position.y = -4.4;
    bPivot.add(bottomHem);

    group.add(bPivot);
    banners.push(bPivot);
  }

  // =========================================================
  // 6. BRONZE DING CAULDRONS & BRANCHING PALACE LAMPS
  // =========================================================
  const dingPositions = [
    [-3.4, 0, 3.3],
    [3.4, 0, 3.3],
    [-4.0, 0, 7.6],
    [4.0, 0, 7.6],
  ];
  const dingLocations = [];
  for (const [dx, dy, dz] of dingPositions) {
    const ding = createBronzeDing(matBronze, matEmber);
    ding.position.set(dx, dy, dz);
    group.add(ding);
    dingLocations.push(new THREE.Vector3(dx, dy + 0.85, dz));
  }

  const lampPositions = [
    [-2.7, 0.66, 1.35],
    [2.7, 0.66, 1.35],
    [-3.7, 0, -0.4],
    [3.7, 0, -0.4],
  ];
  const lampFlames = [];
  const lampLights = [];
  lampPositions.forEach(([lx, ly, lz], idx) => {
    const { lamp, flames, pointLight } = createBranchingPalaceLamp(
      matBronze,
      matFlame,
      idx < 2 // Use 2 key warm PointLights on dais to keep shader/pathtracer light budget crisp
    );
    lamp.position.set(lx, ly, lz);
    group.add(lamp);
    lampFlames.push(...flames);
    if (pointLight) {
      lampLights.push({
        light: pointLight,
        origBase: pointLight.intensity,
        base: pointLight.intensity,
      });
    }
  });

  // =========================================================
  // 7. CHINESE DREAMCORE RASTER-ONLY ATMOSPHERE (Hidden during Path Tracing)
  // =========================================================
  const rasterOnlyGroup = new THREE.Group();
  rasterOnlyGroup.name = 'dreamcoreAtmosphere';
  group.add(rasterOnlyGroup);

  const beamMats = [];
  const beamConfigs = [
    { pos: [-7.2, 4.4, -1.6], rot: [0.15, 0, -0.78], rTop: 0.9, rBot: 2.8, len: 13.5 },
    { pos: [-6.8, 4.5, 2.6], rot: [-0.08, 0, -0.76], rTop: 0.85, rBot: 2.6, len: 13.5 },
    { pos: [7.5, 4.6, -1.2], rot: [0.12, 0, 0.78], rTop: 0.8, rBot: 2.5, len: 13.5 },
  ];
  for (const bc of beamConfigs) {
    const mat = createVolumetricBeamMaterial(0x8bbbe8, 0.068);
    beamMats.push(mat);
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(bc.rTop, bc.rBot, bc.len, 24, 1, true),
      mat
    );
    cone.position.set(...bc.pos);
    cone.rotation.set(...bc.rot);
    rasterOnlyGroup.add(cone);
  }

  // Floating golden-pale dust motes in dreamcore moonlight
  const dustCount = 520;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = ((i * 73) % 100) / 100 * 14 - 7;
    dustPositions[i * 3 + 1] = 0.5 + (((i * 137) % 100) / 100) * 7.8;
    dustPositions[i * 3 + 2] = ((i * 211) % 100) / 100 * 15 - 6;
    dustSeeds[i] = (i * 0.618) % 6.28;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: glowSprite,
    color: 0xdcecff,
    size: 0.085,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  rasterOnlyGroup.add(dustPoints);

  // Soft rising incense wisps above bronze Ding cauldrons
  const incenseSprites = [];
  for (const loc of dingLocations) {
    for (let s = 0; s < 4; s++) {
      const spMat = new THREE.SpriteMaterial({
        map: glowSprite,
        color: 0xaabed6,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(spMat);
      sp.position.set(loc.x, loc.y + s * 0.36, loc.z);
      sp.scale.set(0.55 + s * 0.22, 0.55 + s * 0.22, 1);
      rasterOnlyGroup.add(sp);
      incenseSprites.push({ sp, base: loc.clone(), offset: s * 0.85 });
    }
  }

  function updateAtmosphere(time) {
    for (const m of beamMats) {
      m.uniforms.uTime.value = time;
    }

    // Subtle banner sway
    banners.forEach((b, idx) => {
      b.rotation.x = Math.sin(time * 0.55 + idx * 1.1) * 0.028;
      b.rotation.z = Math.cos(time * 0.42 + idx * 0.7) * 0.014;
    });

    // Flicker palace lamp flames
    lampFlames.forEach((fl, i) => {
      const flicker = 0.9 + 0.2 * Math.sin(time * 9.5 + i * 2.1) + 0.1 * Math.cos(time * 17 + i);
      fl.scale.set(1, flicker, 1);
    });
    lampLights.forEach((ll, i) => {
      ll.light.intensity = ll.base * (0.9 + 0.12 * Math.sin(time * 7.2 + i * 1.7));
    });

    // Drift dust motes
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      const s = dustSeeds[i];
      arr[i * 3] += Math.sin(time * 0.35 + s) * 0.0012;
      arr[i * 3 + 1] += Math.cos(time * 0.28 + s * 1.7) * 0.0014;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // Rise incense wisps
    for (const item of incenseSprites) {
      const cycle = (time * 0.28 + item.offset) % 3.2;
      item.sp.position.set(
        item.base.x + Math.sin(time * 0.8 + item.offset) * 0.12 * cycle,
        item.base.y + cycle * 0.65,
        item.base.z + Math.cos(time * 0.6 + item.offset) * 0.08 * cycle
      );
      const fade = Math.sin((cycle / 3.2) * Math.PI);
      item.sp.material.opacity = fade * 0.14;
      const sc = 0.45 + cycle * 0.36;
      item.sp.scale.set(sc, sc, 1);
    }
  }

  function setAtmosphereStrength({ lampMul = 1.0, beamMul = 1.0, beamColor = null } = {}) {
    for (const ll of lampLights) {
      ll.base = ll.origBase * lampMul;
      ll.light.intensity = ll.base;
    }
    for (const m of beamMats) {
      m.uniforms.uOpacity.value = 0.068 * beamMul;
      if (beamColor) m.uniforms.uColor.value.set(beamColor);
    }
    dustMat.opacity = 0.52 * Math.min(1.5, Math.max(0.1, beamMul));
  }

  return {
    group,
    daisTopY: 0.66,
    rasterOnlyGroup,
    updateAtmosphere,
    setAtmosphereStrength,
  };
}
