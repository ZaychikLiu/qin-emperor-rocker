import * as THREE from 'three';

function gaussian(dx, dy, dz, sx, sy, sz) {
  const vx = dx / sx;
  const vy = dy / sy;
  const vz = dz / sz;
  return Math.exp(-(vx * vx + vy * vy + vz * vz));
}

function createSculptedHeadGeometry() {
  // High-density anatomical craniofacial surface (96x80) sculpted with smooth C2 Gaussian fields
  const uSegs = 96;
  const vSegs = 80;
  const geo = new THREE.SphereGeometry(0.105, uSegs, vSegs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    // 1. Cranial vault & jawline base proportions
    x *= 0.90;
    y *= 1.18;
    z *= 1.02;

    // Narrow temples slightly; broaden occiput slightly
    if (ny > 0.12 && nz > -0.2) {
      x *= 1.0 - 0.06 * Math.exp(-Math.pow((ny - 0.35) / 0.25, 2));
    }
    if (nz < -0.15) {
      z -= 0.012 * Math.exp(-Math.pow((ny - 0.1) / 0.55, 2));
    }

    // Taper lower face into strong square-rounded Qin imperial jaw & chin
    if (ny < -0.12) {
      const jawT = Math.min(1, (-ny - 0.12) / 0.85);
      x *= 1.0 - jawT * 0.28;
      // Strong mandibular angle around |x| ~ 0.055, y ~ -0.06
      const jawCorner = gaussian(Math.abs(x) - 0.048, y + 0.055, z - 0.01, 0.025, 0.025, 0.032);
      x += Math.sign(x) * jawCorner * 0.008;
      z += jawCorner * 0.006;
    }

    // Chin prominence & slight forward projection
    const chin = gaussian(x, y + 0.095, z - 0.068, 0.026, 0.022, 0.042);
    z += chin * 0.018;
    y -= chin * 0.006;

    // Only sculpt anterior facial features on front hemisphere (nz > -0.1)
    if (nz > -0.15) {
      const frontMask = Math.min(1, Math.max(0, (nz + 0.15) / 0.35));

      // Forehead fullness
      const forehead = gaussian(x, y - 0.062, z - 0.065, 0.056, 0.034, 0.05);
      z += forehead * 0.011 * frontMask;

      // Glabella & continuous brow ridge (stern imperial expression)
      const browL = gaussian(x - 0.026, y - 0.032, z - 0.085, 0.024, 0.011, 0.035);
      const browR = gaussian(x + 0.026, y - 0.032, z - 0.085, 0.024, 0.011, 0.035);
      const glabella = gaussian(x, y - 0.030, z - 0.088, 0.014, 0.010, 0.03);
      z += (browL + browR + glabella * 0.8) * 0.012 * frontMask;

      // Deeply sculpted orbital sockets (left & right)
      const socketL = gaussian(x - 0.030, y - 0.013, z - 0.086, 0.020, 0.015, 0.042);
      const socketR = gaussian(x + 0.030, y - 0.013, z - 0.086, 0.020, 0.015, 0.042);
      z -= (socketL + socketR) * 0.022 * frontMask;

      // Upper & lower eyelid ridges hugging eyeball position
      const upperLidL = gaussian(x - 0.030, y - 0.022, z - 0.085, 0.015, 0.0042, 0.028);
      const upperLidR = gaussian(x + 0.030, y - 0.022, z - 0.085, 0.015, 0.0042, 0.028);
      const lowerLidL = gaussian(x - 0.030, y - 0.004, z - 0.084, 0.014, 0.0038, 0.026);
      const lowerLidR = gaussian(x + 0.030, y - 0.004, z - 0.084, 0.014, 0.0038, 0.026);
      z += (upperLidL + upperLidR) * 0.009 + (lowerLidL + lowerLidR) * 0.005;

      // Zygomatic cheekbones
      const cheekL = gaussian(x - 0.048, y + 0.010, z - 0.068, 0.024, 0.020, 0.04);
      const cheekR = gaussian(x + 0.048, y + 0.010, z - 0.068, 0.024, 0.020, 0.04);
      z += (cheekL + cheekR) * 0.012 * frontMask;
      x += Math.sign(x) * (cheekL + cheekR) * 0.005;

      // Continuous sculpted nose: nasion -> bridge -> rounded tip -> alar wings -> nostril dimples
      const nasion = gaussian(x, y - 0.016, z - 0.09, 0.010, 0.011, 0.03);
      const bridge = gaussian(x, y + 0.002, z - 0.095, 0.0095, 0.018, 0.035);
      const noseTip = gaussian(x, y + 0.022, z - 0.098, 0.012, 0.012, 0.04);
      const alaL = gaussian(x - 0.014, y + 0.024, z - 0.092, 0.0085, 0.008, 0.03);
      const alaR = gaussian(x + 0.014, y + 0.024, z - 0.092, 0.0085, 0.008, 0.03);
      const nostrilL = gaussian(x - 0.008, y + 0.030, z - 0.096, 0.0045, 0.0045, 0.025);
      const nostrilR = gaussian(x + 0.008, y + 0.030, z - 0.096, 0.0045, 0.0045, 0.025);

      z += (nasion * 0.008 + bridge * 0.019 + noseTip * 0.027 + (alaL + alaR) * 0.010) * frontMask;
      y -= noseTip * 0.004;
      z -= (nostrilL + nostrilR) * 0.007 * frontMask;

      // Philtrum indentation (人中)
      const philtrum = gaussian(x, y + 0.038, z - 0.092, 0.0045, 0.009, 0.028);
      z -= philtrum * 0.0045 * frontMask;

      // Sculpted upper lip (Cupid's bow), mouth cleft, lower lip, labiomental sulcus
      const upperLipC = gaussian(x, y + 0.049, z - 0.090, 0.017, 0.0055, 0.03);
      const mouthCleft = gaussian(x, y + 0.055, z - 0.090, 0.022, 0.0026, 0.03);
      const lowerLip = gaussian(x, y + 0.062, z - 0.088, 0.016, 0.006, 0.03);
      const mentolabial = gaussian(x, y + 0.074, z - 0.084, 0.022, 0.007, 0.03);

      z += (upperLipC * 0.0105 + lowerLip * 0.011 - mouthCleft * 0.009 - mentolabial * 0.008) * frontMask;

      // Subtle nasolabial fold crease & buccal hollow for mature dignified realism
      const foldL = gaussian(x - 0.025, y + 0.035, z - 0.082, 0.009, 0.022, 0.03);
      const foldR = gaussian(x + 0.025, y + 0.035, z - 0.082, 0.009, 0.022, 0.03);
      z -= (foldL + foldR) * 0.0045 * frontMask;
    }

    pos.setXYZ(i, x, y, z);

    // Frontal cylindrical UV projection aligned with createEmperorSkinTextures()
    // Canvas y=0 is v=1 top; skin map centers face around u=0.5, v=0.5 (canvas y=0.5)
    const u = 0.5 + Math.atan2(x, Math.max(0.02, z + 0.04)) / Math.PI * 0.42;
    const v = 0.5 + (y / 0.24);
    uv.setXY(i, Math.max(0.02, Math.min(0.98, u)), Math.max(0.02, Math.min(0.98, v)));
  }

  geo.computeVertexNormals();
  return geo;
}

