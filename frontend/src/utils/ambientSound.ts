export type AmbientSoundType = 'off' | 'rain' | 'library' | 'cafe';

/**
 * Web Audio API 멀티레이어 실시간 합성 엔진
 * - rain: 빗줄기(Pink Noise + LFO 강약) + 랜덤 빗방울 톡톡 임펄스
 * - library: 고요한 실내 공기음 + 간헐적 책장 넘김/연필 사각거림
 * - cafe: 따뜻한 로파이 일렉트릭 피아노 코드(Fmaj7 <-> Cmaj7) + 은은한 실내 웅성임
 */
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private timers: number[] = [];
  private currentType: AmbientSoundType = 'off';
  private volume = 0.25;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, color: 'white' | 'pink' | 'brown', seconds = 3): AudioBuffer {
    const bufferSize = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'white') {
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } else if (color === 'brown') {
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.0;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private startRain(ctx: AudioContext, dest: GainNode): void {
    // 레이어 1: 시원한 빗줄기 바탕음 + 느린 강약 LFO
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'pink', 4);
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(550, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2900, ctx.currentTime);

    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.65, ctx.currentTime);

    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.16, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.15, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(bedGain.gain);
    lfo.start();

    src.connect(hp);
    hp.connect(lp);
    lp.connect(bedGain);
    bedGain.connect(dest);
    src.start();

    this.activeNodes.push(src, hp, lp, bedGain, lfo, lfoGain);

    // 레이어 2: 빗방울 톡톡 임펄스
    const scheduleDrop = () => {
      if (this.currentType !== 'rain' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const baseFreq = 900 + Math.random() * 1400;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.045);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09 + Math.random() * 0.06, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);

      const id = window.setTimeout(scheduleDrop, 140 + Math.random() * 340);
      this.timers.push(id);
    };
    scheduleDrop();
  }

  private startLibrary(ctx: AudioContext, dest: GainNode): void {
    // 레이어 1: 아주 고요한 실내 공기/공조음 (거슬리지 않게 매우 낮게)
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'brown', 4);
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, ctx.currentTime);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.28, ctx.currentTime);

    src.connect(lp);
    lp.connect(airGain);
    airGain.connect(dest);
    src.start();

    this.activeNodes.push(src, lp, airGain);

    // 레이어 2: 간헐적 책장 넘김 & 사각거림 (2.5~5.5초 간격)
    const pageNoiseBuf = this.createNoiseBuffer(ctx, 'white', 0.35);
    const schedulePageTurn = () => {
      if (this.currentType !== 'library' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const burst = this.ctx.createBufferSource();
      burst.buffer = pageNoiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1200, now);
      bp.frequency.exponentialRampToValueAtTime(2800, now + 0.18);
      bp.Q.setValueAtTime(1.8, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

      burst.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      burst.start(now);
      burst.stop(now + 0.32);

      const id = window.setTimeout(schedulePageTurn, 2400 + Math.random() * 3200);
      this.timers.push(id);
    };
    const initId = window.setTimeout(schedulePageTurn, 600);
    this.timers.push(initId);
  }

  private startCafe(ctx: AudioContext, dest: GainNode): void {
    // 레이어 1: 아주 은은한 카페 실내 웅성거림
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'brown', 4);
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, ctx.currentTime);
    bp.Q.setValueAtTime(0.9, ctx.currentTime);

    const murmurGain = ctx.createGain();
    murmurGain.gain.setValueAtTime(0.22, ctx.currentTime);

    src.connect(bp);
    bp.connect(murmurGain);
    murmurGain.connect(dest);
    src.start();
    this.activeNodes.push(src, bp, murmurGain);

    // 레이어 2: 따뜻한 로파이 카페 재즈 코드 패드 (Fmaj7 -> Em7 -> Dm7 -> Cmaj7 순환)
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
    ];
    let chordIdx = 0;

    const playNextChord = () => {
      if (this.currentType !== 'cafe' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = chords[chordIdx % chords.length];
      chordIdx += 1;

      notes.forEach(freq => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(750, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.065, now + 0.8);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 4.0);
      });

      const id = window.setTimeout(playNextChord, 3800);
      this.timers.push(id);
    };
    playNextChord();
  }

  public play(type: AmbientSoundType, volume?: number): void {
    if (typeof volume === 'number') {
      this.volume = Math.min(1, Math.max(0.05, volume));
    }

    this.stop();
    this.currentType = type;
    if (type === 'off') return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(this.volume, ctx.currentTime + 0.35);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;
    this.activeNodes.push(masterGain);

    if (type === 'rain') {
      this.startRain(ctx, masterGain);
    } else if (type === 'library') {
      this.startLibrary(ctx, masterGain);
    } else if (type === 'cafe') {
      this.startCafe(ctx, masterGain);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0.05, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public stop(): void {
    this.timers.forEach(id => clearTimeout(id));
    this.timers = [];
    this.activeNodes.forEach(node => {
      try {
        if ('stop' in node && typeof (node as any).stop === 'function') {
          (node as any).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    });
    this.activeNodes = [];
    this.masterGain = null;
    this.currentType = 'off';
  }

  public getType(): AmbientSoundType {
    return this.currentType;
  }
}

export const ambientSoundEngine = new AmbientSoundEngine();
