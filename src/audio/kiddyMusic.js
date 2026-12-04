// Web Audio API retro Chinese street kiddy-ride synthesizer + optional pitched toy vocals
// Supports Pure Instrumental ("纯儿歌") and Vocal ("带童声") modes.
// Signal chain: dual-osc toy lead + chord stabs + glockenspiel + bass + drums (+ optional vocals)
//   -> cheap plastic speaker EQ + soft clip
//   -> dry + procedural 3.1s cavernous Qin palace convolution reverb
//   -> masterGain -> (ctx.destination + MediaStreamAudioDestinationNode)

const NOTE_FREQ = {
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
};

const CHORD_MAP = {
  C: ['C4', 'E4', 'G4'],
  F: ['F4', 'A4', 'C5'],
  G: ['G3', 'B3', 'D4'],
};

const SONGS = {
  jiazu: {
    id: 'jiazu',
    title: '《家族歌 · 爸爸的爸爸叫什么》',
    bpm: 126,
    melody: [
      'G4', 'G4', 'E4', 'G4', 'A4', 'G4', 'E4', null,
      'G4', 'G4', 'E4', 'G4', 'E4', 'D4', 'C4', null,
      'A4', 'A4', 'G4', 'A4', 'C5', 'A4', 'G4', null,
      'A4', 'A4', 'G4', 'E4', 'D4', 'C4', 'D4', null,
      'G4', 'G4', 'E4', 'G4', 'A4', 'G4', 'E4', null,
      'G4', 'G4', 'E4', 'G4', 'E4', 'D4', 'C4', null,
      'C5', 'C5', 'A4', 'G4', 'E4', 'G4', 'A4', null,
      'G4', 'E4', 'D4', 'E4', 'C4', 'C4', null, null,
    ],
    bass: [
      'C4', null, 'G3', null, 'C4', null, 'G3', null,
      'C4', null, 'G3', null, 'G3', null, 'C4', null,
      'F4', null, 'C4', null, 'F4', null, 'C4', null,
      'F4', null, 'C4', null, 'G3', null, 'G3', null,
      'C4', null, 'G3', null, 'C4', null, 'G3', null,
      'C4', null, 'G3', null, 'G3', null, 'C4', null,
      'F4', null, 'C4', null, 'G3', null, 'C4', null,
      'G3', null, 'G3', null, 'C4', null, null, null,
    ],
    chords: [
      'C', 'C', 'C', 'C',
      'F', 'F', 'F', 'G',
      'C', 'C', 'C', 'C',
      'F', 'C', 'G', 'C',
    ],
    vocals: {
      0: 'jiazu_1',
      16: 'jiazu_2',
      32: 'jiazu_3',
      48: 'jiazu_4',
    },
    lyrics: [
      { step: 0, line: '爸爸的爸爸叫什么？爸爸的爸爸叫爷爷！' },
      { step: 16, line: '爸爸的妈妈叫什么？爸爸的妈妈叫奶奶！' },
      { step: 32, line: '爸爸的哥哥叫什么？爸爸的哥哥叫伯伯！' },
      { step: 48, line: '爸爸的弟弟叫什么？爸爸的弟弟叫叔叔！' },
    ],
  },
  youeryuan: {
    id: 'youeryuan',
    title: '《我上幼儿园 · 爸爸妈妈去上班》',
    bpm: 122,
    melody: [
      'G4', 'E4', 'G4', 'E4', 'G4', 'A4', 'G4', null,
      'G4', 'A4', 'G4', 'E4', 'C4', null, null, null,
      'D4', 'D4', 'E4', 'F4', 'E4', 'D4', 'C4', null,
      'D4', 'E4', 'D4', 'G4', 'C4', null, null, null,
      'G4', 'E4', 'G4', 'E4', 'G4', 'A4', 'G4', null,
      'E4', 'D4', 'C4', 'D4', 'E4', null, null, null,
      'A4', 'A4', 'G4', 'E4', 'G4', 'E4', 'D4', null,
      'E4', 'G4', 'D4', 'E4', 'C4', null, null, null,
    ],
    bass: [
      'C4', null, 'G3', null, 'C4', null, 'G3', null,
      'C4', null, 'G3', null, 'C4', null, 'G3', null,
      'G3', null, 'D4', null, 'G3', null, 'C4', null,
      'G3', null, 'D4', null, 'C4', null, 'G3', null,
      'C4', null, 'G3', null, 'C4', null, 'G3', null,
      'C4', null, 'G3', null, 'C4', null, 'G3', null,
      'F4', null, 'C4', null, 'G3', null, 'D4', null,
      'G3', null, 'G3', null, 'C4', null, null, null,
    ],
    chords: [
      'C', 'C', 'C', 'C',
      'G', 'C', 'G', 'C',
      'C', 'C', 'C', 'C',
      'F', 'C', 'G', 'C',
    ],
    vocals: {
      0: 'youeryuan_1',
      16: 'youeryuan_2',
      32: 'youeryuan_3',
      48: 'youeryuan_4',
    },
    lyrics: [
      { step: 0, line: '爸爸妈妈去上班，我上幼儿园！' },
      { step: 16, line: '我不哭，也不闹，叫声老师早！' },
      { step: 32, line: '爸爸妈妈去上班，我上幼儿园！' },
      { step: 48, line: '不打架，不骂人，我是好宝宝！' },
    ],
  },
};

