import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const v00 = hash2(ix, iy, seed);
  const v10 = hash2(ix + 1, iy, seed);
  const v01 = hash2(ix, iy + 1, seed);
  const v11 = hash2(ix + 1, iy + 1, seed);
  const vx0 = v00 + (v10 - v00) * fx;
  const vx1 = v01 + (v11 - v01) * fx;
  return vx0 + (vx1 - vx0) * fy;
}

function fbm2D(x, y, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i * 19);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

function configureTexture(tex, { srgb = false, repeat = null, anisotropy = 8 } = {}) {
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function heightFieldToNormalTexture(height, w, h, strength = 2.0, opts = {}) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const tl = height[ym * w + xm];
      const tc = height[ym * w + x];
      const tr = height[ym * w + xp];
      const ml = height[y * w + xm];
      const mr = height[y * w + xp];
      const bl = height[yp * w + xm];
      const bc = height[yp * w + x];
      const br = height[yp * w + xp];

      const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return configureTexture(tex, { srgb: false, ...opts });
}

function scalarFieldToDataTexture(arr, w, h, opts = {}) {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(arr[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return configureTexture(tex, { srgb: false, ...opts });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function drawYunLeiPattern(ctx, x, y, size, color, lineWidth = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  const s = size;
  ctx.moveTo(-s * 0.45, s * 0.35);
  ctx.lineTo(-s * 0.45, -s * 0.35);
  ctx.lineTo(s * 0.35, -s * 0.35);
  ctx.lineTo(s * 0.35, s * 0.28);
  ctx.lineTo(-s * 0.22, s * 0.28);
  ctx.lineTo(-s * 0.22, -s * 0.14);
  ctx.lineTo(s * 0.14, -s * 0.14);
  ctx.lineTo(s * 0.14, s * 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawQinCloudMotif(ctx, cx, cy, r, strokeColor, fillColor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(r * 0.38, 0);
    ctx.bezierCurveTo(r * 0.72, -r * 0.4, r * 1.02, -r * 0.12, r * 0.85, r * 0.28);
    ctx.bezierCurveTo(r * 0.68, r * 0.48, r * 0.48, r * 0.28, r * 0.58, r * 0.12);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function createImperialBrocadeTextures(anisotropy = 8) {
  const size = 512;

  // 1. Black-indigo XuanYi silk with subtle dark-gold woven Qin motifs
  const blackCanvas = makeCanvas(size, size);
  const bctx = blackCanvas.getContext('2d');
  bctx.fillStyle = '#12131a';
  bctx.fillRect(0, 0, size, size);

  const img = bctx.getImageData(0, 0, size, size);
  const hBlack = new Float32Array(size * size);
  const rBlack = new Float32Array(size * size);
  const mBlack = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const twill = ((x + y * 2) % 4 < 2 ? 1 : -1) * 0.5 + 0.5;
      const weft = Math.sin(x * 0.75) * 0.5 + 0.5;
      const slub = fbm2D(x * 0.04, y * 0.04, 11, 3);
      hBlack[i] = twill * 0.35 + weft * 0.2 + slub * 0.25;
      rBlack[i] = 0.46 + slub * 0.24 - twill * 0.06;
      mBlack[i] = 0.02;

      const p = i * 4;
      const shade = 14 + slub * 11 + twill * 4;
      img.data[p] = shade * 0.92;
      img.data[p + 1] = shade * 0.95;
      img.data[p + 2] = shade * 1.25;
      img.data[p + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);

  // Subtle woven dark-gold Qin cloud medallions and scrolling lines
  const step = 128;
  for (let gy = 0; gy < size; gy += step) {
    for (let gx = 0; gx < size; gx += step) {
      const ox = gx + step * 0.5;
      const oy = gy + step * 0.5;
      drawQinCloudMotif(bctx, ox, oy, 30, 'rgba(176, 134, 58, 0.52)', 'rgba(136, 98, 42, 0.18)');
      drawYunLeiPattern(bctx, gx + 20, gy + 20, 26, 'rgba(155, 118, 52, 0.32)', 1.8);
    }
  }

  // Extract gold-thread mask from drawn motifs to raise metalness & lower roughness on gold embroidery
  const finalImg = bctx.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    const goldSignal = Math.max(0, (finalImg.data[p] - finalImg.data[p + 2]) / 90);
    if (goldSignal > 0.08) {
      const g = Math.min(1, goldSignal * 1.4);
      hBlack[i] += g * 0.38;
      rBlack[i] = rBlack[i] * (1 - g) + 0.26 * g;
      mBlack[i] = g * 0.82;
    }
  }

  const blackMap = configureTexture(new THREE.CanvasTexture(blackCanvas), {
    srgb: true,
    repeat: [2, 2],
    anisotropy,
  });
  const blackNormal = heightFieldToNormalTexture(hBlack, size, size, 1.8, {
    repeat: [2, 2],
    anisotropy,
  });
  const blackRoughness = scalarFieldToDataTexture(rBlack, size, size, {
    repeat: [2, 2],
    anisotropy,
  });
  const blackMetalness = scalarFieldToDataTexture(mBlack, size, size, {
    repeat: [2, 2],
    anisotropy,
  });

  // 2. Vermilion-crimson brocade border (XunShang / collar / BiXi)
  const redCanvas = makeCanvas(size, size);
  const rctx = redCanvas.getContext('2d');
  rctx.fillStyle = '#6f1814';
  rctx.fillRect(0, 0, size, size);
  const rImg = rctx.getImageData(0, 0, size, size);
  const hRed = new Float32Array(size * size);
  const rRed = new Float32Array(size * size);
  const mRed = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const weave = ((x + y) % 4 < 2 ? 1 : 0) * 0.35;
      const varN = fbm2D(x * 0.03, y * 0.03, 37, 3);
      hRed[i] = weave + varN * 0.25;
      rRed[i] = 0.5 + varN * 0.18;
      mRed[i] = 0.03;
      const p = i * 4;
      rImg.data[p] = 98 + varN * 32 + weave * 10;
      rImg.data[p + 1] = 20 + varN * 10;
      rImg.data[p + 2] = 18 + varN * 8;
      rImg.data[p + 3] = 255;
    }
  }
  rctx.putImageData(rImg, 0, 0);

  // Gold Qin fretwork bands
  rctx.strokeStyle = '#c89b44';
  rctx.lineWidth = 4;
  for (let y = 32; y < size; y += 64) {
    rctx.beginPath();
    rctx.moveTo(0, y - 22);
    rctx.lineTo(size, y - 22);
    rctx.moveTo(0, y + 22);
    rctx.lineTo(size, y + 22);
    rctx.stroke();
    for (let x = 32; x < size; x += 64) {
      drawYunLeiPattern(rctx, x, y, 32, '#d8ac52', 2.4);
    }
  }
  const redFinal = rctx.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    const gold = Math.max(0, (redFinal.data[p + 1] - 40) / 110);
    if (gold > 0.08) {
      const g = Math.min(1, gold);
      hRed[i] += g * 0.45;
      rRed[i] = rRed[i] * (1 - g) + 0.25 * g;
      mRed[i] = g * 0.85;
    }
  }

  return {
    black: {
      map: blackMap,
      normalMap: blackNormal,
      roughnessMap: blackRoughness,
      metalnessMap: blackMetalness,
    },
    vermilion: {
      map: configureTexture(new THREE.CanvasTexture(redCanvas), {
        srgb: true,
        repeat: [2, 2],
        anisotropy,
      }),
      normalMap: heightFieldToNormalTexture(hRed, size, size, 2.1, { repeat: [2, 2], anisotropy }),
      roughnessMap: scalarFieldToDataTexture(rRed, size, size, { repeat: [2, 2], anisotropy }),
      metalnessMap: scalarFieldToDataTexture(mRed, size, size, { repeat: [2, 2], anisotropy }),
    },
  };
}

export function createEmperorSkinTextures(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  // Base warm East Asian skin tone
  ctx.fillStyle = '#cf9e7c';
  ctx.fillRect(0, 0, size, size);

  // Subtle forehead, cheeks, under-eye, nose and lip tonal mapping aligned with frontal cylindrical UVs
  // UV convention: u=0.5 front center (+Z), v=0.5 mid-face (Canvas y=0 is v=1 top)
  const addRadial = (cx, cy, rx, ry, inner, outer) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Forehead warm light
  addRadial(size * 0.5, size * 0.30, 80, 48, 'rgba(232, 192, 160, 0.35)', 'rgba(232, 192, 160, 0)');
  // Cheekbone flush
  addRadial(size * 0.41, size * 0.53, 38, 28, 'rgba(196, 114, 92, 0.28)', 'rgba(196, 114, 92, 0)');
  addRadial(size * 0.59, size * 0.53, 38, 28, 'rgba(196, 114, 92, 0.28)', 'rgba(196, 114, 92, 0)');
  // Orbital / under-eye solemn shadow
  addRadial(size * 0.44, size * 0.46, 26, 15, 'rgba(118, 78, 66, 0.34)', 'rgba(118, 78, 66, 0)');
  addRadial(size * 0.56, size * 0.46, 26, 15, 'rgba(118, 78, 66, 0.34)', 'rgba(118, 78, 66, 0)');
  // Nose bridge highlight & subtle tip warmth
  addRadial(size * 0.5, size * 0.52, 14, 34, 'rgba(236, 198, 168, 0.32)', 'rgba(236, 198, 168, 0)');
  addRadial(size * 0.5, size * 0.56, 16, 12, 'rgba(198, 122, 102, 0.26)', 'rgba(198, 122, 102, 0)');
  // Lips (muted natural warm terracotta)
  addRadial(size * 0.5, size * 0.635, 22, 9, 'rgba(164, 90, 82, 0.72)', 'rgba(164, 90, 82, 0)');
  // Jaw / chin shadow
  addRadial(size * 0.5, size * 0.73, 48, 24, 'rgba(128, 88, 68, 0.28)', 'rgba(128, 88, 68, 0)');

  // Micro skin mottling & subtle organic pores (no horizontal sine stripes)
  const img = ctx.getImageData(0, 0, size, size);
  const hSkin = new Float32Array(size * size);
  const rSkin = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const pore = valueNoise2D(x * 0.45, y * 0.45, 71);
      const micro = fbm2D(x * 0.08, y * 0.08, 83, 3);
      hSkin[i] = pore * 0.12 + micro * 0.10;

      // Oilier T-zone, slightly drier cheeks/neck
      const distCenter = Math.hypot((x / size - 0.5) * 1.4, y / size - 0.48);
      const tZone = Math.max(0, 1 - distCenter * 3.2);
      rSkin[i] = 0.58 - tZone * 0.14 + (pore - 0.5) * 0.05;

      const p = i * 4;
      const jitter = (micro - 0.5) * 8 + (pore - 0.5) * 3;
      img.data[p] = Math.max(0, Math.min(255, img.data[p] + jitter));
      img.data[p + 1] = Math.max(0, Math.min(255, img.data[p + 1] + jitter * 0.85));
      img.data[p + 2] = Math.max(0, Math.min(255, img.data[p + 2] + jitter * 0.75));
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, anisotropy }),
    normalMap: heightFieldToNormalTexture(hSkin, size, size, 0.55, { anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rSkin, size, size, { anisotropy }),
  };
}

