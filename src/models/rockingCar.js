import * as THREE from 'three';

function makeRoundedBox(w, h, d, r = 0.04, smoothness = 4) {
  const shape = new THREE.Shape();
  const hw = w / 2 - r;
  const hd = d / 2 - r;
  shape.moveTo(-hw, -d / 2);
  shape.lineTo(hw, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd);
  shape.lineTo(w / 2, hd);
  shape.quadraticCurveTo(w / 2, d / 2, hw, d / 2);
  shape.lineTo(-hw, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd);
  shape.lineTo(-w / 2, -hd);
  shape.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h - r * 2,
    bevelEnabled: true,
    bevelSegments: smoothness,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createSheepBodyGeometry() {
  // High-segment sphere sculpted organically into Pleasant Goat's plump shell with a recessed saddle cockpit
  const geo = new THREE.SphereGeometry(0.45, 72, 56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Elongate front-to-back along Z, widen gently at hips, flatten bottom skirt
    z *= 1.48;
    x *= 0.78;
    y *= 0.72;

    // Subtle chest fullness at front (+Z)
    if (z > 0.12) {
      const f = Math.min(1, (z - 0.12) / 0.45);
      y += f * 0.08;
      x *= 1.0 - f * 0.12;
    }

    // Hollowed saddle dip around z in [-0.26, 0.14] on top
    const saddleDist = Math.abs(z + 0.07) / 0.24;
    if (y > 0.04 && saddleDist < 1.25) {
      const w = Math.exp(-saddleDist * saddleDist * 2.2) * Math.exp(-(x * x) / 0.06);
      y -= w * 0.145;
    }

    // Rear tail-lip upsweep
    if (z < -0.35 && y > 0.02) {
      const b = Math.min(1, (-z - 0.35) / 0.3);
      y += b * 0.11;
    }

    // Flatten underside slightly into fiberglass shell flange
    if (y < -0.18) {
      y = -0.18 + (y + 0.18) * 0.35;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSheepHeadGeometry() {
  // Sculpted cartoon Pleasant Goat head with chubby cheeks, subtle muzzle protrusion, and frontal UVs for face print
  const geo = new THREE.SphereGeometry(0.225, 64, 48);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slightly wider horizontally, cute chubby lower cheeks
    x *= 1.08;
    y *= 0.96;
    z *= 1.04;

    if (y < 0) {
      const lower = -y / 0.22;
      x *= 1.0 + lower * 0.12;
    }

    // Soft cartoon muzzle projection on lower-front (+Z, y slightly below center)
    const muzzleDist = Math.hypot(x / 0.14, (y + 0.045) / 0.11);
    if (z > 0 && muzzleDist < 1.4) {
      z += Math.exp(-muzzleDist * muzzleDist * 1.6) * 0.055;
    }

    pos.setXYZ(i, x, y, z);

    // Remap UV so front (+Z) maps cleanly to [0.15..0.85] in center of createPleasantGoatFaceTexture
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    if (nz > -0.1) {
      const u = 0.5 + nx * 0.44;
      const v = 0.5 + ny * 0.46;
      uv.setXY(i, Math.max(0.02, Math.min(0.98, u)), Math.max(0.02, Math.min(0.98, v)));
    } else {
      // Back of head maps to edge off-white plastic zone
      uv.setXY(i, 0.06, 0.06);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createHornGeometry(side = 1) {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.055, 0.055, -0.01),
    new THREE.Vector3(side * 0.125, 0.075, -0.055),
    new THREE.Vector3(side * 0.165, 0.025, -0.105),
    new THREE.Vector3(side * 0.14, -0.035, -0.13),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 32;
  const radSegs = 18;
  const geo = new THREE.TubeGeometry(curve, segs, 0.036, radSegs, false);
  const pos = geo.attributes.position;

  // Taper along curve + add iconic sheep horn ridge rings
  for (let i = 0; i < pos.count; i++) {
    const ringIdx = Math.floor(i / (radSegs + 1));
    const t = ringIdx / segs;
    const center = curve.getPointAt(Math.min(1, t));
    const vx = pos.getX(i) - center.x;
    const vy = pos.getY(i) - center.y;
    const vz = pos.getZ(i) - center.z;
    const taper = (1 - t * 0.72) * (1 + Math.sin(t * Math.PI * 16) * 0.12);
    pos.setXYZ(i, center.x + vx * taper, center.y + vy * taper, center.z + vz * taper);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCoilSpringGeometry() {
  const pts = [];
  const turns = 5.5;
  const steps = 110;
  const radius = 0.095;
  const height = 0.24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * radius, t * height, Math.sin(ang) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 120, 0.018, 12, false);
}

function createCoinDisplayController() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  function draw(text = '01') {
    ctx.fillStyle = '#120304';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = text === '00' ? '#9e1919' : '#ff2626';
    ctx.font = 'bold 46px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 34);
    tex.needsUpdate = true;
  }

  draw('01');
  return { tex, draw };
}

export function createRockingCar(textures) {
  const group = new THREE.Group();
  group.name = 'pleasantGoatKiddyRide';

  const { plasticWhite, plasticBlue, plasticYellow, stickerSide, stickerCoin, stickerDash, goatFace } =
    textures;

  // Cheap aged fiberglass/plastic materials
  const matWhitePlastic = new THREE.MeshPhysicalMaterial({
    map: plasticWhite.map,
    normalMap: plasticWhite.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: plasticWhite.roughnessMap,
    roughness: 0.9,
    metalness: 0.02,
    clearcoat: 0.42,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.9,
  });

  const matBluePlastic = new THREE.MeshPhysicalMaterial({
    map: plasticBlue.map,
    normalMap: plasticBlue.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: plasticBlue.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    clearcoat: 0.38,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.95,
  });

  const matYellowPlastic = new THREE.MeshPhysicalMaterial({
    map: plasticYellow.map,
    normalMap: plasticYellow.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: plasticYellow.roughnessMap,
    roughness: 0.9,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.85,
  });

  const matPinkEar = new THREE.MeshPhysicalMaterial({
    color: 0xe698a4,
    normalMap: plasticWhite.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.48,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
  });

  const matFakeGoldBell = new THREE.MeshPhysicalMaterial({
    color: 0xd4a438,
    normalMap: plasticYellow.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughnessMap: plasticYellow.roughnessMap,
    roughness: 0.48,
    metalness: 0.72,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });

  const matDarkRubber = new THREE.MeshStandardMaterial({
    color: 0x1b1d21,
    roughness: 0.88,
    metalness: 0.05,
  });

  const matRustSteel = new THREE.MeshStandardMaterial({
    color: 0x4b4e54,
    roughness: 0.56,
    metalness: 0.82,
  });

  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xc2c7cf,
    roughness: 0.28,
    metalness: 0.92,
  });

  // =========================================================
  // 1. BASE PEDESTAL (y = 0 .. 0.30)
  // =========================================================
  const baseGroup = new THREE.Group();
  baseGroup.name = 'rideBase';
  group.add(baseGroup);

  const baseShell = new THREE.Mesh(makeRoundedBox(0.72, 0.26, 1.14, 0.045), matBluePlastic);
  baseShell.position.set(0, 0.145, 0);
  baseShell.castShadow = true;
  baseShell.receiveShadow = true;
  baseGroup.add(baseShell);

  // Scuffed rubber bottom trim skirt
  const baseTrim = new THREE.Mesh(makeRoundedBox(0.76, 0.05, 1.18, 0.02), matDarkRubber);
  baseTrim.position.set(0, 0.025, 0);
  baseTrim.castShadow = true;
  baseTrim.receiveShadow = true;
  baseGroup.add(baseTrim);

  // Upper yellow rim collar around spring pit
  const topCollar = new THREE.Mesh(makeRoundedBox(0.56, 0.04, 0.92, 0.025), matYellowPlastic);
  topCollar.position.set(0, 0.275, 0);
  topCollar.castShadow = true;
  topCollar.receiveShadow = true;
  baseGroup.add(topCollar);

  // Recessed dark pit
  const pitPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.62), matDarkRubber);
  pitPlate.position.set(0, 0.292, -0.02);
  pitPlate.receiveShadow = true;
  baseGroup.add(pitPlate);

  // Exposed mechanical coil spring + rocker crank arm
  const springMesh = new THREE.Mesh(createCoilSpringGeometry(), matRustSteel);
  springMesh.position.set(0, 0.28, -0.02);
  springMesh.castShadow = true;
  baseGroup.add(springMesh);

  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.06), matRustSteel);
  crankArm.position.set(0, 0.39, 0.14);
  crankArm.castShadow = true;
  baseGroup.add(crankArm);

  // Side vinyl sticker plaques on base
  const matSideSticker = new THREE.MeshStandardMaterial({
    map: stickerSide,
    roughness: 0.42,
    metalness: 0.02,
  });
  const sideStickerGeo = new THREE.PlaneGeometry(0.68, 0.16);
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(sideStickerGeo, matSideSticker);
    decal.position.set(side * 0.362, 0.145, -0.06);
    decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    baseGroup.add(decal);
  }

  // Coin box (投币器) mounted on right-front flank (-X)
  const coinBox = new THREE.Group();
  coinBox.position.set(-0.37, 0.17, 0.32);
  coinBox.rotation.y = -Math.PI / 2;
  baseGroup.add(coinBox);

  const coinHousing = new THREE.Mesh(makeRoundedBox(0.24, 0.20, 0.07, 0.012), matChrome);
  coinHousing.castShadow = true;
  coinBox.add(coinHousing);

  const coinFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.10),
    new THREE.MeshStandardMaterial({ map: stickerCoin, roughness: 0.48 })
  );
  coinFace.position.set(0, -0.036, 0.049);
  coinBox.add(coinFace);

  // Coin slot + return button + LED digit display (front face of beveled housing sits at z = 0.047)
  const coinSlot = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.044, 0.016), matDarkRubber);
  coinSlot.position.set(-0.055, 0.044, 0.050);
  coinBox.add(coinSlot);

  const returnBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.028, 0.018),
    new THREE.MeshStandardMaterial({
      color: 0xff2b2b,
      emissive: 0xaa1111,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    })
  );
  returnBtn.position.set(0.0, 0.044, 0.050);
  coinBox.add(returnBtn);

  const coinDisplayCtrl = createCoinDisplayController();
  const ledDisplayMat = new THREE.MeshStandardMaterial({
    map: coinDisplayCtrl.tex,
    emissiveMap: coinDisplayCtrl.tex,
    emissive: new THREE.Color(0xff2a1a),
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });
  const ledDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.034), ledDisplayMat);
  ledDisplay.position.set(0.06, 0.044, 0.050);
  coinBox.add(ledDisplay);

  function setCoinDisplay(text = '01') {
    coinDisplayCtrl.draw(text);
  }

  // =========================================================
  // 2. ROCKING BODY PIVOT (y = 0.44, z = -0.02)
  // =========================================================
  const rockerPivot = new THREE.Group();
  rockerPivot.name = 'rockerPivot';
  rockerPivot.position.set(0, 0.44, -0.02);
  group.add(rockerPivot);

  // Plump Pleasant Goat fiberglass shell
  const sheepBody = new THREE.Mesh(createSheepBodyGeometry(), matWhitePlastic);
  sheepBody.position.set(0, 0.14, 0.02);
  sheepBody.castShadow = true;
  sheepBody.receiveShadow = true;
  rockerPivot.add(sheepBody);

  // Blue lower fiberglass fender skirt wrapping sides & front/rear
  const skirtGeo = new THREE.TorusGeometry(0.37, 0.055, 16, 48);
  skirtGeo.rotateX(Math.PI / 2);
  skirtGeo.scale(0.84, 1.0, 1.56);
  const skirtMesh = new THREE.Mesh(skirtGeo, matBluePlastic);
  skirtMesh.position.set(0, -0.02, 0.02);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  rockerPivot.add(skirtMesh);

  // Decorative molded fake wheels (4 corners)
  const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 18);
  hubGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-0.36, 0.36]) {
      const tire = new THREE.Mesh(wheelGeo, matBluePlastic);
      tire.position.set(sx * 0.33, -0.06, sz);
      tire.castShadow = true;
      rockerPivot.add(tire);
      const hub = new THREE.Mesh(hubGeo, matYellowPlastic);
      hub.position.set(sx * 0.34, -0.06, sz);
      rockerPivot.add(hub);
    }
  }

  // Molded Footrest platforms (exact anchors for Emperor's shoes)
  const footRestGeo = makeRoundedBox(0.16, 0.036, 0.24, 0.012);
  for (const sx of [-1, 1]) {
    const rest = new THREE.Mesh(footRestGeo, matYellowPlastic);
    rest.position.set(sx * 0.27, -0.14, 0.11);
    rest.rotation.z = sx * -0.08;
    rest.castShadow = true;
    rest.receiveShadow = true;
    rockerPivot.add(rest);

    // Rubber grip tread pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.17), matDarkRubber);
    pad.position.set(sx * 0.27, -0.12, 0.11);
    pad.rotation.z = sx * -0.08;
    rockerPivot.add(pad);
  }

  // Contoured blue/yellow bucket saddle + rear backrest lip
  const seatPad = new THREE.Mesh(makeRoundedBox(0.36, 0.05, 0.34, 0.022), matBluePlastic);
  seatPad.position.set(0, 0.165, -0.08);
  seatPad.castShadow = true;
  seatPad.receiveShadow = true;
  rockerPivot.add(seatPad);

  const backrest = new THREE.Mesh(makeRoundedBox(0.38, 0.18, 0.10, 0.035), matYellowPlastic);
  backrest.position.set(0, 0.24, -0.32);
  backrest.rotation.x = -0.24;
  backrest.castShadow = true;
  rockerPivot.add(backrest);

  // Fluffy cute sheep tail puff on back
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.16, -0.60);
  rockerPivot.add(tailGroup);
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), matWhitePlastic);
    const a = (i / 4) * Math.PI * 2;
    puff.position.set(Math.cos(a) * 0.025, Math.sin(a) * 0.025, -0.02);
    tailGroup.add(puff);
  }

  // Side safety rails / sticker cowls
  const bodyStickerMat = new THREE.MeshStandardMaterial({
    map: stickerSide,
    roughness: 0.4,
  });
  for (const sx of [-1, 1]) {
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), bodyStickerMat);
    sticker.position.set(sx * 0.362, 0.048, -0.04);
    sticker.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    rockerPivot.add(sticker);
  }

  // Front Dashboard + Cartoon Gauge Sticker + Handlebar + Arcade Buttons
  const dashTower = new THREE.Mesh(makeRoundedBox(0.34, 0.18, 0.18, 0.035), matBluePlastic);
  dashTower.position.set(0, 0.33, 0.25);
  dashTower.rotation.x = -0.35;
  dashTower.castShadow = true;
  rockerPivot.add(dashTower);

  const dashGauge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.11),
    new THREE.MeshStandardMaterial({ map: stickerDash, roughness: 0.38 })
  );
  dashGauge.position.set(0, 0.38, 0.18);
  dashGauge.rotation.x = -0.95;
  rockerPivot.add(dashGauge);

  // Handlebar stem + wide curved plastic handlebar
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.14, 16), matChrome);
  stem.position.set(0, 0.42, 0.24);
  stem.rotation.x = -0.25;
  rockerPivot.add(stem);

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.47, 0.27),
    new THREE.Vector3(-0.12, 0.48, 0.24),
    new THREE.Vector3(0, 0.475, 0.23),
    new THREE.Vector3(0.12, 0.48, 0.24),
    new THREE.Vector3(0.22, 0.47, 0.27),
  ]);
  const handleBar = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 28, 0.02, 14, false), matYellowPlastic);
  handleBar.castShadow = true;
  rockerPivot.add(handleBar);

  // Knurled grip sleeves
  const gripGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.10, 16);
  gripGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(gripGeo, matDarkRubber);
    grip.position.set(sx * 0.19, 0.475, 0.262);
    grip.rotation.y = sx * -0.22;
    rockerPivot.add(grip);
  }

  // =========================================================
  // 3. PLEASANT GOAT SCULPTED HEAD, WOOL TUFT, HORNS, EARS, BELL
  // =========================================================
  const goatHeadGroup = new THREE.Group();
  goatHeadGroup.name = 'pleasantGoatHead';
  goatHeadGroup.position.set(0, 0.50, 0.54);
  goatHeadGroup.rotation.x = -0.06;
  rockerPivot.add(goatHeadGroup);

  // Neck + blue collar
  const goatNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.22, 24), matWhitePlastic);
  goatNeck.position.set(0, -0.14, -0.05);
  goatNeck.rotation.x = 0.28;
  goatNeck.castShadow = true;
  goatHeadGroup.add(goatNeck);

  const collarTorus = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.032, 14, 32), matBluePlastic);
  collarTorus.position.set(0, -0.17, -0.02);
  collarTorus.rotation.x = Math.PI / 2 + 0.18;
  collarTorus.castShadow = true;
  goatHeadGroup.add(collarTorus);

  // Gold hanging bell on collar (pendulum pivoted)
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, -0.18, 0.13);
  goatHeadGroup.add(bellPivot);
  const bellLoop = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.005, 8, 16), matChrome);
  bellPivot.add(bellLoop);
  const bellBody = new THREE.Mesh(new THREE.SphereGeometry(0.048, 22, 18), matFakeGoldBell);
  bellBody.position.set(0, -0.048, 0);
  bellBody.castShadow = true;
  bellPivot.add(bellBody);

  // Main painted cartoon face dome
  const matGoatFace = new THREE.MeshPhysicalMaterial({
    map: goatFace,
    normalMap: plasticWhite.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughnessMap: plasticWhite.roughnessMap,
    roughness: 0.85,
    clearcoat: 0.52,
    clearcoatRoughness: 0.26,
    envMapIntensity: 1.0,
  });
  const headMesh = new THREE.Mesh(createSheepHeadGeometry(), matGoatFace);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  goatHeadGroup.add(headMesh);

  // Iconic Pleasant Goat fluffy white wool crest on forehead/top of head
  const woolOffsets = [
    [0, 0.21, 0.09, 0.088],
    [-0.075, 0.195, 0.075, 0.074],
    [0.075, 0.195, 0.075, 0.074],
    [0, 0.23, 0.01, 0.095],
    [-0.085, 0.20, -0.03, 0.076],
    [0.085, 0.20, -0.03, 0.076],
    [0, 0.205, -0.085, 0.084],
    [-0.055, 0.16, 0.125, 0.056],
    [0.055, 0.16, 0.125, 0.056],
  ];
  for (const [wx, wy, wz, wr] of woolOffsets) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(wr, 20, 16), matWhitePlastic);
    puff.position.set(wx, wy, wz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    goatHeadGroup.add(puff);
  }

  // Curved beige-yellow sheep horns
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(createHornGeometry(sx), matYellowPlastic);
    horn.position.set(sx * 0.135, 0.155, -0.01);
    horn.castShadow = true;
    goatHeadGroup.add(horn);
  }

  // Droopy cartoon sheep ears
  const earGeo = new THREE.SphereGeometry(0.085, 20, 16);
  earGeo.scale(1.25, 0.58, 0.42);
  const innerEarGeo = new THREE.SphereGeometry(0.06, 16, 12);
  innerEarGeo.scale(1.15, 0.5, 0.22);
  for (const sx of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(sx * 0.24, 0.05, 0.0);
    earGroup.rotation.z = sx * -0.45;
    earGroup.rotation.y = sx * -0.22;
    const outerEar = new THREE.Mesh(earGeo, matWhitePlastic);
    outerEar.castShadow = true;
    earGroup.add(outerEar);
    const innerEar = new THREE.Mesh(innerEarGeo, matPinkEar);
    innerEar.position.set(0, -0.008, 0.025);
    earGroup.add(innerEar);
    goatHeadGroup.add(earGroup);
  }

  // =========================================================
  // 4. COLORFUL FLASHING LED LIGHTS + DYNAMIC POINT LIGHTS
  // =========================================================
  const ledColors = [
    new THREE.Color(0xff1e8a), // Hot magenta
    new THREE.Color(0x00e5ff), // Electric cyan
    new THREE.Color(0x36ff33), // Acid green
    new THREE.Color(0xffe600), // Neon yellow
    new THREE.Color(0xff4214), // Orange red
    new THREE.Color(0x9a4dff), // Violet
  ];

  const ledBulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.022, 12, 10);
  const bezelGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.014, 12);

  const addBulb = (parent, x, y, z, rx, rz, colorIdx, bankIdx) => {
    const baseColor = ledColors[colorIdx % ledColors.length];
    const mat = new THREE.MeshStandardMaterial({
      color: baseColor.clone().multiplyScalar(0.4),
      emissive: baseColor.clone(),
      emissiveIntensity: 2.2,
      roughness: 0.18,
      metalness: 0.05,
    });
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.set(rx, 0, rz);
    const bezel = new THREE.Mesh(bezelGeo, matChrome);
    holder.add(bezel);
    const dome = new THREE.Mesh(bulbGeo, mat);
    dome.position.y = 0.01;
    holder.add(dome);
    parent.add(holder);
    ledBulbs.push({ mat, baseColor, bankIdx });
  };

  // Side trim strips (8 per side)
  for (let i = 0; i < 8; i++) {
    const z = -0.38 + i * 0.115;
    addBulb(rockerPivot, 0.34, 0.0, z, 0, -Math.PI / 2.2, i, i % 4);
    addBulb(rockerPivot, -0.34, 0.0, z, 0, Math.PI / 2.2, i + 2, (i + 1) % 4);
  }
  // Front bumper arc (6 bulbs)
  for (let i = 0; i < 6; i++) {
    const a = -0.7 + (i / 5) * 1.4;
    addBulb(
      rockerPivot,
      Math.sin(a) * 0.29,
      0.01,
      0.55 + Math.cos(a) * 0.09,
      Math.PI / 2.3,
      0,
      i + 1,
      i % 3
    );
  }
  // Rear tail lip (4 bulbs)
  for (let i = 0; i < 4; i++) {
    const x = -0.18 + i * 0.12;
    addBulb(rockerPivot, x, 0.06, -0.58, -Math.PI / 2.4, 0, i + 3, i % 2);
  }
  // 2 Dashboard glowing arcade push-buttons
  const arcadeColors = [0xff1f4b, 0x26ff6b];
  for (let i = 0; i < 2; i++) {
    const c = new THREE.Color(arcadeColors[i]);
    const mat = new THREE.MeshStandardMaterial({
      color: c.clone().multiplyScalar(0.5),
      emissive: c.clone(),
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.022, 16), mat);
    btn.position.set(i === 0 ? -0.11 : 0.11, 0.36, 0.18);
    btn.rotation.x = -0.95;
    rockerPivot.add(btn);
    ledBulbs.push({ mat, baseColor: c, bankIdx: i * 2 });
  }

  // 4 Dynamic Colored PointLights casting vivid kiddy-ride neon onto floor & Emperor
  const dynamicLights = [];
  const lightConfigs = [
    { pos: [0.65, 0.12, 0.05], intensity: 0.42, distance: 4.5, color: 0xff2088 },
    { pos: [-0.65, 0.12, 0.05], intensity: 0.42, distance: 4.5, color: 0x00e5ff },
    { pos: [0, 0.08, 0.78], intensity: 0.34, distance: 4.0, color: 0xffe600 },
    { pos: [0, 0.50, 0.24], intensity: 0.22, distance: 2.2, color: 0x36ff33 },
  ];
  for (const cfg of lightConfigs) {
    const pl = new THREE.PointLight(cfg.color, cfg.intensity, cfg.distance, 2.0);
    pl.position.set(...cfg.pos);
    rockerPivot.add(pl);
    dynamicLights.push({ light: pl, baseIntensity: cfg.intensity });
  }

  // =========================================================
  // 5. ANCHORS FOR EMPEROR IK & SEAT PLACEMENT
  // =========================================================
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, 0.19, -0.09);
  rockerPivot.add(seatAnchor);

  const handleAnchorL = new THREE.Object3D();
  handleAnchorL.position.set(0.19, 0.485, 0.262);
  rockerPivot.add(handleAnchorL);

  const handleAnchorR = new THREE.Object3D();
  handleAnchorR.position.set(-0.19, 0.485, 0.262);
  rockerPivot.add(handleAnchorR);

  const footAnchorL = new THREE.Object3D();
  footAnchorL.position.set(0.27, -0.105, 0.11);
  rockerPivot.add(footAnchorL);

  const footAnchorR = new THREE.Object3D();
  footAnchorR.position.set(-0.27, -0.105, 0.11);
  rockerPivot.add(footAnchorR);

  // Beat-reactive LED chase updater
  function updateLights(time, beatPhase = 0, energy = 0.7, isRunning = true, neonScale = 1.0) {
    const ns = Math.max(0, neonScale);
    if (!isRunning) {
      for (let i = 0; i < ledBulbs.length; i++) {
        ledBulbs[i].mat.emissiveIntensity = 0.04;
      }
      for (let i = 0; i < dynamicLights.length; i++) {
        dynamicLights[i].light.intensity = 0.02;
      }
      ledDisplayMat.emissiveIntensity = 0.35;
      return;
    }

    const chaseIdx = Math.floor(time * 5.2 + beatPhase * 2) % 4;
    const pulse = 0.65 + 0.35 * Math.sin(beatPhase * Math.PI * 2) + energy * 0.45;
    const bulbBoost = Math.min(2.2, Math.max(0.15, ns));

    for (let i = 0; i < ledBulbs.length; i++) {
      const b = ledBulbs[i];
      const active = b.bankIdx === chaseIdx || Math.sin(time * 8 + i * 0.85) > 0.35;
      b.mat.emissiveIntensity = active ? (1.15 + pulse * 0.55) * bulbBoost : 0.16 * bulbBoost;
    }

    for (let i = 0; i < dynamicLights.length; i++) {
      const dl = dynamicLights[i];
      const colIdx = (Math.floor(time * 1.4) + i) % ledColors.length;
      const nextColIdx = (colIdx + 1) % ledColors.length;
      const frac = (time * 1.4) % 1;
      dl.light.color.copy(ledColors[colIdx]).lerp(ledColors[nextColIdx], frac);
      dl.light.intensity = dl.baseIntensity * (0.7 + pulse * 0.45) * ns;
    }

    ledDisplayMat.emissiveIntensity = 1.15 + 0.35 * Math.sin(time * 6.0);
  }

  return {
    group,
    rockerPivot,
    springMesh,
    crankArm,
    bellPivot,
    seatAnchor,
    handleAnchorL,
    handleAnchorR,
    footAnchorL,
    footAnchorR,
    ledBulbs,
    dynamicLights,
    ledDisplayMat,
    setCoinDisplay,
    updateLights,
  };
}