function createEarMesh(matSkin, side = 1) {
  const earGroup = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0065, 12, 24, Math.PI * 1.45), matSkin);
  outer.rotation.z = side > 0 ? -0.45 : Math.PI + 0.45;
  outer.scale.set(0.75, 1.25, 0.75);
  earGroup.add(outer);

  const concha = new THREE.Mesh(new THREE.SphereGeometry(0.015, 14, 12), matSkin);
  concha.scale.set(0.55, 1.05, 0.45);
  concha.position.set(side * -0.002, -0.002, -0.002);
  earGroup.add(concha);

  const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), matSkin);
  lobe.scale.set(0.85, 1.15, 0.7);
  lobe.position.set(side * -0.002, -0.023, 0.002);
  earGroup.add(lobe);

  earGroup.rotation.y = side * 0.28;
  return earGroup;
}

function createHairStrandTube(points, rBase, mat) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 20;
  const radSegs = 8;
  const geo = new THREE.TubeGeometry(curve, segs, rBase, radSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (radSegs + 1)) / segs;
    const c = curve.getPointAt(Math.min(1, t));
    const taper = Math.max(0.12, 1.0 - Math.pow(t, 1.15) * 0.88);
    pos.setXYZ(
      i,
      c.x + (pos.getX(i) - c.x) * taper,
      c.y + (pos.getY(i) - c.y) * taper,
      c.z + (pos.getZ(i) - c.z) * taper
    );
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function createEyeIrisTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  g.addColorStop(0, '#070606');
  g.addColorStop(0.32, '#0b0807');
  g.addColorStop(0.38, '#382418');
  g.addColorStop(0.75, '#26170f');
  g.addColorStop(0.95, '#120b08');
  g.addColorStop(1, '#ede3d6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle iris radial fibers
  ctx.strokeStyle = 'rgba(110, 74, 48, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 20, cx + Math.sin(a) * 20);
    ctx.lineTo(cx + Math.cos(a) * 55, cx + Math.sin(a) * 55);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHand(matSkin, matJade, isRight = false) {
  const hand = new THREE.Group();
  // Sculpted organic palm
  const palmGeo = new THREE.SphereGeometry(0.036, 18, 14);
  palmGeo.scale(0.92, 0.56, 1.22);
  const palm = new THREE.Mesh(palmGeo, matSkin);
  palm.castShadow = true;
  hand.add(palm);

  // 4 curled fingers gripping handlebar
  const fingerX = [-0.025, -0.0085, 0.0085, 0.024];
  const fingerLen = [0.028, 0.032, 0.030, 0.024];
  for (let f = 0; f < 4; f++) {
    const prox = new THREE.Group();
    prox.position.set(fingerX[f], -0.003, 0.034);
    prox.rotation.x = 0.92;
    const seg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0068, fingerLen[f] * 0.55, 6, 10),
      matSkin
    );
    seg1.position.z = fingerLen[f] * 0.35;
    seg1.rotation.x = Math.PI / 2;
    prox.add(seg1);

    const dist = new THREE.Group();
    dist.position.z = fingerLen[f] * 0.65;
    dist.rotation.x = 1.05;
    const seg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0058, fingerLen[f] * 0.45, 6, 10),
      matSkin
    );
    seg2.position.z = fingerLen[f] * 0.25;
    seg2.rotation.x = Math.PI / 2;
    dist.add(seg2);

    prox.add(dist);
    hand.add(prox);
  }

  // Opposing thumb wrapping handlebar
  const thumbSide = isRight ? 1 : -1;
  const thumb = new THREE.Group();
  thumb.position.set(thumbSide * 0.028, -0.006, 0.012);
  thumb.rotation.set(0.7, thumbSide * -0.55, thumbSide * -0.35);
  const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.028, 6, 10), matSkin);
  thumbMesh.position.z = 0.018;
  thumbMesh.rotation.x = Math.PI / 2;
  thumb.add(thumbMesh);

  // Imperial celadon jade archer thumb ring (玉扳指) on right thumb
  if (isRight) {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0115, 0.012, 0.014, 16),
      matJade
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 0.015;
    thumb.add(ring);
  }
  hand.add(thumb);

  return hand;
}