export function createCheapPlasticTextures(baseHex = '#efe6cf', grimeIntensity = 0.65, seed = 101, anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const col = new THREE.Color(baseHex);
  const baseR = Math.round(col.r * 255);
  const baseG = Math.round(col.g * 255);
  const baseB = Math.round(col.b * 255);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const sunYellow = fbm2D(x * 0.015, y * 0.015, seed, 4);
      const grimePatch = Math.max(0, fbm2D(x * 0.032, y * 0.032, seed + 29, 4) - 0.45) * 1.8;
      const orangePeel = valueNoise2D(x * 0.35, y * 0.35, seed + 7);
      const speck = valueNoise2D(x * 0.9, y * 0.9, seed + 53) > 0.92 ? 1 : 0;

      // Yellowing & dirty grime darkening
      const yellowShift = (sunYellow - 0.4) * 26 * grimeIntensity;
      const grimeDark = (grimePatch * 38 + speck * 32) * grimeIntensity;

      const p = i * 4;
      img.data[p] = Math.max(0, Math.min(255, baseR + yellowShift * 0.5 - grimeDark));
      img.data[p + 1] = Math.max(0, Math.min(255, baseG + yellowShift * 0.25 - grimeDark * 1.05));
      img.data[p + 2] = Math.max(0, Math.min(255, baseB - yellowShift * 1.15 - grimeDark * 1.15));
      img.data[p + 3] = 255;

      // Height: subtle blow-molded orange peel
      height[i] = orangePeel * 0.22 + sunYellow * 0.08;
      // Cheap plastic glossy base (0.24) + dusty matte grime patches (0.68)
      rough[i] = 0.24 + grimePatch * 0.42 * grimeIntensity + (orangePeel - 0.5) * 0.06;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Add realistic intersecting micro-scratches onto albedo, height, and roughness
  const rng = mulberry32(seed + 404);
  for (let s = 0; s < 160; s++) {
    const x0 = rng() * size;
    const y0 = rng() * size;
    const angle = rng() * Math.PI * 2;
    const len = 10 + rng() * 55;
    const x1 = x0 + Math.cos(angle) * len;
    const y1 = y0 + Math.sin(angle) * len;
    const isDarkScuff = rng() < 0.45;

    ctx.strokeStyle = isDarkScuff
      ? `rgba(65, 58, 48, ${0.12 + rng() * 0.16 * grimeIntensity})`
      : `rgba(255, 250, 240, ${0.14 + rng() * 0.18})`;
    ctx.lineWidth = 0.7 + rng() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Carve scratch into height and roughness maps
    const steps = Math.ceil(len);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const sx = Math.floor(x0 + (x1 - x0) * t);
      const sy = Math.floor(y0 + (y1 - y0) * t);
      if (sx >= 0 && sx < size && sy >= 0 && sy < size) {
        const idx = sy * size + sx;
        height[idx] -= 0.28;
        rough[idx] = Math.min(0.85, rough[idx] + 0.36);
      }
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, anisotropy }),
    normalMap: heightFieldToNormalTexture(height, size, size, 1.5, { anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rough, size, size, { anisotropy }),
  };
}

