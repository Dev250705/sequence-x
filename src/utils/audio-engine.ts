type AudioContextConstructor = typeof AudioContext;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicInterval: ReturnType<typeof setInterval> | null = null;
  private isMusicPlaying = false;

  init() {
    if (typeof window === "undefined" || this.ctx) return;
    try {
      const win = window as Window & { webkitAudioContext?: AudioContextConstructor };
      const AudioCtx = window.AudioContext || win.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    } catch {
      // Web Audio API unavailable
    }
  }

  private getSoundVolume(): number {
    if (typeof window === "undefined") return 0.35;
    return localStorage.getItem("soundEnabled") === "false" ? 0 : 0.35;
  }

  private getMusicVolume(): number {
    if (typeof window === "undefined") return 0.05;
    return localStorage.getItem("musicEnabled") === "false" ? 0 : 0.05;
  }

  playClick() {
    this.init();
    const vol = this.getSoundVolume();
    if (!this.ctx || vol === 0) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(940, now + 0.04);

    gain.gain.setValueAtTime(vol * 0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playChip() {
    this.init();
    const vol = this.getSoundVolume();
    if (!this.ctx || vol === 0) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();

    const now = this.ctx.currentTime;
    // Soft clay poker-chip clack
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.1);

    gain.gain.setValueAtTime(vol * 1.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playCoin() {
    this.init();
    const vol = this.getSoundVolume();
    if (!this.ctx || vol === 0) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();

    const now = this.ctx.currentTime;
    const notes: [number, number, number][] = [
      [987.77, 0, 0.09],
      [1318.51, 0.07, 0.18],
    ];
    for (const [freq, delay, duration] of notes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(vol * 0.55, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration);
    }
  }

  playSequence() {
    this.init();
    const vol = this.getSoundVolume();
    if (!this.ctx || vol === 0) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();

    const now = this.ctx.currentTime;
    const notes: [number, number, number][] = [
      [523.25, 0, 0.14],
      [659.25, 0.08, 0.14],
      [783.99, 0.16, 0.16],
      [1046.5, 0.24, 0.36],
    ];
    for (const [freq, delay, duration] of notes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(vol * 0.75, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration);
    }
  }

  playError() {
    this.init();
    const vol = this.getSoundVolume();
    if (!this.ctx || vol === 0) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.14);

    gain.gain.setValueAtTime(vol * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  startMusic() {
    this.init();
    if (!this.ctx || this.isMusicPlaying) return;
    this.isMusicPlaying = true;

    let step = 0;
    const notes = [110, 130.81, 146.83, 130.81, 98, 123.47, 130.81, 110];

    this.musicInterval = setInterval(() => {
      const vol = this.getMusicVolume();
      if (!this.ctx || vol === 0 || this.ctx.state === "suspended") return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(notes[step % notes.length], now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(240, now);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 1.25);
      step++;
    }, 1400);
  }

  stopMusic() {
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    this.isMusicPlaying = false;
  }

  updateVolumeSettings() {
    const musicEnabled = this.getMusicVolume() > 0;
    if (musicEnabled && !this.isMusicPlaying) {
      this.startMusic();
    } else if (!musicEnabled && this.isMusicPlaying) {
      this.stopMusic();
    }
  }
}

export const audioEngine = new AudioEngine();
