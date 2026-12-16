/**
 * Cinema-Grade Procedural Medieval War Audio Synthesizer
 * Generates layered brass war horns & kettle drums, realistic seismic explosions
 * with fire crackle & debris, iron armor clangs, anvil strikes, wooden bow/ballista snaps,
 * thunderclaps, cathedral smite bells, and guttural multi-layered dragon roars.
 */
export type SoundtrackMood = 'ambient' | 'battle' | 'boss';

export class BattleAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicMood: SoundtrackMood = 'ambient';
  private musicMasterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextNoteTime = 0;
  private lastPlayed: Record<string, number> = {};

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const len = this.ctx.sampleRate * 1.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx && !this.musicMasterGain) {
      this.musicMasterGain = this.ctx.createGain();
      this.musicMasterGain.gain.value = this.muted || !this.musicEnabled ? 0.0001 : 0.42;
      this.musicMasterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMusicGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startSoundtrack();
    }
    this.syncMusicGain();
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicMood(mood: SoundtrackMood): void {
    this.musicMood = mood;
  }

  private syncMusicGain(): void {
    if (!this.ctx || !this.musicMasterGain) return;
    const target = this.muted || !this.musicEnabled ? 0.0001 : 0.42;
    const now = this.ctx.currentTime;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setTargetAtTime(target, now, 0.14);
  }

  /**
   * Starts the procedural medieval orchestral soundtrack (call on first user gesture).
   * Seamlessly shifts between Dorian lute/flute/cello ambience, driving siege percussion/horns,
   * and dramatic boss brass tension.
   */
  public startSoundtrack(): void {
    if (!this.musicEnabled) return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.syncMusicGain();
    if (this.musicTimer !== null) return;

    this.nextNoteTime = ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusicSteps(), 110);
  }

  private scheduleMusicSteps(): void {
    if (!this.ctx || !this.musicMasterGain || this.ctx.state !== 'running') return;
    if (this.muted || !this.musicEnabled) {
      this.nextNoteTime = this.ctx.currentTime + 0.15;
      return;
    }

    const lookAhead = 0.28;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      const bpm =
        this.musicMood === 'boss' ? 116 : this.musicMood === 'battle' ? 102 : 76;
      const eighthDur = 60 / bpm / 2;
      this.playMusicBeat(this.ctx, this.musicMasterGain, this.musicStep, this.nextNoteTime, eighthDur);
      this.nextNoteTime += eighthDur;
      this.musicStep = (this.musicStep + 1) % 64;
    }
  }

  private playMusicLute(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    vol: number
  ): void {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, time);
    lp.frequency.exponentialRampToValueAtTime(520, time + 0.55);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.62);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.66);
  }

  private playMusicStrings(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    vol: number
  ): void {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + Math.min(0.45, dur * 0.3));
    g.gain.setValueAtTime(vol * 0.85, time + Math.max(0.1, dur - 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);
    lp.connect(g);
    g.connect(dest);

    for (const detune of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(detune, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.12);
    }
  }

  private playMusicFlute(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    dur: number,
    vol: number
  ): void {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.99, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.05);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.09);
    g.gain.setValueAtTime(vol * 0.82, time + Math.max(0.1, dur - 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.1);
  }

  private playMusicDrum(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    pitch: number,
    vol: number
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.38, time);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.56, time + 0.18);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  private playMusicBeat(
    ctx: AudioContext,
    dest: AudioNode,
    step: number,
    time: number,
    stepDur: number
  ): void {
    // 8-bar D Dorian medieval harmonic progression (Dm -> C -> Bb -> Am -> Dm -> F -> C -> A5)
    const bar = Math.floor(step / 8); // 0..7
    const sub = step % 8; // 0..7 eighth-notes per bar

    const bassRoots = [73.42, 65.41, 58.27, 55.0, 73.42, 87.31, 65.41, 55.0];
    const chords: number[][] = [
      [146.83, 174.61, 220.0, 293.66], // Dm
      [130.81, 164.81, 196.0, 261.63], // C
      [116.54, 146.83, 174.61, 233.08], // Bb
      [110.0, 130.81, 164.81, 220.0], // Am
      [146.83, 174.61, 220.0, 293.66], // Dm
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 164.81, 196.0, 261.63], // C
      [110.0, 164.81, 220.0, 261.63], // A5/Am
    ];

    const root = bassRoots[bar];
    const chord = chords[bar];

    // 1. Sustained Bowed Cello & Viola Bed on downbeat of each bar
    if (sub === 0) {
      const strVol = this.musicMood === 'ambient' ? 0.062 : 0.075;
      this.playMusicStrings(ctx, dest, root, time, stepDur * 7.8, strVol);
      this.playMusicStrings(ctx, dest, root * 1.5, time, stepDur * 7.8, strVol * 0.55);
    }

    // 2. Medieval Harp / Lute Arpeggio Pattern
    const arpPattern = [0, 2, 1, 3, 2, 1, 3, 2];
    const arpFreq = chord[arpPattern[sub]];
    if (this.musicMood === 'ambient') {
      if (sub % 2 === 0 || sub === 5) {
        this.playMusicLute(ctx, dest, arpFreq, time, sub === 0 ? 0.075 : 0.052);
      }
    } else {
      // Driving medieval battle ostinato
      this.playMusicLute(ctx, dest, arpFreq, time, sub === 0 ? 0.072 : 0.044);
    }

    // 3. Wooden Flute / Recorder Melody (Peaceful Dorian theme in ambient, heroic call in battle)
    const ambientFlute: Record<number, [number, number]> = {
      0: [587.33, 3.0],  // D5
      4: [659.25, 1.8],  // E5
      6: [523.25, 1.8],  // C5
      8: [587.33, 3.2],  // D5
      12: [440.0, 2.5],  // A4
      16: [466.16, 2.8], // Bb4
      20: [523.25, 2.0], // C5
      24: [440.0, 3.8],  // A4
      32: [587.33, 2.5], // D5
      36: [698.46, 2.2], // F5
      40: [659.25, 2.8], // E5
      44: [587.33, 2.0], // D5
      48: [523.25, 3.0], // C5
      52: [440.0, 2.2],  // A4
      56: [440.0, 3.5],  // A4
    };
    const fluteHit = ambientFlute[step];
    if (fluteHit && (this.musicMood === 'ambient' || step % 16 === 0 || step % 16 === 8)) {
      this.playMusicFlute(
        ctx,
        dest,
        fluteHit[0],
        time,
        fluteHit[1] * stepDur,
        this.musicMood === 'ambient' ? 0.048 : 0.036
      );
    }

    // 4. Medieval Frame Drum / War Timpani & Battle Horns during active siege waves
    if (this.musicMood === 'battle' || this.musicMood === 'boss') {
      if (sub === 0) {
        this.playMusicDrum(ctx, dest, time, root * 1.02, this.musicMood === 'boss' ? 0.2 : 0.15);
      } else if (sub === 3 || sub === 6) {
        this.playMusicDrum(ctx, dest, time, root * 1.45, this.musicMood === 'boss' ? 0.13 : 0.09);
      } else if (this.musicMood === 'boss' && (sub === 2 || sub === 4 || sub === 7)) {
        this.playMusicDrum(ctx, dest, time, root * 1.2, 0.085);
      }

      // Heroic Low Horn Call every 2 bars during battle / every bar during boss dragon waves
      if (sub === 0 && (this.musicMood === 'boss' || bar % 2 === 0)) {
        const hornFreq = this.musicMood === 'boss' ? root * 2.0 : root * 3.0;
        this.playMusicStrings(
          ctx,
          dest,
          hornFreq,
          time,
          stepDur * (this.musicMood === 'boss' ? 3.5 : 4.5),
          this.musicMood === 'boss' ? 0.075 : 0.048
        );
      }
    }
  }

  private throttle(key: string, minMs: number): boolean {
    const now = performance.now();
    if (now - (this.lastPlayed[key] || 0) < minMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  private playWarDrum(ctx: AudioContext, startTime: number, pitch = 78, vol = 0.16): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.45, startTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.58, startTime + 0.24);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.36);

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(190, startTime);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.35, startTime);
      ng.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      n.start(startTime);
      n.stop(startTime + 0.16);
    }
  }

  public playWarHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Three deep medieval kettle-drum strikes leading into a brass war-horn call!
    this.playWarDrum(ctx, now, 72, 0.14);
    this.playWarDrum(ctx, now + 0.18, 76, 0.12);
    this.playWarDrum(ctx, now + 0.36, 66, 0.18);

    // Rich harmonic brass war horn (D2, A2, D3, F#3 subtle overtone)
    const partials: Array<[number, number, OscillatorType]> = [
      [73.42, 0.1, 'sawtooth'],
      [146.83, 0.085, 'sawtooth'],
      [220.0, 0.05, 'triangle'],
      [293.66, 0.025, 'triangle'],
    ];

    partials.forEach(([freq, amp, type]) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq * 0.93, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.32);
      osc.frequency.setValueAtTime(freq, now + 1.15);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 1.85);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now + 0.08);
      filter.frequency.linearRampToValueAtTime(980, now + 0.45);
      filter.frequency.linearRampToValueAtTime(420, now + 1.85);

      gain.gain.setValueAtTime(0.0001, now + 0.08);
      gain.gain.linearRampToValueAtTime(amp, now + 0.28);
      gain.gain.setValueAtTime(amp * 0.88, now + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.08);
      osc.stop(now + 1.95);
    });
  }

  public playBowShot(heavy = false): void {
    if (!this.throttle('bow', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Taut string twang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 185 : 290, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 52 : 95, now + 0.11);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 750 : 1200, now);

    gain.gain.setValueAtTime(heavy ? 0.085 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // Feathered arrow air whoosh
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(heavy ? 1300 : 2400, now);
      bp.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.045 : 0.025, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.1);
    }
  }

  public playArmorHit(metallic = true): void {
    if (!this.throttle('armorHit', 65)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (metallic) {
      // Resonant steel-on-steel clink
      const freqs = [920 + Math.random() * 180, 1680 + Math.random() * 260];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.09);
        g.gain.setValueAtTime(idx === 0 ? 0.036 : 0.02, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      });
    } else if (this.noiseBuffer) {
      // Visceral flesh/leather impact thud
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      n.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.08);
    }
  }

  public playExplosion(intensity = 1): void {
    if (!this.throttle('boom', 70)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const power = Math.min(1.5, Math.max(0.45, intensity));

    // Layer 1: Deep seismic chest-thump sub-bass drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    subGain.gain.setValueAtTime(0.18 * power, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.5);

    // Layer 2: Roaring low-passed concussion blast wave
    const blast = ctx.createBufferSource();
    blast.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(760 * power, now);
    lp.frequency.exponentialRampToValueAtTime(95, now + 0.62);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.16 * power, now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    blast.connect(lp);
    lp.connect(bGain);
    bGain.connect(ctx.destination);
    blast.start(now);
    blast.stop(now + 0.68);

    // Layer 3: Sharp initial detonation crack + crackling fire/debris tail
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1650, now);
    hp.frequency.exponentialRampToValueAtTime(420, now + 0.35);
    hp.Q.value = 0.9;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.1 * power, now);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    crack.connect(hp);
    hp.connect(cGain);
    cGain.connect(ctx.destination);
    crack.start(now);
    crack.stop(now + 0.4);
  }

  public playArcaneZap(): void {
    if (!this.throttle('zap', 65)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Electric thunder-crack snap
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.setValueAtTime(1900, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.05, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.11);
    }
  }

  public playHolySmite(): void {
    if (!this.throttle('smite', 85)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Resonant bronze cathedral war-bell harmonic
    [293.66, 440.0, 587.33].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.055 : 0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  public playFrostSplash(): void {
    if (!this.throttle('frost', 85)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crystalline glass flask shatter + frosty hiss
    [1480, 2120, 1080].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 120, now + idx * 0.015);
      osc.frequency.exponentialRampToValueAtTime(f * 0.6, now + 0.14);
      gain.gain.setValueAtTime(0.026, now + idx * 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.015);
      osc.stop(now + 0.18);
    });
  }

  public playBuildOrUpgrade(isUpgrade = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Blacksmith anvil strike (authentic AoE building/tech completion!)
    const ringFreqs = isUpgrade ? [587.33, 880, 1318.5] : [440, 659.25];
    ringFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.068, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });

    // Timber/stone placement thud
    this.playWarDrum(ctx, now, isUpgrade ? 110 : 88, 0.11);
  }

  public playCoin(): void {
    if (!this.throttle('coin', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp metallic gold coin clink
    [1860, 2480].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.025, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playDragonRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Multi-layered guttural ancient dragon roar (deep growl + raspy roar + breath hiss)
    const freqs = [96, 144, 68];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.18, now);
      osc.frequency.linearRampToValueAtTime(f * 0.85, now + 0.6);
      osc.frequency.exponentialRampToValueAtTime(f * 0.48, now + 1.45);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(360 + idx * 140, now);
      filter.frequency.linearRampToValueAtTime(180, now + 1.4);
      filter.Q.value = 2.6;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.13 : 0.08, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.55);
    });

    if (this.noiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(720, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + 1.35);
      bp.Q.value = 1.4;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.11, now + 0.18);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      breath.connect(bp);
      bp.connect(bg);
      bg.connect(ctx.destination);
      breath.start(now);
      breath.stop(now + 1.48);
    }
  }

  public playCastleHit(): void {
    if (!this.throttle('castleHit', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Heavy stone gate battering thud + alarm bell
    this.playWarDrum(ctx, now, 58, 0.22);
    const bell = ctx.createOscillator();
    const g = ctx.createGain();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(246.94, now);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    bell.connect(g);
    g.connect(ctx.destination);
    bell.start(now);
    bell.stop(now + 0.48);
  }

  private playBrassVoice(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    volume: number,
    brightness = 2100,
    withVibrato = false
  ): void {
    const detunes = [-5, 5];
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.6;
    lp.frequency.setValueAtTime(Math.max(260, freq * 1.4), startTime);
    lp.frequency.exponentialRampToValueAtTime(
      Math.max(520, brightness),
      startTime + Math.min(0.14, duration * 0.3)
    );
    lp.frequency.exponentialRampToValueAtTime(
      Math.max(380, brightness * 0.52),
      startTime + duration
    );

    const env = ctx.createGain();
    const attack = Math.min(0.08, duration * 0.22);
    const release = Math.min(0.45, duration * 0.35);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + attack);
    env.gain.setValueAtTime(volume * 0.88, startTime + Math.max(attack + 0.01, duration - release));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.06);

    lp.connect(env);
    env.connect(ctx.destination);

    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    if (withVibrato && duration > 0.6) {
      lfo = ctx.createOscillator();
      lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.2, startTime);
      lfoGain.gain.setValueAtTime(0, startTime);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.006, startTime + 0.45);
      lfo.connect(lfoGain);
      lfo.start(startTime);
      lfo.stop(startTime + duration + 0.08);
    }

    for (const detuneCents of detunes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.992, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.05);
      osc.detune.setValueAtTime(detuneCents, startTime);
      if (lfoGain) lfoGain.connect(osc.frequency);
      osc.connect(lp);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.08);
    }

    // Warm resonant triangle body for authentic brass fullness
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq, startTime);
    bodyGain.gain.setValueAtTime(0.45, startTime);
    body.connect(bodyGain);
    bodyGain.connect(lp);
    body.start(startTime);
    body.stop(startTime + duration + 0.08);
  }

  public playVictoryFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.04;

    // 1. Opening Royal Timpani Roll leading into the heraldic trumpet call
    const rollOffsets = [0.0, 0.09, 0.17, 0.25, 0.32, 0.38];
    rollOffsets.forEach((off, i) => {
      this.playWarDrum(ctx, now + off, 74 + (i % 2) * 8, 0.06 + i * 0.018);
    });
    // Accented timpani downbeats at key melodic climaxes
    this.playWarDrum(ctx, now + 0.72, 73.42, 0.18);
    this.playWarDrum(ctx, now + 1.82, 65.41, 0.18);
    this.playWarDrum(ctx, now + 2.18, 82.41, 0.15);
    this.playWarDrum(ctx, now + 2.32, 73.42, 0.24);

    // 2. Soaring Heraldic Lead Trumpet Melody (D Major with medieval Mixolydian C5 lift)
    const leadMelody: Array<[number, number, number, number, boolean]> = [
      [293.66, 0.16, 0.22, 0.075, false], // D4
      [293.66, 0.41, 0.13, 0.075, false], // D4
      [293.66, 0.56, 0.13, 0.08, false],  // D4
      [440.0, 0.72, 0.56, 0.095, false],  // A4 (Heroic fifth leap)
      [392.0, 1.32, 0.22, 0.08, false],   // G4
      [440.0, 1.56, 0.22, 0.085, false],  // A4
      [523.25, 1.82, 0.46, 0.095, false], // C5 (Medieval flat-VII triumph lift)
      [587.33, 2.32, 2.05, 0.11, true],   // D5 (Crowning final note with vibrato)
    ];
    for (const [freq, start, dur, vol, vib] of leadMelody) {
      this.playBrassVoice(ctx, freq, now + start, dur, vol, 2650, vib);
    }

    // 3. Second Trumpet Harmony Counter-Line
    this.playBrassVoice(ctx, 293.66, now + 0.72, 0.56, 0.06, 1750, false); // D4
    this.playBrassVoice(ctx, 329.63, now + 1.32, 0.46, 0.055, 1650, false); // E4
    this.playBrassVoice(ctx, 392.0, now + 1.82, 0.46, 0.065, 1850, false); // G4
    this.playBrassVoice(ctx, 369.99, now + 2.32, 2.05, 0.08, 2100, true); // F#4 (Radiant major third!)
    this.playBrassVoice(ctx, 440.0, now + 2.32, 2.05, 0.07, 2000, true);  // A4

    // 4. Deep French Horn & Trombone Choir Foundation
    this.playBrassVoice(ctx, 73.42, now + 0.41, 1.38, 0.09, 720, false);   // D2 pedal
    this.playBrassVoice(ctx, 146.83, now + 0.72, 1.06, 0.07, 980, false);  // D3
    this.playBrassVoice(ctx, 65.41, now + 1.82, 0.48, 0.09, 680, false);   // C2
    this.playBrassVoice(ctx, 130.81, now + 1.82, 0.48, 0.065, 920, false); // C3

    // Grand Final D-Major Low Brass Resolution Chord
    this.playBrassVoice(ctx, 73.42, now + 2.32, 2.15, 0.105, 780, false);  // D2
    this.playBrassVoice(ctx, 110.0, now + 2.32, 2.15, 0.08, 950, false);   // A2
    this.playBrassVoice(ctx, 146.83, now + 2.32, 2.1, 0.075, 1250, false); // D3
    this.playBrassVoice(ctx, 185.0, now + 2.32, 2.05, 0.06, 1350, false);  // F#3

    // 5. Shimmering Cymbal Crash Swell on Final Resolution
    if (this.noiseBuffer) {
      const cym = ctx.createBufferSource();
      cym.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3400, now + 2.32);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now + 2.3);
      cg.gain.linearRampToValueAtTime(0.065, now + 2.35);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 3.75);
      cym.connect(hp);
      hp.connect(cg);
      cg.connect(ctx.destination);
      cym.start(now + 2.3);
      cym.stop(now + 3.8);
    }

    // 6. Celebratory Citadel Bronze Victory Bells ringing over the crowning chord
    const bellNotes: Array<[number, number, number]> = [
      [587.33, 2.34, 0.05],  // D5
      [880.0, 2.52, 0.04],   // A5
      [1174.66, 2.72, 0.036], // D6
    ];
    for (const [f, off, amp] of bellNotes) {
      const bell = ctx.createOscillator();
      const g = ctx.createGain();
      bell.type = 'triangle';
      bell.frequency.setValueAtTime(f, now + off);
      g.gain.setValueAtTime(amp, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 1.8);
      bell.connect(g);
      g.connect(ctx.destination);
      bell.start(now + off);
      bell.stop(now + off + 1.85);
    }
  }

  public playAgeAdvanceFanfare(era: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    const rootFreq = era === 4 ? 329.63 : era === 3 ? 293.66 : 261.63;

    // Blacksmith anvil & timpani strike
    this.playWarDrum(ctx, now, 82, 0.18);
    this.playWarDrum(ctx, now + 0.34, 73.42, 0.2);

    // Rising Age-Up heraldic brass chord
    this.playBrassVoice(ctx, rootFreq, now + 0.05, 0.26, 0.075, 2200, false);
    this.playBrassVoice(ctx, rootFreq * 1.25, now + 0.2, 0.26, 0.08, 2400, false);
    this.playBrassVoice(ctx, rootFreq * 1.5, now + 0.36, 0.95, 0.095, 2650, true);
    this.playBrassVoice(ctx, rootFreq * 2.0, now + 0.52, 1.1, 0.09, 2800, true);
    this.playBrassVoice(ctx, rootFreq * 0.5, now + 0.36, 1.15, 0.09, 900, false);
  }

  public playAbilityCast(armyId: string): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (armyId === 'aether_order') {
      this.playArcaneZap();
      this.playHolySmite();
    } else if (armyId === 'crimson_horde') {
      this.playDragonRoar();
      this.playExplosion(1.35);
    } else {
      this.playWarHorn();
      this.playExplosion(1.1);
    }
  }

  public playAchievementUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;

    // Regal medieval harp arpeggio + golden brass fifth chime
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
    this.playBrassVoice(ctx, 293.66, now + 0.14, 0.72, 0.06, 2100, false);
    this.playBrassVoice(ctx, 440.0, now + 0.22, 0.78, 0.065, 2400, true);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.musicMasterGain = null;
  }
}
