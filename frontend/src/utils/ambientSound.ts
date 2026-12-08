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
    // 레이어 1: 아주 고요한 열람실 실내 공기음 (부드러운 초저역 룸톤)
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'brown', 4);
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(175, ctx.currentTime);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.24, ctx.currentTime);

    src.connect(lp);
    lp.connect(airGain);
    airGain.connect(dest);
    src.start();

    this.activeNodes.push(src, lp, airGain);

    const pinkShortBuf = this.createNoiseBuffer(ctx, 'pink', 0.45);
    const whiteTinyBuf = this.createNoiseBuffer(ctx, 'white', 0.15);

    // 레이어 2: 3단계 물리 모델링 책장 넘김 (종이 집기 -> 부드러운 호를 그리며 넘김 -> 착지)
    const schedulePageTurn = () => {
      if (this.currentType !== 'library' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;

      // (1) 종이 끝을 집는 미세한 바스락 (40ms)
      const liftSrc = this.ctx.createBufferSource();
      liftSrc.buffer = whiteTinyBuf;
      const liftHp = this.ctx.createBiquadFilter();
      liftHp.type = 'bandpass';
      liftHp.frequency.setValueAtTime(3600 + Math.random() * 800, now);
      liftHp.Q.setValueAtTime(1.4, now);
      const liftGain = this.ctx.createGain();
      liftGain.gain.setValueAtTime(0.0001, now);
      liftGain.gain.linearRampToValueAtTime(0.032, now + 0.012);
      liftGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      liftSrc.connect(liftHp);
      liftHp.connect(liftGain);
      liftGain.connect(this.masterGain);
      liftSrc.start(now);
      liftSrc.stop(now + 0.055);

      // (2) 종이 면이 부드럽게 넘어가는 스윽 소리 (핑크 노이즈, 저중역 -> 중역 -> 하강)
      const flipStart = now + 0.045;
      const flipSrc = this.ctx.createBufferSource();
      flipSrc.buffer = pinkShortBuf;
      const flipBp = this.ctx.createBiquadFilter();
      flipBp.type = 'bandpass';
      flipBp.frequency.setValueAtTime(750, flipStart);
      flipBp.frequency.exponentialRampToValueAtTime(1750, flipStart + 0.09);
      flipBp.frequency.exponentialRampToValueAtTime(620, flipStart + 0.24);
      flipBp.Q.setValueAtTime(0.85, flipStart);
      const flipGain = this.ctx.createGain();
      flipGain.gain.setValueAtTime(0.0001, flipStart);
      flipGain.gain.linearRampToValueAtTime(0.085, flipStart + 0.075);
      flipGain.gain.exponentialRampToValueAtTime(0.0001, flipStart + 0.25);
      flipSrc.connect(flipBp);
      flipBp.connect(flipGain);
      flipGain.connect(this.masterGain);
      flipSrc.start(flipStart);
      flipSrc.stop(flipStart + 0.27);

      // (3) 반대쪽 책면에 종이가 가볍게 내려앉는 착지음 (저역 240Hz)
      const settleStart = flipStart + 0.19;
      const settleSrc = this.ctx.createBufferSource();
      settleSrc.buffer = pinkShortBuf;
      const settleLp = this.ctx.createBiquadFilter();
      settleLp.type = 'lowpass';
      settleLp.frequency.setValueAtTime(320, settleStart);
      const settleGain = this.ctx.createGain();
      settleGain.gain.setValueAtTime(0.0001, settleStart);
      settleGain.gain.linearRampToValueAtTime(0.055, settleStart + 0.015);
      settleGain.gain.exponentialRampToValueAtTime(0.0001, settleStart + 0.075);
      settleSrc.connect(settleLp);
      settleLp.connect(settleGain);
      settleGain.connect(this.masterGain);
      settleSrc.start(settleStart);
      settleSrc.stop(settleStart + 0.085);

      const id = window.setTimeout(schedulePageTurn, 4200 + Math.random() * 4300);
      this.timers.push(id);
    };

    // 레이어 3: 연필/샤프로 노트에 짧게 사각사각 필기하는 소리
    const schedulePencil = () => {
      if (this.currentType !== 'library' || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const strokes = 2 + Math.floor(Math.random() * 3); // 2~4획 짧은 필기

      for (let i = 0; i < strokes; i++) {
        const t = now + i * (0.095 + Math.random() * 0.035);
        const sSrc = this.ctx.createBufferSource();
        sSrc.buffer = whiteTinyBuf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400 + Math.random() * 1100, t);
        bp.Q.setValueAtTime(2.6, t);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.026 + Math.random() * 0.012, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

        sSrc.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        sSrc.start(t);
        sSrc.stop(t + 0.085);
      }

      const id = window.setTimeout(schedulePencil, 2800 + Math.random() * 3600);
      this.timers.push(id);
    };

    this.timers.push(window.setTimeout(schedulePencil, 700));
    this.timers.push(window.setTimeout(schedulePageTurn, 2100));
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