export function createKiddyStickerTexture(variant = 'side', anisotropy = 8) {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  if (variant === 'side') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#ffe44c');
    grad.addColorStop(0.5, '#ff684a');
    grad.addColorStop(1, '#31b8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Inner bright banner pill
    ctx.fillStyle = '#fff9df';
    ctx.strokeStyle = '#ff2e63';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(18, 22, w - 36, h - 44, 28);
    ctx.fill();
    ctx.stroke();

    // Little retro stars
    const stars = [
      [62, 68, '#ffbe0b'],
      [448, 72, '#00bbf9'],
      [75, 190, '#ff006e'],
      [435, 188, '#8338ec'],
    ];
    for (const [sx, sy, sc] of stars) {
      ctx.fillStyle = sc;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rad = k % 2 === 0 ? 18 : 8;
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        if (k === 0) ctx.moveTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
        else ctx.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#d91642';
    ctx.font = 'bold 54px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('喜羊羊快乐号', w / 2, 118);

    ctx.fillStyle = '#1864ab';
    ctx.font = 'bold 28px "PingFang SC", sans-serif';
    ctx.fillText('一元一次 · 投币摇摇乐', w / 2, 178);
  } else if (variant === 'coin') {
    ctx.fillStyle = '#ffcf33';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d62828';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#b5171e';
    ctx.font = 'bold 48px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('请投 1 元硬币', w / 2, 102);
    ctx.fillStyle = '#1d3557';
    ctx.font = 'bold 30px "PingFang SC", sans-serif';
    ctx.fillText('严禁投入游戏币/假币', w / 2, 172);
  } else {
    // Dashboard cartoon gauge sticker
    ctx.fillStyle = '#2596be';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 22);
    ctx.fill();

    // Speedometer arc
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w * 0.34, h * 0.64, 72, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#2ecc71';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w * 0.34, h * 0.64, 72, Math.PI, Math.PI * 1.6);
    ctx.stroke();

    // Needle
    ctx.strokeStyle = '#1d1d1f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.64);
    ctx.lineTo(w * 0.34 + 48, h * 0.64 - 44);
    ctx.stroke();

    ctx.fillStyle = '#e63946';
    ctx.font = 'bold 34px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('坐稳扶好', w * 0.72, 112);
    ctx.fillStyle = '#1d3557';
    ctx.font = 'bold 26px "PingFang SC", sans-serif';
    ctx.fillText('开心出发!', w * 0.72, 162);
  }

  // Sun-fade + peeling/scuffed corners
  const rng = mulberry32(variant.length * 911);
  ctx.fillStyle = 'rgba(255, 245, 210, 0.16)';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 45; i++) {
    ctx.strokeStyle = `rgba(90, 75, 55, ${0.15 + rng() * 0.22})`;
    ctx.lineWidth = 1 + rng() * 2;
    const x = rng() * w;
    const y = rng() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 44, y + (rng() - 0.5) * 26);
    ctx.stroke();
  }
  // Torn/peeled corner paper smudge
  ctx.fillStyle = '#d8cfb8';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34, 0);
  ctx.lineTo(0, 28);
  ctx.closePath();
  ctx.fill();

  return configureTexture(new THREE.CanvasTexture(c), { srgb: true, anisotropy });
}

