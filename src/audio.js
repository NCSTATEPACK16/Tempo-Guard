// 16-Bit SNES-inspired Web Audio Synthesizer (BGM + SFX)
export class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmPlaying = false;
    this.bgmTimer = null;
    this.stepIndex = 0;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.02);
    }
  }

  _noteFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _playTone(freq, duration, type = 'square', volume = 0.2, target = 'sfx', slideTo = null) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(target === 'bgm' ? this.bgmGain : this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _playNoise(duration, volume = 0.2, highpass = 800) {
    if (!this.ctx || this.muted) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  // --- SFX ---
  playSlash(combo = 0) {
    this.unlock();
    const base = 420 + combo * 90;
    this._playTone(base, 0.09, 'sawtooth', 0.22, 'sfx', 140);
    this._playNoise(0.08, 0.16, 1800);
  }

  playSpinAttack() {
    this.unlock();
    this._playTone(330, 0.28, 'sawtooth', 0.26, 'sfx', 880);
    this._playTone(660, 0.28, 'square', 0.18, 'sfx', 220);
    this._playNoise(0.24, 0.22, 1200);
  }

  playChargeReady() {
    this.unlock();
    this._playTone(880, 0.07, 'square', 0.16, 'sfx');
    setTimeout(() => this._playTone(1318, 0.14, 'square', 0.18, 'sfx'), 65);
  }

  playDash() {
    this.unlock();
    this._playTone(260, 0.12, 'triangle', 0.22, 'sfx', 520);
    this._playNoise(0.11, 0.14, 900);
  }

  playMagic() {
    this.unlock();
    this._playTone(640, 0.14, 'sine', 0.22, 'sfx', 1280);
    this._playTone(960, 0.16, 'triangle', 0.16, 'sfx', 480);
  }

  playNova() {
    this.unlock();
    this._playTone(220, 0.35, 'sawtooth', 0.25, 'sfx', 880);
    this._playTone(440, 0.35, 'square', 0.2, 'sfx', 110);
    this._playNoise(0.3, 0.24, 500);
  }

  playHit() {
    this.unlock();
    this._playTone(170, 0.08, 'square', 0.26, 'sfx', 65);
    this._playNoise(0.06, 0.2, 600);
  }

  playEnemyPop() {
    this.unlock();
    this._playTone(300, 0.09, 'square', 0.22, 'sfx', 720);
    setTimeout(() => this._playTone(540, 0.11, 'triangle', 0.18, 'sfx', 180), 50);
  }

  playHurt() {
    this.unlock();
    this._playTone(240, 0.18, 'sawtooth', 0.3, 'sfx', 75);
    this._playNoise(0.12, 0.2, 400);
  }

  playPickup(isHeart = false) {
    this.unlock();
    if (isHeart) {
      this._playTone(523.25, 0.08, 'square', 0.18, 'sfx');
      setTimeout(() => this._playTone(659.25, 0.08, 'square', 0.18, 'sfx'), 65);
      setTimeout(() => this._playTone(783.99, 0.15, 'square', 0.2, 'sfx'), 130);
    } else {
      this._playTone(987.77, 0.06, 'square', 0.15, 'sfx');
      setTimeout(() => this._playTone(1318.51, 0.12, 'square', 0.17, 'sfx'), 55);
    }
  }

  playPotBreak() {
    this.unlock();
    this._playNoise(0.1, 0.24, 1500);
    this._playTone(280, 0.07, 'triangle', 0.16, 'sfx', 110);
  }

  playStageClear() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this._playTone(n, 0.18, 'square', 0.2, 'sfx'), i * 95);
    });
  }

  playBossRoar() {
    this.unlock();
    this._playTone(130, 0.45, 'sawtooth', 0.32, 'sfx', 55);
    this._playNoise(0.4, 0.22, 250);
  }

  // --- Looping SNES Heroic Chiptune BGM ---
  startBGM() {
    this.unlock();
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.stepIndex = 0;

    // 16-step heroic minor/Dorian adventure progression (MIDI notes, 0 = rest)
    const leadPattern = [
      69, 0, 72, 74, 76, 0, 74, 72,
      69, 0, 67, 69, 72, 0, 71, 67,
      69, 0, 72, 74, 79, 0, 76, 74,
      72, 74, 76, 72, 74, 0, 71, 67,
    ];
    const bassPattern = [
      45, 45, 57, 45, 48, 48, 60, 48,
      43, 43, 55, 43, 45, 45, 52, 43,
      45, 45, 57, 45, 50, 50, 62, 50,
      48, 48, 43, 43, 45, 45, 43, 40,
    ];

    const stepMs = 155; // ~193 eighth-notes/min, energetic SNES tempo
    this.bgmTimer = setInterval(() => {
      if (!this.bgmPlaying || this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.stepIndex % leadPattern.length;
      const lead = leadPattern[idx];
      const bass = bassPattern[idx];

      if (lead > 0) {
        this._playTone(this._noteFreq(lead), 0.13, 'square', 0.11, 'bgm');
      }
      if (bass > 0) {
        this._playTone(this._noteFreq(bass), 0.14, 'triangle', 0.18, 'bgm');
      }
      if (idx % 4 === 2) {
        // Subtle 16-bit hi-hat pulse
        this._playNoise(0.03, 0.04, 5500);
      }
      this.stepIndex++;
    }, stepMs);
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
