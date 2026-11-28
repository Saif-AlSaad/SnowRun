/* ---------------------------------------------------------------------------
 * Fully synthesized alpine audio — speed-scaled wind, snow carving, avalanche
 * rumble, slow ambient pads with echoing bells, and physical SFX. No assets.
 * ------------------------------------------------------------------------- */

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private muted = false;

  // continuous loops
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private carveGain: GainNode | null = null;
  private carveFilter: BiquadFilterNode | null = null;
  private carveSrc: AudioBufferSourceNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleSrc: AudioBufferSourceNode | null = null;
  private loopsOn = false;

  // ambient pad sequencer
  private musicOn = false;
  private seqTimer: number | null = null;
  private nextT = 0;
  private chord = 0;
  private nBuf: AudioBuffer | null = null;
  private musicOscs = new Set<OscillatorNode>();

  ensure() {
    if (!this.ctx) {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ctx.destination);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 0.55;
        this.musicBus.connect(this.master);

        const delay = this.ctx.createDelay(1.2);
        delay.delayTime.value = 0.42;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.38;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.55;
        this.delaySend = this.ctx.createGain();
        this.delaySend.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(wet);
        wet.connect(this.musicBus);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03);
    }
  }

  suspend() {
    this.ctx?.suspend().catch(() => undefined);
  }

  resume() {
    this.ctx?.resume().catch(() => undefined);
  }

  /* --------------------------- continuous loops --------------------------- */

  startLoops() {
    this.ensure();
    const c = this.ctx;
    if (!c || !this.master || this.loopsOn) return;
    this.loopsOn = true;

    // wind
    const wSrc = c.createBufferSource();
    wSrc.buffer = this.noiseBuf();
    wSrc.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 650;
    wf.Q.value = 0.35;
    const wg = c.createGain();
    wg.gain.value = 0.0001;
    wSrc.connect(wf);
    wf.connect(wg);
    wg.connect(this.master);
    wSrc.start();

    // snow carving hiss
    const cSrc = c.createBufferSource();
    cSrc.buffer = this.noiseBuf();
    cSrc.loop = true;
    cSrc.playbackRate.value = 0.85;
    const cf = c.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.value = 1600;
    cf.Q.value = 0.5;
    const cg = c.createGain();
    cg.gain.value = 0.0001;
    cSrc.connect(cf);
    cf.connect(cg);
    cg.connect(this.master);
    cSrc.start();

    // avalanche rumble (low brown-ish noise)
    const rSrc = c.createBufferSource();
    rSrc.buffer = this.noiseBuf();
    rSrc.loop = true;
    rSrc.playbackRate.value = 0.4;
    const rf = c.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 110;
    rf.Q.value = 0.8;
    const rg = c.createGain();
    rg.gain.value = 0.0001;
    rSrc.connect(rf);
    rf.connect(rg);
    rg.connect(this.master);
    rSrc.start();

    this.windGain = wg;
    this.windFilter = wf;
    this.windSrc = wSrc;
    this.carveGain = cg;
    this.carveFilter = cf;
    this.carveSrc = cSrc;
    this.rumbleGain = rg;
    this.rumbleSrc = rSrc;
  }

  setWind(s01: number) {
    const c = this.ctx;
    if (!c || !this.loopsOn) return;
    const t = c.currentTime;
    const s = Math.min(Math.max(s01, 0), 1);
    const gust = 0.82 + Math.random() * 0.36;
    this.windGain?.gain.setTargetAtTime((0.012 + s * 0.11) * gust, t, 0.22);
    this.windFilter?.frequency.setTargetAtTime(420 + s * 1050, t, 0.25);
  }

  setCarve(amount: number, s01: number) {
    const c = this.ctx;
    if (!c || !this.loopsOn) return;
    const t = c.currentTime;
    this.carveGain?.gain.setTargetAtTime(Math.min(amount, 0.13), t, 0.09);
    this.carveFilter?.frequency.setTargetAtTime(1100 + s01 * 1300, t, 0.12);
  }

  setRumble(proximity: number) {
    const c = this.ctx;
    if (!c || !this.loopsOn) return;
    const t = c.currentTime;
    const p = Math.min(Math.max(proximity, 0), 1);
    this.rumbleGain?.gain.setTargetAtTime(0.02 + p * p * 0.3, t, 0.3);
  }

  stopLoops() {
    const c = this.ctx;
    if (!c || !this.loopsOn) return;
    this.loopsOn = false;
    const t = c.currentTime;
    this.windGain?.gain.setTargetAtTime(0.0001, t, 0.2);
    this.carveGain?.gain.setTargetAtTime(0.0001, t, 0.1);
    this.rumbleGain?.gain.setTargetAtTime(0.0001, t, 0.2);
    const w = this.windSrc;
    const cs = this.carveSrc;
    const r = this.rumbleSrc;
    window.setTimeout(() => {
      try {
        w?.stop();
        cs?.stop();
        r?.stop();
      } catch {
        /* already stopped */
      }
    }, 800);
    this.windSrc = null;
    this.carveSrc = null;
    this.rumbleSrc = null;
  }

  /* ------------------------------ ambient pad ----------------------------- */

  startMusic() {
    this.ensure();
    const c = this.ctx;
    if (!c || this.musicOn) return;
    this.musicOn = true;
    this.chord = 0;
    this.nextT = c.currentTime + 0.1;
    this.seqTimer = window.setInterval(() => this.tick(), 120);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    for (const osc of this.musicOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.musicOscs.clear();
  }

  private tick() {
    const c = this.ctx;
    if (!c || !this.musicOn) return;
    const chordDur = 4.6;
    let guard = 0;
    while (this.nextT < c.currentTime + 0.35 && guard++ < 3) {
      this.scheduleChord(this.chord, this.nextT, chordDur);
      this.nextT += chordDur;
      this.chord++;
    }
  }

  private scheduleChord(idx: number, t: number, dur: number) {
    // Cmaj7 — Am7 — Fmaj7 — G6 voicings, sparse mountain bells above
    const CH = [
      [48, 52, 55],
      [45, 48, 52],
      [41, 45, 48],
      [43, 47, 52],
    ];
    const chord = CH[idx % 4];
    for (const m of chord) {
      this.padVoice(m, t, dur, 'triangle', 0.028, 900);
      this.padVoice(m - 12, t, dur, 'sine', 0.03, 400);
    }
    if (Math.random() < 0.75) {
      const bells = [72, 74, 76, 79, 81, 84];
      const m = bells[Math.floor(Math.random() * bells.length)];
      this.bell(m, t + Math.random() * 2.4);
    }
  }

  private padVoice(m: number, t: number, dur: number, type: OscillatorType, g: number, cut: number) {
    const c = this.ctx;
    if (!c || !this.musicBus) return;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = mtof(m);
    o.detune.value = (Math.random() - 0.5) * 8;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cut;
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(g, t + 1.5);
    gn.gain.setValueAtTime(g, t + dur - 1.2);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    o.connect(f);
    f.connect(gn);
    gn.connect(this.musicBus);
    this.musicOscs.add(o);
    o.onended = () => this.musicOscs.delete(o);
    o.start(t);
    o.stop(t + dur + 0.6);
  }

  private bell(m: number, t: number) {
    const c = this.ctx;
    if (!c || !this.musicBus) return;
    const mk = (freq: number, g: number, d: number) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const gn = c.createGain();
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.linearRampToValueAtTime(g, t + 0.008);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(gn);
      gn.connect(this.musicBus!);
      if (this.delaySend) gn.connect(this.delaySend);
      this.musicOscs.add(o);
      o.onended = () => this.musicOscs.delete(o);
      o.start(t);
      o.stop(t + d + 0.05);
    };
    mk(mtof(m), 0.05, 2.2);
    mk(mtof(m) * 2.01, 0.016, 1.4);
  }

  /* ------------------------------ primitives ------------------------------ */

  private noiseBuf(): AudioBuffer {
    if (this.nBuf) return this.nBuf;
    const c = this.ctx!;
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nBuf = b;
    return b;
  }

  private noiseHit(t: number, d: number, g0: number, type: BiquadFilterType, freq: number, q = 1, sweepTo?: number) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf();
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(sweepTo, 20), t + d);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(g0, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + d + 0.05);
  }

  private thump(from: number, to: number, t: number, d: number, g0: number) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(to, 20), t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(g0, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + d + 0.05);
  }

  /* ---------------------------------- SFX --------------------------------- */

  click() {
    this.ensure();
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    this.thump(340, 190, t, 0.06, 0.09);
    this.thump(520, 320, t + 0.055, 0.07, 0.06);
  }

  gateChime() {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    this.bell(79, t);
    this.bell(84, t + 0.09);
  }

  nearTick() {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    this.noiseHit(t, 0.09, 0.05, 'highpass', 2600, 1, 5000);
  }

  jumpWhoosh() {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    this.noiseHit(t, 0.3, 0.09, 'highpass', 500, 1, 3600);
  }

  landPoof(hard: boolean) {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    const k = hard ? 1 : 0.55;
    this.noiseHit(t, 0.28 * k + 0.1, 0.16 * k, 'lowpass', 700, 0.8, 180);
    this.thump(120, 42, t, 0.16, 0.16 * k);
  }

  crashSnow() {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    this.noiseHit(t, 0.55, 0.4, 'lowpass', 900, 0.7, 120);
    this.noiseHit(t, 0.16, 0.22, 'bandpass', 380, 0.8);
    this.thump(100, 28, t, 0.4, 0.4);
  }

  buriedSwell() {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    this.noiseHit(t, 1.6, 0.5, 'lowpass', 500, 0.6, 60);
    this.thump(90, 24, t, 1.4, 0.45);
  }

  gameoverTone() {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    const notes = [64, 60, 55, 48];
    notes.forEach((m, i) => this.bell(m - 12, t + i * 0.3));
  }
}

export const audio = new AudioEngine();