export function createPleasantGoatFaceTexture(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  // Aged slightly yellowed warm plastic milk-white face base
  ctx.fillStyle = '#f2e8d2';
  ctx.fillRect(0, 0, size, size);

  // Subtle grime & sun yellowing around edges
  const rad = ctx.createRadialGradient(size / 2, size / 2, 70, size / 2, size / 2, 265);
  rad.addColorStop(0, 'rgba(255, 249, 238, 0.25)');
  rad.addColorStop(1, 'rgba(184, 162, 128, 0.38)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Big cartoon eyes (centered around u=0.5 front)
  const drawEye = (cx, cy, flip = 1) => {
    // White sclera oval
    ctx.fillStyle = '#fcfaf2';
    ctx.strokeStyle = '#241d19';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Big glossy dark brown-black pupil/iris
    ctx.fillStyle = '#1b1412';
    ctx.beginPath();
    ctx.ellipse(cx + flip * -3, cy + 3, 22, 29, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin cartoon catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy - 10, 8, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 12, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Curved joyful brow arch
    ctx.strokeStyle = '#2d221c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 42, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  };

  drawEye(size * 0.37, size * 0.44, 1);
  drawEye(size * 0.63, size * 0.44, -1);

  // Rosy painted blush ovals
  ctx.fillStyle = 'rgba(242, 118, 126, 0.56)';
  ctx.beginPath();
  ctx.ellipse(size * 0.28, size * 0.57, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(size * 0.72, size * 0.57, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute pink triangle nose
  ctx.fillStyle = '#f26a8d';
  ctx.strokeStyle = '#331c20';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(size * 0.5 - 16, size * 0.54);
  ctx.quadraticCurveTo(size * 0.5, size * 0.52, size * 0.5 + 16, size * 0.54);
  ctx.quadraticCurveTo(size * 0.5, size * 0.59, size * 0.5 - 16, size * 0.54);
  ctx.fill();
  ctx.stroke();

  // Cheerful W-mouth smile
  ctx.strokeStyle = '#2b1c1a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.57);
  ctx.lineTo(size * 0.5, size * 0.63);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size * 0.455, size * 0.63, 22, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size * 0.545, size * 0.63, 22, 0.15 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  // Subtle cheap factory print scuffing & plastic grime marks
  const rng = mulberry32(2026);
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = `rgba(110, 96, 75, ${0.08 + rng() * 0.12})`;
    ctx.lineWidth = 1 + rng() * 1.4;
    const sx = rng() * size;
    const sy = rng() * size;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 30, sy + (rng() - 0.5) * 30);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(c), { srgb: true, anisotropy });
}

export function createQinFloorTileTextures(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const tiles = 2; // 2x2 tiles per texture tile
  const tilePx = size / tiles;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const tx = Math.floor(x / tilePx);
      const ty = Math.floor(y / tilePx);
      const lx = x % tilePx;
      const ly = y % tilePx;

      const edgeDist = Math.min(lx, ly, tilePx - 1 - lx, tilePx - 1 - ly);
      const isMortar = edgeDist < 4;
      const bevel = Math.min(1, edgeDist / 9);

      const tileSeed = hash2(tx, ty, 33);
      const grain = fbm2D(x * 0.045, y * 0.045, 77, 4);
      const dampWear = fbm2D(x * 0.015, y * 0.015, 99, 3);

      const p = i * 4;
      if (isMortar) {
        height[i] = 0.05;
        rough[i] = 0.88;
        img.data[p] = 16;
        img.data[p + 1] = 18;
        img.data[p + 2] = 22;
      } else {
        height[i] = 0.45 + bevel * 0.35 + grain * 0.16;
        // Polished dark Qin slate with glossy damp reflection zones (dreamcore)
        rough[i] = 0.18 + dampWear * 0.32 + (1 - bevel) * 0.18;
        const base = 26 + tileSeed * 11 + grain * 14;
        img.data[p] = base * 0.94;
        img.data[p + 1] = base * 0.98;
        img.data[p + 2] = base * 1.12;
      }
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, repeat: [11, 13], anisotropy }),
    normalMap: heightFieldToNormalTexture(height, size, size, 2.2, { repeat: [11, 13], anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rough, size, size, { repeat: [11, 13], anisotropy }),
  };
}

export function createQinStoneTextures(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const n1 = fbm2D(x * 0.025, y * 0.025, 401, 4);
      const chisel = Math.abs(Math.sin(x * 0.18 + n1 * 3.0)) * 0.15;
      const speck = valueNoise2D(x * 0.4, y * 0.4, 409);

      height[i] = n1 * 0.55 + chisel + speck * 0.2;
      rough[i] = 0.52 + (1 - n1) * 0.32;

      const p = i * 4;
      const val = 42 + n1 * 24 + chisel * 18;
      img.data[p] = val * 0.92;
      img.data[p + 1] = val * 0.98;
      img.data[p + 2] = val * 1.08;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, repeat: [2, 2], anisotropy }),
    normalMap: heightFieldToNormalTexture(height, size, size, 2.0, { repeat: [2, 2], anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rough, size, size, { repeat: [2, 2], anisotropy }),
  };
}

