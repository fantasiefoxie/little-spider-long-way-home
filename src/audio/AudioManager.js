/**
 * Fully synthesized audio: no external files needed.
 *
 * Music: a gentle pentatonic pluck pattern (different base note & mood per
 * region) over soft pads, scheduled with lookahead. Ambience: filtered
 * noise wind + occasional bird chirps. SFX cover jumps, landings, web
 * shooting/attaching/releasing, swinging tension (looping band-passed
 * noise whose gain follows rope tension), collectibles, checkpoints,
 * mushroom bounces, splashes and the victory chime.
 */

const REGION_ROOTS = [261.6, 293.7, 196.0, 220.0, 246.9, 174.6, 164.8, 349.2, 294.0, 261.6]; // C4 D4 G3 A3 B3 F3 E3 F4 D4 C4
const SCALES = [
  [0, 2, 4, 7, 9, 12, 14, 16],        // major pentatonic — garden morning
  [0, 2, 4, 7, 9, 12, 9, 7],          // playful — mushroom grove
  [0, 3, 5, 7, 10, 12, 10, 7],        // minor pentatonic deep forest
  [0, 2, 4, 7, 11, 12, 11, 7],        // warm amber
  [0, 2, 4, 9, 12, 14, 12, 9],        // bright stream
  [0, 3, 5, 8, 12, 15, 12, 8],        // twilight, slightly eerie
  [0, 2, 5, 7, 9, 12, 14, 12],        // ancient, stately
  [0, 4, 7, 12, 16, 12, 7, 4],        // open canopy
  [0, 2, 4, 7, 9, 12, 16, 12],        // boundary, nostalgic
  [0, 2, 4, 7, 9, 12, 14, 16],        // home — fullest scale
];

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.region = 0;
    this.musicTimer = null;
    this.nextNoteTime = 0;
    this.step = 0;
    this.swingGain = null;
    this.started = false;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.75;
    this.master.connect(this.ctx.destination);
    // Music bus for region crossfades (notes/pads route here, not master).
    this._musicGain = this.ctx.createGain();
    this._musicGain.gain.value = 1;
    this._musicGain.connect(this.master);

    // Shared noise buffer.
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._startWind();
    this._startWater();
    this._startSwingLoop();
    this.started = true;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this._schedule(), 240);
    this._scheduleBirds();
    this._applyAmbience();
    // Porch clock tick in The Way Home (region 9).
    this._tickAlt = false;
    this._tickTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.region !== 9) return;
      this._tickAlt = !this._tickAlt;
      this._noiseBurst(0.03, 0.02, this._tickAlt ? 2600 : 2000, 'highpass');
    }, 1000);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.75, this.ctx.currentTime, 0.05);
  }

  setRegion(i) {
    const next = Math.max(0, Math.min(9, i));
    if (next === this.region) return;
    this.region = next;
    this._applyAmbience();
    // Crossfade the music bus so region changes breathe instead of snapping.
    if (this.ctx && this._musicGain) {
      const t = this.ctx.currentTime;
      const g = this._musicGain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(g.value, 0.001), t);
      g.linearRampToValueAtTime(0, t + 0.35);
      g.linearRampToValueAtTime(1, t + 1.5);
    }
  }

  /** Finale mode: quieter, slower, sparser music for the homecoming. */
  setFinale(on) {
    this._finale = !!on;
    if (this.ctx) this.nextNoteTime = Math.min(this.nextNoteTime, this.ctx.currentTime + 0.1);
    this._applyAmbience();
  }

  /** Regional soundscape levels: wind strength, stream water, quiet finale. */
  _applyAmbience() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const windBase = [0.035, 0.035, 0.03, 0.035, 0.04, 0.02, 0.03, 0.075, 0.035, 0.025][this.region] ?? 0.035;
    const finaleMul = this._finale ? 0.35 : 1;
    if (this._windGain) this._windGain.gain.setTargetAtTime(windBase * finaleMul, t, 0.8);
    if (this._waterGain) this._waterGain.gain.setTargetAtTime(this.region === 4 && !this._finale ? 0.055 : 0, t, 0.8);
  }

  _noiseSource(loop = true) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = loop;
    src.playbackRate.value = 0.7 + Math.random() * 0.5;
    return src;
  }

  _startWind() {
    const src = this._noiseSource();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    const g = this.ctx.createGain(); g.gain.value = 0.035;
    this._windGain = g;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    // Slow breathing of the wind.
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start();
  }

  _startWater() {
    const src = this._noiseSource();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 480; filter.Q.value = 0.7;
    const g = this.ctx.createGain(); g.gain.value = 0;
    this._waterGain = g;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
  }

  _startSwingLoop() {
    const src = this._noiseSource();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 1.2;
    this.swingGain = this.ctx.createGain(); this.swingGain.gain.value = 0;
    src.connect(filter).connect(this.swingGain).connect(this.master);
    src.start();
    this._swingFilter = filter;
  }

  /** Called every frame while playing: 0 = silent/relaxed, 1 = full tension. */
  setSwing(amount) {
    if (!this.ctx || !this.swingGain) return;
    const v = Math.max(0, Math.min(1, amount)) * 0.16;
    this.swingGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
    this._swingFilter.frequency.setTargetAtTime(600 + amount * 1400, this.ctx.currentTime, 0.1);
  }

  _scheduleBirds() {
    const chirp = () => {
      if (this.ctx && !this.muted && !this._finale) {
        if (this.region === 5) this._cricket(); // twilight: crickets instead of birdsong
        else this._birdChirp();
      }
      this._birdTimer = setTimeout(chirp, 4000 + Math.random() * 9000);
    };
    this._birdTimer = setTimeout(chirp, 3000);
  }

  _cricket() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = 4300 + Math.random() * 300;
    g.gain.value = 0;
    o.connect(g).connect(this.master);
    const pulses = 6 + (Math.random() * 4 | 0);
    for (let i = 0; i < pulses; i++) {
      const tt = t + i * 0.075;
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(0.011, tt + 0.012);
      g.gain.linearRampToValueAtTime(0, tt + 0.05);
    }
    o.start(t); o.stop(t + pulses * 0.075 + 0.05);
  }

  _birdChirp() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const base = 2200 + Math.random() * 1400;
    const n = 2 + (Math.random() * 3 | 0);
    o.type = 'sine';
    g.gain.value = 0;
    o.connect(g).connect(this.master);
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.16;
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.2), tt);
      o.frequency.exponentialRampToValueAtTime(base * 1.3, tt + 0.07);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(0.03, tt + 0.03);
      g.gain.linearRampToValueAtTime(0, tt + 0.12);
    }
    o.start(t); o.stop(t + n * 0.16 + 0.05);
  }

  _schedule() {
    if (!this.ctx) return;
    const tempo = this._finale ? 0.72 : 0.42; // seconds per step (finale breathes slower)
    while (this.nextNoteTime < this.ctx.currentTime + 0.6) {
      this._playStep(this.step, this.nextNoteTime);
      this.step++;
      this.nextNoteTime += tempo;
    }
  }

  _playStep(step, t) {
    if (this.muted) return;
    const root = REGION_ROOTS[this.region];
    const scale = SCALES[this.region];
    const bar = step % 16;
    // Pad chord at bar starts.
    if (bar === 0) this._pad(root * 0.5, t);
    if (bar === 8) this._pad(root * (this.region === 5 ? 0.594 : 0.75), t); // iv vs V flavour
    // Pluck melody: random walk, rests often — leaves room to breathe.
    if (Math.random() < (this._finale ? 0.3 : 0.62)) {
      const idx = scale[Math.floor(Math.random() * scale.length)];
      const oct = Math.random() < 0.25 ? 2 : 1;
      this._pluck(root * oct * Math.pow(2, idx / 12), t, 0.05 + Math.random() * 0.03);
    }
    // Occasional low root pulse.
    if (bar % 8 === 4 && Math.random() < 0.7) this._pluck(root * 0.5, t, 0.045);
  }

  _pad(freq, t) {
    for (const mult of [1, 1.5]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = freq * mult;
      f.type = 'lowpass'; f.frequency.value = 900;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.028, t + 1.2);
      g.gain.linearRampToValueAtTime(0, t + 6.4);
      o.connect(f).connect(g).connect(this._musicGain || this.master);
      o.start(t); o.stop(t + 6.6);
    }
  }

  _pluck(freq, t, vol) {
    const o = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2;
    f.type = 'lowpass'; f.frequency.value = 2600;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    const g2 = this.ctx.createGain(); g2.gain.value = 0.25;
    o.connect(f).connect(g); o2.connect(g2).connect(f);
    f.connect(this._musicGain || this.master);
    o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1);
  }

  _tone(freqA, freqB, dur, vol, type = 'sine', when = 0) {
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freqA, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this._sfxOut || this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, vol, filterFreq, type = 'lowpass', sweepTo = null) {
    const t = this.ctx.currentTime;
    const src = this._noiseSource(false);
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this._sfxOut || this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  /**
   * One-shot sfx, optionally stereo-panned (-0.8..0.8) for world-positioned
   * sounds (collectibles, checkpoints, bounces) — positional audio via a
   * per-call StereoPannerNode routed through the master gain.
   */
  sfx(name, pan = 0) {
    if (!this.ctx || this.muted) return;
    let panner = null;
    if (pan && this.ctx.createStereoPanner) {
      panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      panner.connect(this.master);
      this._sfxOut = panner;
      setTimeout(() => { try { panner.disconnect(); } catch { /* already gone */ } }, 2500);
    }
    try { this._sfxSwitch(name); } finally { this._sfxOut = this.master; }
  }

  _sfxSwitch(name) {
    switch (name) {
      case 'jump': this._tone(280, 560, 0.16, 0.06, 'sine'); break;
      case 'land': this._noiseBurst(0.13, 0.12, 500); this._tone(140, 70, 0.12, 0.08, 'sine'); break;
      case 'webShoot': this._noiseBurst(0.18, 0.10, 1200, 'bandpass', 3400); this._tone(900, 1800, 0.1, 0.035, 'sine'); break;
      case 'webAttach': this._tone(200, 120, 0.09, 0.12, 'triangle'); this._noiseBurst(0.06, 0.08, 2000, 'highpass'); break;
      case 'webRelease': this._tone(1400, 700, 0.09, 0.04, 'sine'); break;
      case 'perfect': this._tone(1046, 1568, 0.16, 0.05, 'sine'); this._tone(1568, 2093, 0.22, 0.045, 'triangle', 0.08); break;
      case 'collect': this._tone(1318, 1318, 0.18, 0.08, 'sine'); this._tone(1760, 1760, 0.26, 0.07, 'sine', 0.07); break;
      case 'checkpoint':
        [523, 659, 784, 1046].forEach((f, i) => this._tone(f, f, 0.4, 0.06, 'triangle', i * 0.09));
        break;
      case 'bounce': {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(180, t);
        o.frequency.exponentialRampToValueAtTime(620, t + 0.16);
        o.frequency.exponentialRampToValueAtTime(300, t + 0.3);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        o.connect(g).connect(this._sfxOut || this.master); o.start(t); o.stop(t + 0.35);
        break;
      }
      case 'splash': this._noiseBurst(0.45, 0.16, 900, 'lowpass', 250); break;
      case 'victory':
        [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this._tone(f, f, 0.5, 0.07, 'triangle', i * 0.13));
        break;
      case 'storm': this._noiseBurst(2.4, 0.2, 420, 'lowpass', 160); this._tone(70, 45, 2.0, 0.1, 'sine'); break;
      case 'warning': this._tone(190, 95, 0.28, 0.11, 'sawtooth'); this._noiseBurst(0.2, 0.05, 2400, 'bandpass'); break;
      case 'hit': this._tone(170, 60, 0.18, 0.15, 'triangle'); this._noiseBurst(0.12, 0.1, 800); break;
      case 'click': this._tone(700, 500, 0.06, 0.05, 'triangle'); break;
      case 'step': this._noiseBurst(0.05, 0.03, 700); break;
      case 'respawn': this._tone(880, 440, 0.25, 0.06, 'sine'); break;
    }
  }
}
