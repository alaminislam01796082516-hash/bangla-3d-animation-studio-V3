export class StudioAudio {
  private ctx: AudioContext | null = null;
  private voiceEnabled = false; // MUTED (OFF) by default per spec
  private unlocked = false;

  unlock(): void {
    if (this.unlocked) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        this.unlocked = true;
      }
    } catch {
      // AudioContext unavailable in restricted environments
    }
  }

  setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  speak(text: string, lang: 'en-US' | 'bn-BD' = 'en-US'): void {
    if (!this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = 0.96;
      utter.pitch = 1.0;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis failure
    }
  }

  stopSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel failure
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gainVal = 0.08, endFreq?: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playStep(sprint = false): void {
    this.tone(sprint ? 125 : 90, 0.06, 'triangle', sprint ? 0.035 : 0.022, 42);
  }

  playMoo(): void {
    this.tone(138, 0.55, 'sawtooth', 0.03, 98);
  }

  playBleat(): void {
    this.tone(360, 0.28, 'triangle', 0.03, 290);
  }

  playChirp(): void {
    this.tone(1400, 0.09, 'sine', 0.015, 2200);
  }

  playBell(): void {
    this.tone(1180, 0.22, 'sine', 0.05, 1170);
    setTimeout(() => this.tone(1560, 0.25, 'sine', 0.04, 1545), 65);
  }

  playStamp(): void {
    this.tone(220, 0.08, 'square', 0.04, 90);
    setTimeout(() => this.tone(520, 0.14, 'triangle', 0.04, 680), 90);
  }

  playWarn(): void {
    this.tone(280, 0.14, 'sawtooth', 0.03, 210);
  }

  playLaugh(): void {
    [420, 520, 480, 580].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.09, 'triangle', 0.035, f * 1.1), i * 95);
    });
  }

  playCry(): void {
    this.tone(420, 0.28, 'sine', 0.03, 280);
    setTimeout(() => this.tone(360, 0.34, 'sine', 0.028, 220), 260);
  }

  playDanceBeat(): void {
    this.tone(150, 0.11, 'triangle', 0.04, 68);
  }

  playHarvest(): void {
    this.tone(560, 0.12, 'triangle', 0.04, 780);
  }

  playTrainHorn(): void {
    this.tone(240, 0.72, 'sawtooth', 0.022, 236);
    this.tone(302, 0.72, 'sawtooth', 0.018, 298);
  }

  playKick(): void {
    this.tone(110, 0.09, 'triangle', 0.032, 48);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