export function createDanbiReliefTextures(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d323b';
  ctx.fillRect(0, 0, size, size);

  // Draw embossed Qin cloud-dragon / PanChi relief onto canvas to build relief heightfield
  ctx.strokeStyle = '#9aa5b5';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.lineWidth = 5;
  ctx.strokeRect(36, 36, size - 72, size - 72);

  // Scrolling central dragon-cloud wave
  for (let k = 0; k < 5; k++) {
    const cy = 92 + k * 82;
    drawQinCloudMotif(ctx, size * 0.5, cy, 48, '#a4b0bf', '#5f6977');
    drawYunLeiPattern(ctx, 88, cy, 42, '#8b96a6', 5);
    drawYunLeiPattern(ctx, size - 88, cy, 42, '#8b96a6', 5);
  }

  const reliefImg = ctx.getImageData(0, 0, size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const p = i * 4;
      const relief = (reliefImg.data[p] - 45) / 140;
      const stoneNoise = fbm2D(x * 0.04, y * 0.04, 555, 3);
      height[i] = Math.max(0, relief) * 0.75 + stoneNoise * 0.25;
      rough[i] = 0.68 - Math.max(0, relief) * 0.24;

      const shade = 44 + Math.max(0, relief) * 38 + stoneNoise * 14;
      reliefImg.data[p] = shade * 0.92;
      reliefImg.data[p + 1] = shade * 0.98;
      reliefImg.data[p + 2] = shade * 1.08;
    }
  }
  ctx.putImageData(reliefImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, anisotropy }),
    normalMap: heightFieldToNormalTexture(height, size, size, 3.4, { anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rough, size, size, { anisotropy }),
  };
}

