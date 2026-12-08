export type AmbientSoundType = 'off' | 'rain' | 'library' | 'cafe';

/**
 * 외부 음원 파일 없이 Web Audio API로 실시간 백색소음(빗소리·도서관·카페)을 합성하는 엔진
 */
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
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

  private createNoiseBuffer(ctx: AudioContext, color: 'pink' | 'brown'): AudioBuffer {
    const bufferSize = ctx.sampleRate * 3; // 3초 루프 버퍼
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'brown') {
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    } else {
      // Paul Kellet Pink Noise 근사 필터
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    }
    return buffer;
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
    this.gainNode = masterGain;

    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, type === 'library' ? 'pink' : 'brown');
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (type === 'rain') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, ctx.currentTime);
    } else if (type === 'library') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(480, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);
    } else {
      // cafe: 저음 웅성거림 톤
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, ctx.currentTime);
    }

    source.connect(filter);
    filter.connect(masterGain);
    source.start();

    this.activeNodes = [source, filter, masterGain];
  }

  public setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0.05, volume));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public stop(): void {
    this.activeNodes.forEach(node => {
      try {
        if ('stop' in node && typeof (node as any).stop === 'function') {
          (node as any).stop();
        }
        node.disconnect();
      } catch {
        // ignore already stopped nodes
      }
    });
    this.activeNodes = [];
    this.gainNode = null;
    this.currentType = 'off';
  }

  public getType(): AmbientSoundType {
    return this.currentType;
  }
}

export const ambientSoundEngine = new AmbientSoundEngine();
