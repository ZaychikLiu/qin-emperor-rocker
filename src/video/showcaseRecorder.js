import * as THREE from 'three';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

export class ShowcaseRecorder {
  constructor({
    renderer,
    scene,
    camera,
    controls,
    motionCtrl,
    rockingCar,
    emperorRig,
    musicSynth,
    lightingState,
    applyLightingState,
    applyLightingPreset,
    enablePathTracing,
    disablePathTracing,
    stepPathTracerSample,
    getPathTracerSamples,
    renderRealtimeFrame,
    isDreamcoreFilterOn,
    onStatus,
    onComplete,
  }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.motionCtrl = motionCtrl;
    this.rockingCar = rockingCar;
    this.emperorRig = emperorRig;
    this.musicSynth = musicSynth;
    this.lightingState = lightingState;
    this.applyLightingState = applyLightingState;
    this.applyLightingPreset = applyLightingPreset;
    this.enablePathTracing = enablePathTracing;
    this.disablePathTracing = disablePathTracing;
    this.stepPathTracerSample = stepPathTracerSample;
    this.getPathTracerSamples = getPathTracerSamples;
    this.renderRealtimeFrame = renderRealtimeFrame;
    this.isDreamcoreFilterOn = isDreamcoreFilterOn;
    this.onStatus = onStatus;
    this.onComplete = onComplete;

    this.active = false;
    this.elapsed = 0;
    this.totalDuration = 49.0;

    // Director cue flags
    this.dropTriggered = false;
    this.musicStarted = false;
    this.jiazuPunchTriggered = false;
    this.youeryuanTriggered = false;
    this.splitPending = false;
    this.splitBaked = false;
    this.isBakingPT = false;
    this.powerDownTriggered = false;
    this.activeLightPresetId = 'moonlight';

    this.width = 1280;
    this.height = 720;
    this.compCanvas = document.createElement('canvas');
    this.compCanvas.width = this.width;
    this.compCanvas.height = this.height;
    this.compCtx = this.compCanvas.getContext('2d');

    // Offscreen snapshots for crisp 45-SPP split-wipe comparison
    this.rtSnapCanvas = document.createElement('canvas');
    this.rtSnapCanvas.width = this.width;
    this.rtSnapCanvas.height = this.height;
    this.rtSnapCtx = this.rtSnapCanvas.getContext('2d');

    this.ptSnapCanvas = document.createElement('canvas');
    this.ptSnapCanvas.width = this.width;
    this.ptSnapCanvas.height = this.height;
    this.ptSnapCtx = this.ptSnapCanvas.getContext('2d');

    this.recorder = null;
    this.chunks = [];
    this._headWorld = new THREE.Vector3();
  }

  _pickMimeType() {
    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
  }