export function createQinLacquerPillarTextures(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const grain = fbm2D(x * 0.08, y * 0.012, 601, 4);
      const age = fbm2D(x * 0.02, y * 0.02, 617, 3);
      const craquelure = Math.abs(fbm2D(x * 0.07, y * 0.07, 631, 2) - 0.5) < 0.015 ? 1 : 0;

      height[i] = grain * 0.35 - craquelure * 0.25;
      rough[i] = 0.28 + age * 0.24 + craquelure * 0.3;

      const p = i * 4;
      const darkCrack = craquelure * 28;
      img.data[p] = Math.max(18, 88 + grain * 26 - age * 16 - darkCrack);
      img.data[p + 1] = Math.max(6, 20 + grain * 8 - darkCrack * 0.5);
      img.data[p + 2] = Math.max(6, 17 + grain * 7 - darkCrack * 0.5);
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, repeat: [2, 4], anisotropy }),
    normalMap: heightFieldToNormalTexture(height, size, size, 1.4, { repeat: [2, 4], anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rough, size, size, { repeat: [2, 4], anisotropy }),
  };
}

export function createQinBronzeTextures(anisotropy = 8) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3c3324';
  ctx.fillRect(0, 0, size, size);

  // Geometric Qin Taotie / HuiWen band relief
  for (let y = 24; y < size; y += 64) {
    for (let x = 24; x < size; x += 64) {
      drawYunLeiPattern(ctx, x + 16, y + 16, 40, '#806a45', 4);
    }
  }

  const img = ctx.getImageData(0, 0, size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const p = i * 4;
      const raised = Math.max(0, (img.data[p] - 60) / 70);
      const patina = Math.max(0, fbm2D(x * 0.035, y * 0.035, 709, 4) - 0.42) * 1.9;
      const oxide = Math.max(0, (1 - raised) * patina);

      height[i] = raised * 0.65 + fbm2D(x * 0.09, y * 0.09, 719, 3) * 0.2;
      rough[i] = 0.34 + (1 - raised) * 0.2 + oxide * 0.38;
      metal[i] = Math.max(0.12, 0.84 - oxide * 0.68);

      // Blend antique dark bronze with verdigris green-teal oxide in crevices
      const br = 68 + raised * 52;
      const bg = 56 + raised * 42;
      const bb = 36 + raised * 26;
      const vr = 56;
      const vg = 104;
      const vb = 92;
      const t = Math.min(0.82, oxide);
      img.data[p] = br * (1 - t) + vr * t;
      img.data[p + 1] = bg * (1 - t) + vg * t;
      img.data[p + 2] = bb * (1 - t) + vb * t;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(c), { srgb: true, repeat: [2, 2], anisotropy }),
    normalMap: heightFieldToNormalTexture(height, size, size, 2.5, { repeat: [2, 2], anisotropy }),
    roughnessMap: scalarFieldToDataTexture(rough, size, size, { repeat: [2, 2], anisotropy }),
    metalnessMap: scalarFieldToDataTexture(metal, size, size, { repeat: [2, 2], anisotropy }),
  };
}