const VOCAL_KEYS = [
  'welcome_coin',
  'jiazu_1',
  'jiazu_2',
  'jiazu_3',
  'jiazu_4',
  'youeryuan_1',
  'youeryuan_2',
  'youeryuan_3',
  'youeryuan_4',
];

export class KiddyMusicSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.speakerInput = null;
    this.recordDest = null;
    this.noiseBuffer = null;

    this.mode = 'medley'; // 'medley' | 'jiazu' | 'youeryuan'
    this.vocalsEnabled = false; // Pure instrumental by default!
    this.activeSongId = 'jiazu';
    this.isPlaying = false;
    this.currentStep = 0;
    this.nextNoteTime = 0;
    this.schedulerId = null;
    this.startTime = 0;
    this.lastBeatEnergy = 0;

    this.vocalBuffers = {};
    this.vocalsLoadPromise = null;
    this.activeLyric = {
      songTitle: SONGS.jiazu.title,
      line: '',
    };
    this._welcomeTimer = null;
    this._ambienceNodes = null;
    this.convolver = null;
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.50;
    this.masterGain.connect(this.ctx.destination);

    if (typeof this.ctx.createMediaStreamDestination === 'function') {
      this.recordDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);
    }

    // Short noise buffer for crisp toy hi-hat / snare
    const nLen = Math.floor(this.ctx.sampleRate * 0.08);
    this.noiseBuffer = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const nData = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }

    // Cheap plastic street kiddy-ride speaker EQ + mild saturation
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 240;

    const nasal = this.ctx.createBiquadFilter();
    nasal.type = 'peaking';
    nasal.frequency.value = 1700;
    nasal.Q.value = 1.2;
    nasal.gain.value = 4.6;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;

    const shaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 128 - 1;
      curve[i] = Math.tanh(x * 1.3);
    }
    shaper.curve = curve;

    // Cavernous Qin Palace Convolution Reverb (dreamcore echo)
    const convolver = this.ctx.createConvolver();
    convolver.buffer = this._buildPalaceImpulse(3.1, 2.8);
    this.convolver = convolver;

    const dryGain = this.ctx.createGain();
    dryGain.gain.value = 0.68;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.40;

    this.speakerInput = hp;
    hp.connect(nasal);
    nasal.connect(lp);
    lp.connect(shaper);

    shaper.connect(dryGain);
    shaper.connect(convolver);
    convolver.connect(wetGain);

    dryGain.connect(this.masterGain);
    wetGain.connect(this.masterGain);
  }

  _buildPalaceImpulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.44;
      }
    }
    return impulse;
  }

  async loadVocals() {
    this._ensureContext();
    if (!this.ctx) return;
    if (this.vocalsLoadPromise) return this.vocalsLoadPromise;

    this.vocalsLoadPromise = Promise.all(
      VOCAL_KEYS.map(async (key) => {
        try {
          const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
          const res = await fetch(`${base}audio/${key}.mp3`);
          if (!res.ok) return;
          const buf = await res.arrayBuffer();
          this.vocalBuffers[key] = await this.ctx.decodeAudioData(buf);
        } catch (err) {
          console.warn(`Vocal stem ${key} failed to load:`, err);
        }
      })
    );
    return this.vocalsLoadPromise;
  }

  async suspendContext() {
    if (this.ctx && this.ctx.state === 'running') {
      await this.ctx.suspend();
    }
  }

  async resumeContext() {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  getAudioStream() {
    this._ensureContext();
    return this.recordDest ? this.recordDest.stream : null;
  }

  setVocalsEnabled(enabled) {
    this.vocalsEnabled = Boolean(enabled);
    if (this.vocalsEnabled) {
      this.loadVocals();
    }
    return this.vocalsEnabled;
  }

  toggleVocals() {
    return this.setVocalsEnabled(!this.vocalsEnabled);
  }

  setMode(mode) {
    if (mode !== 'medley' && !SONGS[mode]) return;
    this.mode = mode;
    if (mode === 'jiazu' || mode === 'youeryuan') {
      this.switchTrackImmediate(mode);
    }
  }

  switchTrackImmediate(songId) {
    if (!SONGS[songId]) return;
    this.activeSongId = songId;
    this.currentStep = 0;
    if (this.ctx) {
      this.startTime = this.ctx.currentTime;
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }
    const song = SONGS[songId];
    this.activeLyric = {
      songTitle: song.title,
      line: song.lyrics[0].line,
    };
  }

  _playVocalClip(key, when, gainVal = 1.05, forcePlay = false) {
    if (!this.ctx || !this.speakerInput) return;
    if (!forcePlay && !this.vocalsEnabled) return;
    const buffer = this.vocalBuffers[key];
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    src.connect(g);
    g.connect(this.speakerInput);
    src.start(Math.max(this.ctx.currentTime, when));
  }

  playOneShotVocal(key, gainVal = 1.12) {
    this._ensureContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._playVocalClip(key, this.ctx.currentTime + 0.02, gainVal, true);
  }

  startPalaceAmbience(gainLevel = 0.22) {
    this._ensureContext();
    if (!this.ctx || this._ambienceNodes) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const now = this.ctx.currentTime;
    const ambGain = this.ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, now);
    ambGain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.6);

    // Low eerie hall wind loop
    const wLen = this.ctx.sampleRate * 4;
    const wBuf = this.ctx.createBuffer(1, wLen, this.ctx.sampleRate);
    const wData = wBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < wLen; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.08;
      wData[i] = last;
    }
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = wBuf;
    windSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;

    // Subtle cavernous bronze-bell fifth drone (55Hz + 82.4Hz)
    const drone1 = this.ctx.createOscillator();
    drone1.type = 'sine';
    drone1.frequency.value = 55;
    const drone2 = this.ctx.createOscillator();
    drone2.type = 'sine';
    drone2.frequency.value = 82.41;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.065;

    windSrc.connect(windFilter);
    windFilter.connect(ambGain);
    drone1.connect(droneGain);
    drone2.connect(droneGain);
    droneGain.connect(ambGain);

    ambGain.connect(this.masterGain);
    if (this.convolver) ambGain.connect(this.convolver);

    windSrc.start(now);
    drone1.start(now);
    drone2.start(now);

    this._ambienceNodes = { ambGain, windSrc, drone1, drone2 };
  }

  stopPalaceAmbience() {
    if (!this._ambienceNodes || !this.ctx) return;
    const { ambGain, windSrc, drone1, drone2 } = this._ambienceNodes;
    const now = this.ctx.currentTime;
    try {
      ambGain.gain.setValueAtTime(Math.max(0.0001, ambGain.gain.value), now);
      ambGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      windSrc.stop(now + 0.55);
      drone1.stop(now + 0.55);
      drone2.stop(now + 0.55);
    } catch {
      // ignore already stopped
    }
    this._ambienceNodes = null;
  }

  playPowerDownClunk() {
    this._ensureContext();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Mechanical relay snap
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      nSrc.connect(ng);
      ng.connect(this.speakerInput);
      nSrc.start(now);
      nSrc.stop(now + 0.07);
    }

    // Descending motor spin-down hum
    const motor = this.ctx.createOscillator();
    const mg = this.ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(220, now);
    motor.frequency.exponentialRampToValueAtTime(42, now + 0.52);
    mg.gain.setValueAtTime(0.14, now);
    mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    motor.connect(mg);
    mg.connect(this.speakerInput);
    motor.start(now);
    motor.stop(now + 0.58);
  }

  playCoinClink(withWelcome = false) {
    this._ensureContext();
    if (this.vocalsEnabled) this.loadVocals();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const pings = [
      { t: 0.0, f1: 2480, f2: 3890, dur: 0.22, gain: 0.28 },
      { t: 0.085, f1: 2620, f2: 4120, dur: 0.18, gain: 0.18 },
    ];
    for (const p of pings) {
      for (const freq of [p.f1, p.f2]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + p.t);
        g.gain.setValueAtTime(0.0001, now + p.t);
        g.gain.exponentialRampToValueAtTime(p.gain, now + p.t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.t + p.dur);
        osc.connect(g);
        g.connect(this.speakerInput);
        osc.start(now + p.t);
        osc.stop(now + p.t + p.dur + 0.02);
      }
    }

    if (withWelcome && this.vocalsEnabled) {
      if (this._welcomeTimer) clearTimeout(this._welcomeTimer);
      this.activeLyric = {
        songTitle: SONGS[this.activeSongId].title,
        line: '小朋友，请坐稳扶好，喜羊羊出发啦！',
      };
      this._welcomeTimer = setTimeout(() => {
        if (this.vocalBuffers.welcome_coin) {
          this._playVocalClip('welcome_coin', this.ctx.currentTime + 0.02, 1.05);
        }
      }, 180);
    }
  }

  _scheduleStep(song, stepIdx, time) {
    const stepDur = 60 / song.bpm / 2;
    const note = song.melody[stepIdx];
    const bass = song.bass[stepIdx];
    const chordName = song.chords[Math.floor(stepIdx / 4)];

    // Update synced lyric phrase (and trigger optional vocal stem)
    const vocalKey = song.vocals[stepIdx];
    if (vocalKey) {
      if (this.vocalsEnabled) {
        this._playVocalClip(vocalKey, time, 1.02);
      }
      const ly = song.lyrics.find((item) => item.step === stepIdx);
      if (ly) {
        const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
        setTimeout(() => {
          if (this.isPlaying) {
            this.activeLyric = {
              songTitle: song.title,
              line: ly.line,
            };
          }
        }, delayMs);
      }
    }

    // Lead melody: louder and richer when pure instrumental
    const leadBoost = this.vocalsEnabled ? 0.85 : 1.25;
    if (note && NOTE_FREQ[note]) {
      const freq = NOTE_FREQ[note];

      // Primary toy square organ
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(0.115 * leadBoost, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.88);
      osc.connect(g);
      g.connect(this.speakerInput);
      osc.start(time);
      osc.stop(time + stepDur);

      // Warm detuned triangle body (+5 cents) for pure toy-keyboard chorus sheen
      const body = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(freq * 1.003, time);
      bg.gain.setValueAtTime(0.0001, time);
      bg.gain.exponentialRampToValueAtTime(0.10 * leadBoost, time + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.92);
      body.connect(bg);
      bg.connect(this.speakerInput);
      body.start(time);
      body.stop(time + stepDur);

      // Toy glockenspiel octave chime
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(freq * 2, time);
      cg.gain.setValueAtTime(0.0001, time);
      cg.gain.exponentialRampToValueAtTime(0.075 * leadBoost, time + 0.005);
      cg.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.55);
      chime.connect(cg);
      cg.connect(this.speakerInput);
      chime.start(time);
      chime.stop(time + stepDur);

      this.lastBeatEnergy = 0.95;
    }

    // Off-beat major triad chord stabs (classic Chinese toy keyboard "oom-pah" bounce!)
    if (stepIdx % 2 === 1 && chordName && CHORD_MAP[chordName]) {
      for (const n of CHORD_MAP[chordName]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(NOTE_FREQ[n], time);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(0.042, time + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.55);
        osc.connect(g);
        g.connect(this.speakerInput);
        osc.start(time);
        osc.stop(time + stepDur * 0.6);
      }
    }

    // Bouncy bass
    if (bass && NOTE_FREQ[bass]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(NOTE_FREQ[bass] * 0.5, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(0.18, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.35);
      osc.connect(g);
      g.connect(this.speakerInput);
      osc.start(time);
      osc.stop(time + stepDur * 1.4);
    }

    // Toy percussion: kick on beats 1 & 3, crisp noise snare/hat on beats 2 & 4
    if (stepIdx % 2 === 0) {
      if (stepIdx % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(140, time);
        kick.frequency.exponentialRampToValueAtTime(48, time + 0.085);
        kg.gain.setValueAtTime(0.16, time);
        kg.gain.exponentialRampToValueAtTime(0.0001, time + 0.10);
        kick.connect(kg);
        kg.connect(this.speakerInput);
        kick.start(time);
        kick.stop(time + 0.11);
      } else if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2600;
        bp.Q.value = 1.1;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.085, time);
        ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.speakerInput);
        src.start(time);
        src.stop(time + 0.075);
      }
    }
  }

  async start(initialSongId = null) {
    this._ensureContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (this.vocalsEnabled) {
      await this.loadVocals();
    }

    if (initialSongId && SONGS[initialSongId]) {
      this.activeSongId = initialSongId;
    } else if (this.mode === 'jiazu' || this.mode === 'youeryuan') {
      this.activeSongId = this.mode;
    }

    if (this.isPlaying) return;

    this.isPlaying = true;
    this.currentStep = 0;
    this.startTime = this.ctx.currentTime;
    this.nextNoteTime = this.ctx.currentTime + 0.05;

    const firstSong = SONGS[this.activeSongId];
    this.activeLyric = {
      songTitle: firstSong.title,
      line: firstSong.lyrics[0].line,
    };

    const tick = () => {
      if (!this.isPlaying) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.15) {
        const song = SONGS[this.activeSongId];
        const stepDur = 60 / song.bpm / 2;
        this._scheduleStep(song, this.currentStep, this.nextNoteTime);
        this.nextNoteTime += stepDur;
        this.currentStep += 1;
        if (this.currentStep >= song.melody.length) {
          this.currentStep = 0;
          if (this.mode === 'medley') {
            this.activeSongId = this.activeSongId === 'jiazu' ? 'youeryuan' : 'jiazu';
          }
        }
      }
    };

    this.schedulerId = window.setInterval(tick, 35);
    tick();
  }

  stop() {
    this.isPlaying = false;
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.activeLyric = {
      songTitle: SONGS[this.activeSongId].title,
      line: '',
    };
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  getCurrentLyric() {
    return this.activeLyric;
  }

  getSync(fallbackTime = 0) {
    const song = SONGS[this.activeSongId] || SONGS.jiazu;
    if (!this.isPlaying || !this.ctx) {
      const beat = (fallbackTime * (song.bpm / 60)) % 1;
      return {
        beatPhase: beat,
        energy: 0.55 + 0.25 * Math.sin(beat * Math.PI * 2),
        isPlaying: false,
      };
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.startTime);
    const beat = (elapsed * (song.bpm / 60)) % 1;
    this.lastBeatEnergy *= 0.94;
    return {
      beatPhase: beat,
      energy: Math.max(0.4, this.lastBeatEnergy),
      isPlaying: true,
    };
  }
}