function createYuPeiPendant(matJade, matRedSilk, matGold) {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 8), matRedSilk);
  cord.position.y = -0.03;
  g.add(cord);

  // Carved Jade Bi disc (玉璧)
  const biDisc = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.009, 12, 24), matJade);
  biDisc.position.y = -0.075;
  biDisc.castShadow = true;
  g.add(biDisc);

  // Gold filigree spacer bead
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), matGold);
  bead.position.y = -0.112;
  g.add(bead);

  // Curved Jade Huang arc (玉璜)
  const huang = new THREE.Mesh(
    new THREE.TorusGeometry(0.034, 0.0075, 10, 20, Math.PI * 0.72),
    matJade
  );
  huang.position.y = -0.115;
  huang.rotation.z = Math.PI * 1.14;
  huang.castShadow = true;
  g.add(huang);

  // Crimson silk tassel tail
  const tasselCap = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.022, 12), matGold);
  tasselCap.position.y = -0.165;
  g.add(tasselCap);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.085, 14), matRedSilk);
  tassel.position.y = -0.215;
  tassel.castShadow = true;
  g.add(tassel);

  return g;
}

export function createQinEmperor(textures) {
  const { imperialBrocade, emperorSkin, bronze } = textures;

  const group = new THREE.Group();
  group.name = 'qinShiHuang';

  // Materials
  const matSkin = new THREE.MeshPhysicalMaterial({
    map: emperorSkin.map,
    normalMap: emperorSkin.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: emperorSkin.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.22,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xffe0cc),
    clearcoat: 0.05,
    clearcoatRoughness: 0.65,
  });

  const matBlackRobe = new THREE.MeshPhysicalMaterial({
    map: imperialBrocade.black.map,
    normalMap: imperialBrocade.black.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: imperialBrocade.black.roughnessMap,
    metalnessMap: imperialBrocade.black.metalnessMap,
    roughness: 1.0,
    metalness: 0.85,
    sheen: 0.55,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x4b465e),
    side: THREE.DoubleSide,
  });

  const matVermilionBrocade = new THREE.MeshPhysicalMaterial({
    map: imperialBrocade.vermilion.map,
    normalMap: imperialBrocade.vermilion.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: imperialBrocade.vermilion.roughnessMap,
    metalnessMap: imperialBrocade.vermilion.metalnessMap,
    roughness: 1.0,
    metalness: 0.88,
    sheen: 0.45,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xc24838),
    side: THREE.DoubleSide,
  });

  const matWhiteInner = new THREE.MeshStandardMaterial({
    color: 0xe6dfd0,
    roughness: 0.72,
    metalness: 0.0,
  });

  const matRedSilk = new THREE.MeshStandardMaterial({
    color: 0x8d1b18,
    roughness: 0.52,
    metalness: 0.05,
  });

  const matGold = new THREE.MeshStandardMaterial({
    color: 0xd9ad4e,
    normalMap: bronze.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.28,
    metalness: 0.92,
  });

  const matLacquerBlack = new THREE.MeshPhysicalMaterial({
    color: 0x101016,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const matJade = new THREE.MeshPhysicalMaterial({
    color: 0x8cc0a4,
    roughness: 0.16,
    metalness: 0.0,
    transmission: 0.28,
    thickness: 0.04,
    ior: 1.61,
    clearcoat: 0.7,
    clearcoatRoughness: 0.15,
  });

  const matPearl = new THREE.MeshPhysicalMaterial({
    color: 0xf4efe4,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });

  const matHair = new THREE.MeshStandardMaterial({
    color: 0x17151a,
    roughness: 0.56,
    metalness: 0.08,
  });

  // =========================================================
  // 1. PELVIS & SEATED LOWER ROBE (纁裳 + 蔽膝 + 舄)
  // Positioned relative to rockerPivot at seatAnchor (0, 0.19, -0.09)
  // =========================================================
  const pelvis = new THREE.Group();
  pelvis.name = 'emperorPelvis';
  pelvis.position.set(0, 0.19, -0.09);
  group.add(pelvis);

  // Seated hip core
  const hipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 18), matBlackRobe);
  hipMesh.scale.set(1.18, 0.78, 0.95);
  hipMesh.position.set(0, 0.03, 0);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Vermilion lower pleated skirt (纁裳) & dark over-skirt folds draped outside saddle
  const skirtDrapeGeo = new THREE.CylinderGeometry(0.18, 0.29, 0.30, 32, 8, true);
  const skPos = skirtDrapeGeo.attributes.position;
  for (let i = 0; i < skPos.count; i++) {
    let x = skPos.getX(i);
    let y = skPos.getY(i);
    let z = skPos.getZ(i);
    const angle = Math.atan2(x, z);
    // Add crisp pleated vertical folds + spread out over thighs at front/sides
    const pleat = Math.sin(angle * 16) * 0.014;
    const rScale = 1.0 + pleat;
    x *= rScale * 1.15;
    z *= rScale * 1.08;
    // Lift bottom hem forward around thighs so it drapes over kiddy ride without clipping
    if (z > 0.05 && y < 0) {
      z += 0.09 * (-y / 0.15);
      y += 0.04 * (z / 0.3);
    }
    skPos.setXYZ(i, x, y, z);
  }
  skirtDrapeGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtDrapeGeo, matVermilionBrocade);
  skirtMesh.position.set(0, -0.08, 0.04);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  pelvis.add(skirtMesh);

  // Ornate ceremonial front apron (蔽膝) hanging down center front between knees
  const bixiShape = new THREE.Shape();
  bixiShape.moveTo(-0.085, 0);
  bixiShape.lineTo(0.085, 0);
  bixiShape.lineTo(0.11, -0.25);
  bixiShape.lineTo(-0.11, -0.25);
  bixiShape.closePath();
  const bixiGeo = new THREE.ExtrudeGeometry(bixiShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
  });
  const bixiMesh = new THREE.Mesh(bixiGeo, matVermilionBrocade);
  bixiMesh.position.set(0, 0.04, 0.145);
  bixiMesh.rotation.x = -0.34;
  bixiMesh.castShadow = true;
  pelvis.add(bixiMesh);

  // Gold embroidered border on BiXi
  const bixiTrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.018), matGold);
  bixiTrim.position.set(0, -0.24, 0.005);
  bixiMesh.add(bixiTrim);

  // Seated Legs (Thighs -> Knees -> Shins -> Upturned-toe Imperial Shoes 舄)
  // Target foot anchors in rockerPivot space: (±0.27, -0.105, 0.11).
  // In pelvis-local space (pelvis at 0, 0.19, -0.09): (±0.27, -0.295, 0.20)
  for (const sx of [-1, 1]) {
    // Thigh draped in layered silk
    const thighCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.11, 0.01, 0.01),
      new THREE.Vector3(sx * 0.19, -0.03, 0.14),
      new THREE.Vector3(sx * 0.25, -0.08, 0.24),
    ]);
    const thighMesh = new THREE.Mesh(
      new THREE.TubeGeometry(thighCurve, 14, 0.082, 14, false),
      matBlackRobe
    );
    thighMesh.castShadow = true;
    pelvis.add(thighMesh);

    // Shin down to footrest
    const shinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.25, -0.08, 0.24),
      new THREE.Vector3(sx * 0.265, -0.19, 0.22),
      new THREE.Vector3(sx * 0.27, -0.275, 0.195),
    ]);
    const shinMesh = new THREE.Mesh(
      new THREE.TubeGeometry(shinCurve, 12, 0.068, 14, false),
      matVermilionBrocade
    );
    shinMesh.castShadow = true;
    pelvis.add(shinMesh);

    // Imperial Double-Sole Ceremonial Shoe (重底舄) with classic upturned front toe
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(sx * 0.27, -0.295, 0.205);
    shoeGroup.rotation.y = sx * 0.12;
    pelvis.add(shoeGroup);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.19), matWhiteInner);
    sole.position.set(0, 0.012, 0.025);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const shoeBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.10, 8, 14), matBlackRobe);
    shoeBody.rotation.x = Math.PI / 2;
    shoeBody.position.set(0, 0.034, 0.025);
    shoeBody.castShadow = true;
    shoeGroup.add(shoeBody);

    // Upturned red-and-gold toe prow
    const toeProw = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.075, 12), matVermilionBrocade);
    toeProw.position.set(0, 0.055, 0.115);
    toeProw.rotation.x = Math.PI * 0.28;
    toeProw.castShadow = true;
    shoeGroup.add(toeProw);
  }

  // =========================================================
  // 2. LOWER & UPPER SPINE (Torso, 交领右衽 Collar, Belt, 组玉佩, 太阿剑)
  // =========================================================
  const spineLower = new THREE.Group();
  spineLower.name = 'spineLower';
  spineLower.position.set(0, 0.06, 0);
  pelvis.add(spineLower);

  // Waist belt & ornate jade plaques (革带 + 玉銙 + 鎏金带钩)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.172, 0.075, 28), matRedSilk);
  belt.scale.set(1.12, 1.0, 0.88);
  belt.position.set(0, 0.05, 0.01);
  belt.castShadow = true;
  spineLower.add(belt);

  // Gold & jade belt plaques around waist
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.014), matJade);
    plaque.position.set(Math.sin(a) * 0.185, 0.05, 0.01 + Math.cos(a) * 0.148);
    plaque.rotation.y = a;
    spineLower.add(plaque);
  }
  const beltHook = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.008, 10, 18), matGold);
  beltHook.position.set(0, 0.05, 0.16);
  spineLower.add(beltHook);

  // Hanging Jade Pendants (组玉佩) on both hips
  const yupeiL = createYuPeiPendant(matJade, matRedSilk, matGold);
  yupeiL.position.set(0.185, 0.03, 0.06);
  spineLower.add(yupeiL);

  const yupeiR = createYuPeiPendant(matJade, matRedSilk, matGold);
  yupeiR.position.set(-0.185, 0.03, 0.06);
  spineLower.add(yupeiR);

  // Qin Long Bronze Sword (太阿剑) mounted on left hip (+X) angled diagonally backward
  const swordGroup = new THREE.Group();
  swordGroup.name = 'taiESword';
  swordGroup.position.set(0.205, 0.04, 0.02);
  swordGroup.rotation.set(0.32, 0.18, 0.12);
  spineLower.add(swordGroup);

  const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.68), matLacquerBlack);
  scabbard.position.set(0, 0, -0.14);
  scabbard.castShadow = true;
  swordGroup.add(scabbard);

  // Gold sword fittings (剑璏, 剑珌) + hilt + jade pommel
  const scabbardTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 4), matGold);
  scabbardTip.rotation.x = -Math.PI / 2;
  scabbardTip.rotation.z = Math.PI / 4;
  scabbardTip.position.set(0, 0, -0.50);
  swordGroup.add(scabbardTip);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.052, 0.022), matGold);
  guard.position.set(0, 0, 0.205);
  swordGroup.add(guard);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.18, 12), matRedSilk);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, 0, 0.30);
  swordGroup.add(hilt);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 16), matJade);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, 0.395);
  swordGroup.add(pommel);

  // Upper Spine & Chest
  const spineUpper = new THREE.Group();
  spineUpper.name = 'spineUpper';
  spineUpper.position.set(0, 0.12, 0);
  spineLower.add(spineUpper);

  // Sculpted upper torso imperial robe with smooth anatomical shoulder slope
  const chestGeo = new THREE.CylinderGeometry(0.195, 0.165, 0.34, 36, 12);
  const cPos = chestGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);
    const shoulderT = Math.max(0, (y + 0.17) / 0.34);
    x *= 1.06 + shoulderT * 0.12;
    z *= 0.72 + Math.sin(Math.atan2(x, z) * 10) * 0.022;
    // Smooth trapezius/shoulder slope near top of chest so neck joins organically
    if (y > 0.09) {
      const topSlope = (y - 0.09) / 0.08;
      x *= 1.0 - topSlope * 0.34;
      z *= 1.0 - topSlope * 0.22;
      y -= topSlope * topSlope * 0.02;
    }
    cPos.setXYZ(i, x, y, z);
  }
  chestGeo.computeVertexNormals();
  const chestMesh = new THREE.Mesh(chestGeo, matBlackRobe);
  chestMesh.position.set(0, 0.14, 0);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  spineUpper.add(chestMesh);

  // Crossed Qin Collar (交领右衽: left panel overlaps over right panel to right underarm)
  const collarLeft = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.012), matVermilionBrocade);
  collarLeft.position.set(-0.020, 0.205, 0.118);
  collarLeft.rotation.set(-0.22, 0.08, -0.54);
  collarLeft.castShadow = true;
  spineUpper.add(collarLeft);

  const collarRight = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.20, 0.010), matVermilionBrocade);
  collarRight.position.set(0.028, 0.205, 0.113);
  collarRight.rotation.set(-0.22, -0.08, 0.54);
  spineUpper.add(collarRight);

  // White inner silk collar peeking inside V-neck (中单)
  const innerCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.15, 0.009), matWhiteInner);
  innerCollarL.position.set(-0.028, 0.240, 0.108);
  innerCollarL.rotation.set(-0.20, 0, -0.54);
  spineUpper.add(innerCollarL);
  const innerCollarR = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.15, 0.009), matWhiteInner);
  innerCollarR.position.set(0.028, 0.240, 0.108);
  innerCollarR.rotation.set(-0.20, 0, 0.54);
  spineUpper.add(innerCollarR);

  // Snug layered neckband closing any neck-to-chest seam
  const neckCollarInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.070, 0.082, 0.045, 22),
    matWhiteInner
  );
  neckCollarInner.position.set(0, 0.295, 0.006);
  spineUpper.add(neckCollarInner);

  const neckCollarOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.092, 0.040, 22),
    matVermilionBrocade
  );
  neckCollarOuter.position.set(0, 0.285, 0.004);
  spineUpper.add(neckCollarOuter);

  // Flush embossed Imperial Gold Dragon-Sun Chest Badge + Shoulder Mantles (肩章)
  const roundel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.007, 24), matGold);
  roundel.rotation.x = Math.PI / 2 - 0.10;
  roundel.position.set(0, 0.118, 0.132);
  spineUpper.add(roundel);

  for (const sx of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), matVermilionBrocade);
    pauldron.scale.set(1.1, 0.55, 1.05);
    pauldron.position.set(sx * 0.20, 0.28, 0.0);
    pauldron.rotation.z = sx * -0.28;
    pauldron.castShadow = true;
    spineUpper.add(pauldron);
  }

  // =========================================================
  // 3. NECK & NON-GEOMETRIC SCULPTED HEAD + 十二旒 CROWN
  // =========================================================
  const neck = new THREE.Group();
  neck.name = 'emperorNeck';
  neck.position.set(0, 0.31, 0.01);
  spineUpper.add(neck);

  // Anatomical neck cylinder with subtle taper
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.11, 20), matSkin);
  neckMesh.position.set(0, 0.045, 0);
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'emperorHead';
  head.position.set(0, 0.14, 0.015);
  neck.add(head);

  // Main continuous sculpted craniofacial mesh
  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(), matSkin);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Sculpted Anatomical Ears
  head.add(
    (() => {
      const e = createEarMesh(matSkin, 1);
      e.position.set(0.088, 0.002, -0.006);
      return e;
    })()
  );
  head.add(
    (() => {
      const e = createEarMesh(matSkin, -1);
      e.position.set(-0.088, 0.002, -0.006);
      return e;
    })()
  );

  // Dual-layer Eyeballs + Iris Disc + Blinking Eyelids positioned cleanly inside orbital sockets
  const irisTex = createEyeIrisTexture();
  const matSclera = new THREE.MeshPhysicalMaterial({
    color: 0xf4ece2,
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  });
  const matIris = new THREE.MeshPhysicalMaterial({
    map: irisTex,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const eyelids = [];
  for (const sx of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(sx * 0.030, 0.013, 0.0775);
    head.add(eyeGroup);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0132, 20, 16), matSclera);
    eyeGroup.add(eyeball);

    // Forward-facing dark brown-black iris & pupil cap on +Z surface
    const irisCap = new THREE.Mesh(new THREE.CircleGeometry(0.0074, 24), matIris);
    irisCap.position.set(0, 0, 0.0130);
    eyeGroup.add(irisCap);

    // Subtle upper lash line arc for crisp eye definition
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.013, 0.001, 0.005),
      new THREE.Vector3(0, 0.0065, 0.0128),
      new THREE.Vector3(0.013, 0.001, 0.005),
    ]);
    const lash = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 12, 0.0014, 6, false), matHair);
    eyeGroup.add(lash);

    // Upper blinking eyelid shell
    const lidPivot = new THREE.Group();
    const lidGeo = new THREE.SphereGeometry(0.0144, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const lidMesh = new THREE.Mesh(lidGeo, matSkin);
    lidMesh.rotation.x = -0.38;
    lidPivot.add(lidMesh);
    eyeGroup.add(lidPivot);
    eyelids.push(lidPivot);
  }

  // Stern Imperial Eyebrows (layered curved strokes)
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const brow = createHairStrandTube(
        [
          new THREE.Vector3(sx * 0.013, 0.028 + k * 0.002, 0.092),
          new THREE.Vector3(sx * 0.028, 0.034 + k * 0.002, 0.090),
          new THREE.Vector3(sx * 0.048, 0.031 + k * 0.001, 0.078),
        ],
        0.0028,
        matHair
      );
      head.add(brow);
    }
  }

  // Iconic Qin Mustache & Long Goatee/Beard (articulated beardGroup)
  const beardGroup = new THREE.Group();
  beardGroup.name = 'imperialBeard';
  beardGroup.position.set(0, -0.044, 0.095);
  head.add(beardGroup);

  // Sweeping mustache wings (长髭)
  for (const sx of [-1, 1]) {
    for (let s = 0; s < 5; s++) {
      const oy = -s * 0.002;
      const oz = -s * 0.0015;
      const strand = createHairStrandTube(
        [
          new THREE.Vector3(sx * 0.004, oy, oz),
          new THREE.Vector3(sx * 0.024, oy - 0.005, oz - 0.006),
          new THREE.Vector3(sx * 0.042, oy - 0.026, oz - 0.014),
          new THREE.Vector3(sx * 0.048, oy - 0.065 - s * 0.008, oz - 0.012),
        ],
        0.0036,
        matHair
      );
      beardGroup.add(strand);
    }
  }

  // Flowing chin goatee (长髯)
  for (let s = -4; s <= 4; s++) {
    const bx = s * 0.0045;
    const len = 0.135 - Math.abs(s) * 0.012;
    const strand = createHairStrandTube(
      [
        new THREE.Vector3(bx, -0.036, -0.012),
        new THREE.Vector3(bx * 1.15, -0.036 - len * 0.35, -0.002),
        new THREE.Vector3(bx * 0.85, -0.036 - len * 0.72, 0.006),
        new THREE.Vector3(bx * 0.4, -0.036 - len, 0.010),
      ],
      0.004,
      matHair
    );
    beardGroup.add(strand);
  }

  // Sculpted Hair Cap + Topknot Bun (发髻)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.104, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matHair
  );
  hairCap.scale.set(0.92, 1.16, 1.04);
  hairCap.rotation.x = -0.32;
  hairCap.position.set(0, 0.01, -0.008);
  head.add(hairCap);

  const topknot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.065, 16), matHair);
  topknot.position.set(0, 0.138, -0.025);
  head.add(topknot);

  // =========================================================
  // 4. IMPERIAL MIAN GUAN (十二旒帝王冕冠)
  // =========================================================
  const crownGroup = new THREE.Group();
  crownGroup.name = 'mianGuanCrown';
  crownGroup.position.set(0, 0.118, -0.006);
  crownGroup.rotation.x = 0.04; // Traditional slight forward inclination
  head.add(crownGroup);

  // Crown base cylinder (冠武)
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.094, 0.075, 28), matLacquerBlack);
  crownBase.position.set(0, 0.02, -0.01);
  crownBase.castShadow = true;
  crownGroup.add(crownBase);

  const crownGoldBand = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.008, 10, 28), matGold);
  crownGoldBand.rotation.x = Math.PI / 2;
  crownGoldBand.position.set(0, 0.005, -0.01);
  crownGroup.add(crownGoldBand);

  // Jade Hairpin (玉笄) piercing the crown horizontally
  const hairpin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.25, 12), matJade);
  hairpin.rotation.z = Math.PI / 2;
  hairpin.position.set(0, 0.024, -0.01);
  crownGroup.add(hairpin);
  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), matGold);
    finial.position.set(sx * 0.128, 0.024, -0.01);
    crownGroup.add(finial);
  }

  // Mortarboard (冕板): wide rectangular lacquer board with chamfered edges & gold trim
  const mianBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.44), matLacquerBlack);
  mianBoard.position.set(0, 0.068, 0.01);
  mianBoard.castShadow = true;
  crownGroup.add(mianBoard);

  // Vermilion underside lining of mortarboard
  const mianUnder = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.004, 0.428), matVermilionBrocade);
  mianUnder.position.set(0, 0.059, 0.01);
  crownGroup.add(mianUnder);

  // Gold edge trim around mortarboard
  const borderLongGeo = new THREE.BoxGeometry(0.008, 0.019, 0.446);
  const borderShortGeo = new THREE.BoxGeometry(0.246, 0.019, 0.008);
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(borderLongGeo, matGold);
    b.position.set(sx * 0.12, 0.068, 0.01);
    crownGroup.add(b);
  }
  for (const sz of [-1, 1]) {
    const b = new THREE.Mesh(borderShortGeo, matGold);
    b.position.set(0, 0.068, 0.01 + sz * 0.22);
    crownGroup.add(b);
  }

  // Hanging Jade Ear Pendants (充耳 / 瑱)
  const chongerL = new THREE.Group();
  chongerL.position.set(0.098, 0.01, 0.005);
  crownGroup.add(chongerL);
  const chongerR = new THREE.Group();
  chongerR.position.set(-0.098, 0.01, 0.005);
  crownGroup.add(chongerR);
  for (const cg of [chongerL, chongerR]) {
    const cCord = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.085, 6), matRedSilk);
    cCord.position.y = -0.042;
    cg.add(cCord);
    const cJade = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.010, 0.026, 12), matJade);
    cJade.position.y = -0.092;
    cg.add(cJade);
  }

  // Red silk chin ribbons (缨) draped cleanly along cheeks
  for (const sx of [-1, 1]) {
    const yingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.088, 0.005, 0.0),
      new THREE.Vector3(sx * 0.086, -0.075, 0.022),
      new THREE.Vector3(sx * 0.042, -0.142, 0.068),
      new THREE.Vector3(0, -0.165, 0.082),
    ]);
    const ying = new THREE.Mesh(new THREE.TubeGeometry(yingCurve, 16, 0.0045, 8, false), matRedSilk);
    crownGroup.add(ying);
  }

  // 24 Articulated Bead Tassels (前12旒 + 后12旒)
  const tassels = [];
  const beadGeo = new THREE.SphereGeometry(0.0052, 8, 8);
  const cordGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 0.145, 5);
  const beadMats = [matJade, matPearl, matRedSilk, matGold];

  for (const isFront of [true, false]) {
    const zAttach = isFront ? 0.226 : -0.206;
    for (let i = 0; i < 12; i++) {
      const xAttach = -0.104 + (i / 11) * 0.208;
      const tPivot = new THREE.Group();
      tPivot.position.set(xAttach, 0.060, zAttach);
      crownGroup.add(tPivot);

      const cord = new THREE.Mesh(cordGeo, matRedSilk);
      cord.position.y = -0.072;
      tPivot.add(cord);

      // 12 beads per tassel string (authentic imperial 12-bead count)
      for (let b = 0; b < 12; b++) {
        const bead = new THREE.Mesh(beadGeo, beadMats[b % beadMats.length]);
        bead.position.y = -0.012 - b * 0.0118;
        bead.castShadow = true;
        tPivot.add(bead);
      }

      tassels.push({
        group: tPivot,
        isFront,
        index: i,
        phaseBias: (i - 5.5) * 0.11 + (isFront ? 0 : 0.4),
      });
    }
  }

  // =========================================================
  // 5. ARTICULATED ARMS (2-Bone IK Rig + 广袖 Wide Sleeves + Sculpted Hands)
  // =========================================================
  const UPPER_ARM_LEN = 0.29;
  const FOREARM_LEN = 0.26;

  function buildArm(sx, isRight) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.215, 0.265, 0.005);
    spineUpper.add(shoulder);

    const upperArm = new THREE.Group();
    shoulder.add(upperArm);

    // Wide embroidered sleeve upper section extending along +Z (IK aim axis)
    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.095, UPPER_ARM_LEN, 18),
      matBlackRobe
    );
    upperSleeve.rotation.x = Math.PI / 2;
    upperSleeve.position.z = UPPER_ARM_LEN * 0.5;
    upperSleeve.castShadow = true;
    upperArm.add(upperSleeve);

    const forearm = new THREE.Group();
    forearm.position.z = UPPER_ARM_LEN;
    upperArm.add(forearm);

    // Flaring wide imperial cuff (广袖)
    const foreSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.115, FOREARM_LEN * 0.88, 18),
      matBlackRobe
    );
    foreSleeve.rotation.x = Math.PI / 2;
    foreSleeve.position.z = FOREARM_LEN * 0.44;
    foreSleeve.castShadow = true;
    forearm.add(foreSleeve);

    const cuffTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.118, 0.052, 18),
      matVermilionBrocade
    );
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.z = FOREARM_LEN * 0.85;
    cuffTrim.castShadow = true;
    forearm.add(cuffTrim);

    // Hanging draped sleeve-drop panel swinging inertially beneath wrist
    const sleeveDrop = new THREE.Group();
    sleeveDrop.position.set(0, -0.02, FOREARM_LEN * 0.65);
    forearm.add(sleeveDrop);
    const dropPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.16, 0.13),
      matBlackRobe
    );
    dropPanel.position.set(0, -0.08, -0.01);
    dropPanel.castShadow = true;
    sleeveDrop.add(dropPanel);
    const dropTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.032, 0.132),
      matVermilionBrocade
    );
    dropTrim.position.set(0, -0.155, -0.01);
    sleeveDrop.add(dropTrim);

    const hand = createHand(matSkin, matJade, isRight);
    hand.position.set(0, 0, FOREARM_LEN);
    forearm.add(hand);

    return { shoulder, upperArm, forearm, sleeveDrop, hand };
  }

  const armL = buildArm(1, false);
  const armR = buildArm(-1, true);

  return {
    group,
    rig: {
      pelvis,
      spineLower,
      spineUpper,
      neck,
      head,
      eyelids,
      beardGroup,
      chongerL,
      chongerR,
      tassels,
      yupeiL,
      yupeiR,
      swordGroup,
      armL,
      armR,
      UPPER_ARM_LEN,
      FOREARM_LEN,
    },
  };
}