export function createImperialScreenTexture(anisotropy = 8) {
  const w = 1024;
  const h = 768;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Deep obsidian lacquer background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0c0d14');
  bg.addColorStop(0.55, '#13141c');
  bg.addColorStop(1, '#09090d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Gold-leaf layered cosmic mountains & Qin cloud sea
  const drawMtn = (yBase, amp, color, stroke) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      const y =
        yBase -
        Math.sin(x * 0.008 + yBase) * amp -
        Math.cos(x * 0.021) * (amp * 0.45) -
        fbm2D(x * 0.01, yBase * 0.01, 881, 3) * amp * 0.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };

  drawMtn(h * 0.42, 75, 'rgba(92, 68, 30, 0.25)', 'rgba(201, 160, 82, 0.55)');
  drawMtn(h * 0.58, 95, 'rgba(68, 50, 22, 0.35)', 'rgba(218, 178, 96, 0.72)');
  drawMtn(h * 0.76, 65, 'rgba(34, 24, 14, 0.55)', 'rgba(186, 145, 68, 0.6)');

  // Great central golden solar-dragon disc behind the kiddy ride
  const sunGrad = ctx.createRadialGradient(w / 2, h * 0.34, 10, w / 2, h * 0.34, 145);
  sunGrad.addColorStop(0, 'rgba(222, 182, 92, 0.48)');
  sunGrad.addColorStop(0.55, 'rgba(170, 128, 54, 0.16)');
  sunGrad.addColorStop(1, 'rgba(170, 128, 54, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.34, 145, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 6; i++) {
    const cx = 110 + i * 160;
    const cy = 140 + (i % 2) * 85;
    drawQinCloudMotif(ctx, cx, cy, 42, 'rgba(205, 166, 86, 0.6)', 'rgba(140, 102, 40, 0.15)');
  }

  // Ornate Qin YunLei border
  ctx.strokeStyle = '#b98d3e';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  for (let x = 44; x < w - 44; x += 56) {
    drawYunLeiPattern(ctx, x, 42, 26, 'rgba(205, 166, 86, 0.65)', 2);
    drawYunLeiPattern(ctx, x, h - 42, 26, 'rgba(205, 166, 86, 0.65)', 2);
  }

  return configureTexture(new THREE.CanvasTexture(c), { srgb: true, anisotropy });
}