  async start() {
    if (this.active) return;
    this.active = true;
    this.elapsed = 0;
    this.dropTriggered = false;
    this.musicStarted = false;
    this.jiazuPunchTriggered = false;
    this.youeryuanTriggered = false;
    this.splitPending = false;
    this.splitBaked = false;
    this.isBakingPT = false;
    this.powerDownTriggered = false;
    this.activeLightPresetId = 'moonlight';
    this.chunks = [];

    await this.musicSynth.loadVocals();

    // Act 1 Cold Open: dark moonlit hall, powered-off kiddy ride, eerie palace ambience
    this.disablePathTracing();
    this.applyLightingPreset('moonlight');
    this.musicSynth.stop();
    this.musicSynth.setVocalsEnabled(false);
    this.musicSynth.setMode('medley');
    this.musicSynth.startPalaceAmbience(0.24);

    this.motionCtrl.setSpeedScale(1.0);
    this.motionCtrl.forceIdle();
    this.rockingCar.setCoinDisplay('00');
    this.motionCtrl.update(0.016, 0, 0, 0);

    const videoStream = this.compCanvas.captureStream(30);
    const audioStream = this.musicSynth.getAudioStream();
    const combinedTracks = [...videoStream.getVideoTracks()];
    if (audioStream) {
      combinedTracks.push(...audioStream.getAudioTracks());
    }
    const combinedStream = new MediaStream(combinedTracks);

    const mimeType = this._pickMimeType();
    const opts = mimeType
      ? { mimeType, videoBitsPerSecond: 6_500_000, audioBitsPerSecond: 160_000 }
      : { videoBitsPerSecond: 6_500_000 };
    this.recorder = new MediaRecorder(combinedStream, opts);

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.recorder.onstop = async () => {
      const blob = new Blob(this.chunks, { type: mimeType || 'video/webm' });
      this.disablePathTracing();
      this.musicSynth.stopPalaceAmbience();
      this.applyLightingPreset('dreamcore');
      this.motionCtrl.setSpeedScale(1.0);
      this.rockingCar.setCoinDisplay('01');
      if (!this.motionCtrl.isActive()) {
        this.motionCtrl.triggerCoinStart();
      }
      this.active = false;
      this.onStatus?.('正在保存导演剪辑版预览视频…');

      try {
        if (!import.meta.env.DEV) {
          throw new Error('Static deployment uses browser download');
        }
        const res = await fetch('/api/save-recording', {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: blob,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        this.onStatus?.(`预览视频已保存 (${(json.bytes / 1048576).toFixed(1)} MB)`);
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn('Server save failed, triggering browser download fallback:', err);
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'qin_emperor_rocker_director.webm';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        this.onStatus?.('预览视频已下载到本地');
      }
      this.onComplete?.();
    };

    this.recorder.start(250);
    this.onStatus?.('导演剪辑版录制中: 0.0 / 49s');
  }

  _setLightPresetOnce(presetId) {
    if (this.activeLightPresetId !== presetId) {
      this.activeLightPresetId = presetId;
      this.applyLightingPreset(presetId);
    }
  }

  _drawWebGLCover(targetCtx) {
    const src = this.renderer.domElement;
    const w = this.width;
    const h = this.height;
    const srcAspect = src.width / Math.max(1, src.height);
    const dstAspect = w / h;
    let sx = 0;
    let sy = 0;
    let sw = src.width;
    let sh = src.height;
    if (srcAspect > dstAspect) {
      sw = src.height * dstAspect;
      sx = (src.width - sw) * 0.5;
    } else if (srcAspect < dstAspect) {
      sh = src.width / dstAspect;
      sy = (src.height - sh) * 0.5;
    }
    targetCtx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  }

  async _bakeSplitWipeSnapshots() {
    this.isBakingPT = true;
    this.onStatus?.('正在离线渲染 45 SPP 高清路径追踪对比帧…');

    if (this.recorder && this.recorder.state === 'recording') {
      this.recorder.pause();
    }
    await this.musicSynth.suspendContext();

    // Snapshot clean Real-Time PBR + GTAO frame at upright noble pose
    const seg = this._getCameraForTime(35.0);
    this.camera.position.copy(seg.pos);
    this.controls.target.copy(seg.target);
    this.controls.update();
    this.renderRealtimeFrame();
    this._drawWebGLCover(this.rtSnapCtx);

    // Enable Path Tracer and bake 45 clean samples off-recording
    await this.enablePathTracing();
    const TARGET_SPP = 45;
    while (this.getPathTracerSamples() < TARGET_SPP && this.active) {
      this.stepPathTracerSample();
      await new Promise((r) => requestAnimationFrame(r));
    }
    this._drawWebGLCover(this.ptSnapCtx);

    // Restore Real-Time mode immediately before resuming recording
    this.disablePathTracing();
    this.splitBaked = true;
    this.isBakingPT = false;

    await this.musicSynth.resumeContext();
    if (this.recorder && this.recorder.state === 'paused') {
      this.recorder.resume();
    }
  }

  _getCameraForTime(t) {
    // Act 1 (0 - 5.5s): Solemn low push-in up the stairs -> Coin Drop reveal!
    if (t < 5.5) {
      const p = easeInOutCubic(t / 5.5);
      return {
        pos: new THREE.Vector3(lerp(0.85, 2.35, p), lerp(1.05, 2.15, p), lerp(8.4, 3.65, p)),
        target: new THREE.Vector3(0, lerp(1.45, 1.54, p), lerp(0.1, 0.18, p)),
      };
    }

    // Act 2a (5.5 - 12.0s): Pure Hero 3/4 Orbit
    if (t < 12.0) {
      const p = (t - 5.5) / 6.5;
      const angle = lerp(0.58, -0.38, p);
      const r = 3.72;
      return {
        pos: new THREE.Vector3(Math.sin(angle) * r, 2.15 + Math.sin(p * Math.PI) * 0.18, Math.cos(angle) * r),
        target: new THREE.Vector3(0, 1.52, 0.16),
      };
    }

    // Act 2b (12.0 - 17.5s): Unobstructed Right-Side Face & Crown Close-Up
    if (t < 17.5) {
      const p = easeInOutCubic((t - 12.0) / 5.5);
      this.emperorRig.head.getWorldPosition(this._headWorld);
      const hy = this._headWorld.y;
      const hz = this._headWorld.z;
      return {
        pos: new THREE.Vector3(0.78 - p * 0.34, hy + 0.14, hz + 0.98),
        target: new THREE.Vector3(this._headWorld.x, hy - 0.03, hz),
      };
    }

    // Act 2c (17.5 - 22.5s): Low 3/4 Detail Sweep of Scuffed Plastic, Coin Box, IK Grip
    if (t < 22.5) {
      const p = easeInOutCubic((t - 17.5) / 5.0);
      return {
        pos: new THREE.Vector3(-1.74 + p * 0.52, 1.50 - p * 0.10, 1.84 + p * 0.38),
        target: new THREE.Vector3(0, 1.18, 0.24),
      };
    }

    // Act 3 (22.5 - 35.0s): Beat-Synced Speed Burst & Lighting Mood Showcase
    if (t < 35.0) {
      const p = (t - 22.5) / 12.5;
      const angle = lerp(-0.62, 0.68, p);
      const r = 3.95;
      return {
        pos: new THREE.Vector3(Math.sin(angle) * r, 2.24, Math.cos(angle) * r),
        target: new THREE.Vector3(0, 1.50, 0.14),
      };
    }

    // Act 4 (35.0 - 42.0s): Split-Wipe Frame (PBR+GTAO vs 45 SPP Path Tracing)
    if (t < 42.0) {
      return {
        pos: new THREE.Vector3(2.25, 2.18, 3.35),
        target: new THREE.Vector3(0, 1.52, 0.18),
      };
    }

    // Act 5 (42.0 - 49.0s): Dreamcore Power-Down Pull-Back
    const p = easeInOutCubic((t - 42.0) / 7.0);
    return {
      pos: new THREE.Vector3(lerp(2.25, 3.4, p), lerp(2.18, 2.65, p), lerp(3.35, 7.2, p)),
      target: new THREE.Vector3(0, lerp(1.52, 1.72, p), lerp(0.18, 0.0, p)),
    };
  }

  async step(dt) {
    if (!this.active || this.isBakingPT) return;
    this.elapsed += dt;
    const t = this.elapsed;

    // 3.8s: Coin Drop & Sudden Awakening!
    if (!this.dropTriggered && t >= 3.8) {
      this.dropTriggered = true;
      this.rockingCar.setCoinDisplay('01');
      this._setLightPresetOnce('dreamcore');
      this.musicSynth.playCoinClink(false);
      this.musicSynth.playOneShotVocal('welcome_coin', 1.15);
      this.motionCtrl.triggerCoinStart();
    }

    // 4.5s: Pure instrumental 《爸爸的爸爸叫什么》 kicks in; wind drone fades out
    if (!this.musicStarted && t >= 4.5) {
      this.musicStarted = true;
      this.musicSynth.stopPalaceAmbience();
      this.musicSynth.start('jiazu');
    }

    // 7.2s: Drop 1 iconic punchline phrase while keeping pure instrumental before & after
    if (!this.jiazuPunchTriggered && t >= 7.2) {
      this.jiazuPunchTriggered = true;
      this.musicSynth.playOneShotVocal('jiazu_1', 1.12);
    }

    // 13.8s: Switch to 《爸爸妈妈去上班，我上幼儿园》 + 1 punchline phrase on Emperor's deadpan face!
    if (!this.youeryuanTriggered && t >= 13.8) {
      this.youeryuanTriggered = true;
      this.musicSynth.switchTrackImmediate('youeryuan');
      this.musicSynth.playOneShotVocal('youeryuan_1', 1.15);
    }

    // Act 3 (22.5 - 35.0s): Beat-synced speed burst & lighting switches
    if (t >= 22.5 && t < 26.0) {
      const lt = t - 22.5;
      const spd = lt < 1.6 ? lerp(1.0, 1.65, easeInOutCubic(lt / 1.6)) : lerp(1.65, 1.0, easeInOutCubic((lt - 1.6) / 1.9));
      this.motionCtrl.setSpeedScale(spd);
    } else if (t >= 26.0 && t < 29.0) {
      this.motionCtrl.setSpeedScale(1.0);
      this._setLightPresetOnce('moonlight');
    } else if (t >= 29.0 && t < 31.8) {
      this._setLightPresetOnce('candle');
    } else if (t >= 31.8 && t < 35.0) {
      this._setLightPresetOnce('disco');
    }

    // Act 4 (35.0s): Restore Dreamcore & bake crisp 45-SPP Path Tracing comparison frame
    if (t >= 35.0 && !this.splitBaked) {
      this._setLightPresetOnce('dreamcore');
      this.splitPending = true;
    }
    if (this.splitPending && !this.splitBaked) {
      const pitch = this.motionCtrl.car.rockerPivot.rotation.x;
      if (pitch <= -0.02 || t >= 36.2) {
        this.splitPending = false;
        await this._bakeSplitWipeSnapshots();
        return;
      }
    }

    // Act 5 (42.2s): Time's up! Coin display -> 00, abrupt music stop (3s palace reverb tail!), power-down clunk, coast-down
    if (!this.powerDownTriggered && t >= 42.2) {
      this.powerDownTriggered = true;
      this.rockingCar.setCoinDisplay('00');
      this.musicSynth.stop();
      this.musicSynth.playPowerDownClunk();
      this.musicSynth.startPalaceAmbience(0.24);
      if (this.motionCtrl.isActive()) {
        this.motionCtrl.toggleRun();
      }
      this._setLightPresetOnce('moonlight');
    }

    // Fade out neon & lights gently during ending pull-back
    if (this.powerDownTriggered) {
      const ep = Math.min(1, (t - 42.2) / 5.5);
      this.lightingState.neon = lerp(0.8, 0.0, ep);
      this.lightingState.key = lerp(7.0, 2.5, ep);
      this.applyLightingState();
    }

    // Update camera smoothly unless locked on split-wipe comparison
    const seg = this._getCameraForTime(t);
    this.camera.position.copy(seg.pos);
    this.controls.target.copy(seg.target);
    this.controls.update();

    this.onStatus?.(`导演剪辑版录制中: ${Math.min(this.totalDuration, t).toFixed(1)} / ${this.totalDuration.toFixed(0)}s`);

    if (t >= this.totalDuration) {
      this.stop();
    }
  }

  _drawAct3ControlStrip(ctx, t) {
    const px = this.width - 294;
    const py = 24;
    const pw = 270;
    const ph = 186;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 13, 20, 0.72)';
    ctx.strokeStyle = 'rgba(217, 177, 102, 0.40)';
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d9b166';
    ctx.font = '600 11px "PingFang SC", sans-serif';
    ctx.fillText('INTERACTIVE PRESETS & CONTROLS', px + 14, py + 22);

    // Speed bar
    const spd = this.motionCtrl.speedScale;
    ctx.fillStyle = '#e8e0cf';
    ctx.font = '500 12px "PingFang SC", sans-serif';
    ctx.fillText('摇摆节奏', px + 14, py + 48);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d9b166';
    ctx.fillText(`${spd.toFixed(2)}×`, px + pw - 14, py + 48);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    drawRoundedRect(ctx, px + 14, py + 56, pw - 28, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#d9b166';
    drawRoundedRect(ctx, px + 14, py + 56, Math.max(8, (pw - 28) * ((spd - 0.5) / 1.3)), 6, 3);
    ctx.fill();

    // 4 Lighting presets grid
    const presets = [
      ['dreamcore', '咸阳梦核'],
      ['moonlight', '幽蓝月夜'],
      ['candle', '金殿烛火'],
      ['disco', '迪厅霓虹'],
    ];
    presets.forEach(([id, label], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = px + 14 + col * 124;
      const by = py + 76 + row * 32;
      const active = this.activeLightPresetId === id;
      ctx.fillStyle = active ? 'rgba(168, 43, 36, 0.78)' : 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = active ? '#d9b166' : 'rgba(255,255,255,0.14)';
      drawRoundedRect(ctx, bx, by, 118, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#fff8ea' : '#b4bcc8';
      ctx.font = active ? '600 12px "PingFang SC", sans-serif' : '500 12px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + 59, by + 17);
      ctx.textAlign = 'left';
    });

    // Neon intensity bar
    const neon = this.lightingState.neon;
    ctx.fillStyle = '#e8e0cf';
    ctx.font = '500 12px "PingFang SC", sans-serif';
    ctx.fillText('摇车霓虹 / 氛围光', px + 14, py + 158);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff59b4';
    ctx.fillText(neon.toFixed(2), px + pw - 14, py + 158);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    drawRoundedRect(ctx, px + 14, py + 166, pw - 28, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ff59b4';
    drawRoundedRect(ctx, px + 14, py + 166, Math.max(8, (pw - 28) * Math.min(1, neon / 2.4)), 6, 3);
    ctx.fill();

    ctx.restore();
  }

  _drawSplitWipeComparison(ctx, t) {
    const w = this.width;
    const h = this.height;
    const p = Math.min(1, Math.max(0, (t - 35.0) / 7.0));
    // Smooth back-and-forth wipe revealing 45-SPP Path Tracing over Real-Time PBR+GTAO
    let splitRatio;
    if (p < 0.45) {
      splitRatio = lerp(0.06, 0.90, easeInOutCubic(p / 0.45));
    } else if (p < 0.80) {
      splitRatio = lerp(0.90, 0.14, easeInOutCubic((p - 0.45) / 0.35));
    } else {
      splitRatio = lerp(0.14, 0.48, easeInOutCubic((p - 0.80) / 0.20));
    }
    const splitX = Math.round(w * splitRatio);

    // Left: Real-Time PBR + GTAO; Right: GPU Path Tracing 45 SPP
    ctx.drawImage(this.rtSnapCanvas, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, w - splitX, h);
    ctx.clip();
    ctx.drawImage(this.ptSnapCanvas, 0, 0);
    ctx.restore();

    // Glowing vertical split divider
    ctx.save();
    const grad = ctx.createLinearGradient(splitX - 18, 0, splitX + 18, 0);
    grad.addColorStop(0, 'rgba(217, 177, 102, 0)');
    grad.addColorStop(0.5, 'rgba(217, 177, 102, 0.55)');
    grad.addColorStop(1, 'rgba(217, 177, 102, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(splitX - 18, 0, 36, h);

    ctx.strokeStyle = '#ffe5a3';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, h);
    ctx.stroke();

    // Handle pill on divider
    ctx.fillStyle = 'rgba(12, 16, 24, 0.86)';
    ctx.strokeStyle = '#ffe5a3';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, splitX - 18, h * 0.5 - 18, 36, 36, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe5a3';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄', splitX, h * 0.5);

    // Crisp side badges
    ctx.textBaseline = 'alphabetic';
    const drawBadge = (bx, text, accent) => {
      ctx.fillStyle = 'rgba(10, 13, 20, 0.74)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, bx, 26, 224, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8ea';
      ctx.font = '600 14px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(text, bx + 112, 48);
    };
    if (splitX > 250) drawBadge(26, '实时 PBR + GTAO 环境闭塞', 'rgba(255, 255, 255, 0.25)');
    if (w - splitX > 250) drawBadge(w - 250, 'GPU 路径追踪 · 45 SPP', '#48d6eb');
    ctx.restore();
  }

  _drawDreamcoreVignetteAndFade(ctx, t) {
    const w = this.width;
    const h = this.height;
    if (this.isDreamcoreFilterOn ? this.isDreamcoreFilterOn() : true) {
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.30, w * 0.5, h * 0.5, w * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.7, 'rgba(6,12,22,0.28)');
      vg.addColorStop(1, 'rgba(2,4,8,0.68)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }

    // Fade to black at 47.6 - 49.0s
    if (t >= 47.6) {
      const alpha = Math.min(1, (t - 47.6) / 1.3);
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  _drawRetroSubtitles(ctx, t) {
    // Only show subtitles between coin drop (3.8s) and music stop + reverb tail (44.0s)
    if (t < 3.8 || t > 44.0) return;

    let text = '';
    if (t < 4.8) {
      text = '“小朋友，请坐稳扶好，喜羊羊出发啦！”';
    } else {
      const ly = this.musicSynth.getCurrentLyric();
      if (ly && ly.line) {
        text = `♪ ${ly.line} ♪`;
      }
    }
    if (!text) return;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '600 22px "PingFang SC", "Noto Serif SC", sans-serif';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8, 10, 14, 0.85)';
    ctx.strokeText(text, this.width * 0.5, this.height - 34);
    ctx.fillStyle = '#f8f0dc';
    ctx.fillText(text, this.width * 0.5, this.height - 34);
    ctx.restore();
  }

  compositeFrame() {
    if (!this.active || this.isBakingPT) return;
    const ctx = this.compCtx;
    const t = this.elapsed;

    if (t >= 35.0 && t < 42.0 && this.splitBaked) {
      this._drawSplitWipeComparison(ctx, t);
    } else {
      this._drawWebGLCover(ctx);
      if (t >= 22.5 && t < 35.0) {
        this._drawAct3ControlStrip(ctx, t);
      }
    }

    this._drawDreamcoreVignetteAndFade(ctx, t);
    this._drawRetroSubtitles(ctx, t);
  }

  stop() {
    if (!this.active) return;
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    } else {
      this.active = false;
    }
  }
}