export function createDreamcoreEquirectEnvMap() {
  const w = 256;
  const h = 128;
  const data = new Float32Array(w * h * 4);

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 bottom, 1 top (DataTexture flipY=false)
    const theta = (1 - v) * Math.PI; // 0 top, PI bottom
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const phi = u * Math.PI * 2;
      const dx = -sinTheta * Math.sin(phi);
      const dy = cosTheta;
      const dz = -sinTheta * Math.cos(phi);

      // Base cavernous palace interior bounce (deep moody indigo-slate)
      let r = 0.045;
      let g = 0.055;
      let b = 0.085;

      if (dy < 0) {
        // Warm dark floor bounce
        r = 0.035;
        g = 0.03;
        b = 0.04;
      }

      // High clerestory dreamcore moonlight windows on left & right walls
      const sideMoonL = Math.max(0, -dx * 0.85 + dy * 0.52);
      const sideMoonR = Math.max(0, dx * 0.72 + dy * 0.56);
      const clerestory = Math.pow(sideMoonL, 10) * 1.45 + Math.pow(sideMoonR, 12) * 0.95;
      r += clerestory * 0.58;
      g += clerestory * 0.78;
      b += clerestory * 1.15;

      // Soft warm palace lantern glow pockets around horizon
      const lantern1 = Math.pow(Math.max(0, dx * 0.6 + dz * 0.7 - Math.abs(dy) * 0.8), 14) * 2.2;
      const lantern2 = Math.pow(Math.max(0, -dx * 0.65 + dz * 0.65 - Math.abs(dy) * 0.8), 14) * 2.0;
      r += (lantern1 + lantern2) * 1.15;
      g += (lantern1 + lantern2) * 0.58;
      b += (lantern1 + lantern2) * 0.22;

      // Faint surreal cyan/magenta dreamcore horizon shimmer
      const horizon = Math.exp(-dy * dy * 14);
      r += horizon * 0.06;
      g += horizon * 0.08;
      b += horizon * 0.13;

      const idx = (y * w + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftGlowSpriteTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(255, 248, 230, 0.65)');
  g.addColorStop(0.65, 'rgba(210, 230, 255, 0.15)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(new THREE.CanvasTexture(c), { srgb: true });
}
