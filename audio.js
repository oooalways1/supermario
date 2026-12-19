// Authentic NES APU-inspired Web Audio Synthesizer for Super Mario Bros.
(function () {
  const NOTE_FREQ = {
    R: 0,
    C2: 65.41, Cs2: 69.30, D2: 73.42, Ds2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, Gs2: 103.83, A2: 110.00, As2: 116.54, B2: 123.47,
    C3: 130.81, Cs3: 138.59, D3: 146.83, Ds3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, As3: 233.08, B3: 246.94,
    C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, As4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, As5: 932.33, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98, A6: 1760.00
  };

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.musicTimer = null;
      this.currentTrack = null;
      this.tempoScale = 1.0;
      this.stepIndex = 0;
      this.noiseBuffer = null;
      this.duty25 = null;
      this.duty125 = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.28;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer();
        this.duty25 = this._createDutyWave(0.25);
        this.duty125 = this._createDutyWave(0.125);
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    _createNoiseBuffer() {
      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _createDutyWave(duty) {
      const harmonics = 20;
      const real = new Float32Array(harmonics + 1);
      const imag = new Float32Array(harmonics + 1);
      for (let n = 1; n <= harmonics; n++) {
        imag[n] = (2 / (n * Math.PI)) * (1 - Math.cos(2 * n * Math.PI * duty));
      }
      return this.ctx.createPeriodicWave(real, imag);
    }

    setMuted(m) {
      this.muted = m;
      if (this.master && this.ctx) {
        this.master.gain.setValueAtTime(m ? 0 : 0.28, this.ctx.currentTime);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _tone(freq, dur, type, vol, startOffset = 0, freqEnd = null, duty = null) {
      if (!this.ctx || !this.master || freq <= 0) return;
      const now = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      if (duty === "25" && this.duty25) osc.setPeriodicWave(this.duty25);
      else if (duty === "125" && this.duty125) osc.setPeriodicWave(this.duty125);
      else osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null && freqEnd > 0) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.setValueAtTime(vol * 0.85, now + Math.max(0.01, dur * 0.72));
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    _noise(dur, vol, filterFreq = 1800, startOffset = 0) {
      if (!this.ctx || !this.master || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + startOffset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + dur + 0.01);
    }

    // --- Sound Effects ---
    sfxJump(isBig) {
      this.init();
      const start = isBig ? 190 : 340;
      const end = isBig ? 540 : 760;
      this._tone(start, 0.16, "square", 0.22, 0, end, "25");
    }

    sfxCoin() {
      this.init();
      this._tone(NOTE_FREQ.B5, 0.07, "square", 0.22, 0, null, "25");
      this._tone(NOTE_FREQ.E6, 0.34, "square", 0.22, 0.07, null, "25");
    }

    sfxStomp() {
      this.init();
      this._tone(320, 0.09, "triangle", 0.38, 0, 110);
      this._noise(0.06, 0.18, 900, 0);
    }

    sfxKick() {
      this.init();
      this._tone(240, 0.08, "triangle", 0.35, 0, 620);
      this._noise(0.05, 0.14, 1400, 0);
    }

    sfxBump() {
      this.init();
      this._tone(160, 0.08, "triangle", 0.36, 0, 75);
      this._tone(110, 0.06, "square", 0.14, 0, 60, "25");
    }

    sfxBreakBlock() {
      this.init();
      this._noise(0.14, 0.28, 700, 0);
      this._tone(180, 0.08, "square", 0.16, 0, 65, "25");
      this._noise(0.12, 0.22, 500, 0.05);
    }

    sfxPowerupAppear() {
      this.init();
      const seq = [261, 330, 392, 523, 659, 784];
      seq.forEach((f, i) => this._tone(f, 0.055, "square", 0.15, i * 0.045, null, "25"));
    }

    sfxPowerup() {
      this.init();
      const seq = [
        262, 330, 392, 523, 392, 523, 659, 784, 659, 784, 1046,
        311, 392, 466, 622, 466, 622, 784, 932, 784, 932, 1244,
        349, 440, 523, 698, 523, 698, 880, 1046
      ];
      seq.forEach((f, i) => this._tone(f, 0.048, "square", 0.18, i * 0.036, null, "25"));
    }

    sfx1Up() {
      this.init();
      const seq = [NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.E6, NOTE_FREQ.C6, NOTE_FREQ.D6, NOTE_FREQ.G6];
      seq.forEach((f, i) => this._tone(f, 0.11, "square", 0.22, i * 0.095, null, "25"));
    }

    sfxFireball() {
      this.init();
      this._tone(900, 0.06, "square", 0.14, 0, 220, "125");
    }

    sfxPipe() {
      this.init();
      for (let i = 0; i < 3; i++) {
        this._tone(520, 0.1, "square", 0.16, i * 0.18, 120, "25");
      }
    }

    sfxPowerDown() {
      this.init();
      for (let i = 0; i < 3; i++) {
        this._tone(480, 0.1, "square", 0.18, i * 0.14, 140, "25");
      }
    }

    sfxFlagpole() {
      this.init();
      const seq = [
        NOTE_FREQ.G3, NOTE_FREQ.C4, NOTE_FREQ.E4, NOTE_FREQ.G4, NOTE_FREQ.C5, NOTE_FREQ.E5, NOTE_FREQ.G5,
        NOTE_FREQ.E5, NOTE_FREQ.Gs3, NOTE_FREQ.C4, NOTE_FREQ.Ds4, NOTE_FREQ.Gs4, NOTE_FREQ.C5, NOTE_FREQ.Ds5,
        NOTE_FREQ.Gs5, NOTE_FREQ.Ds5, NOTE_FREQ.As3, NOTE_FREQ.D4, NOTE_FREQ.F4, NOTE_FREQ.As4, NOTE_FREQ.D5,
        NOTE_FREQ.F5, NOTE_FREQ.As5, NOTE_FREQ.As5, NOTE_FREQ.As5, NOTE_FREQ.As5, NOTE_FREQ.C6
      ];
      seq.forEach((f, i) => {
        const dur = i === seq.length - 1 ? 0.55 : 0.085;
        this._tone(f, dur, "square", 0.2, i * 0.08, null, "25");
      });
    }

    sfxFirework() {
      this.init();
      this._noise(0.18, 0.24, 900, 0);
      this._tone(160, 0.14, "triangle", 0.22, 0, 55);
    }

    sfxDie() {
      this.stopMusic();
      this.init();
      const seq = [
        [NOTE_FREQ.B4, 0.10], [NOTE_FREQ.F5, 0.10], [0, 0.10],
        [NOTE_FREQ.F5, 0.10], [NOTE_FREQ.F5, 0.12], [NOTE_FREQ.E5, 0.12], [NOTE_FREQ.D5, 0.12],
        [NOTE_FREQ.C5, 0.12], [NOTE_FREQ.E4, 0.12], [0, 0.06], [NOTE_FREQ.E4, 0.10], [NOTE_FREQ.C4, 0.28]
      ];
      let t = 0.08;
      for (const [f, d] of seq) {
        if (f > 0) this._tone(f, d * 0.9, "square", 0.22, t, null, "25");
        t += d;
      }
    }

    sfxGameOver() {
      this.stopMusic();
      this.init();
      const seq = [
        [NOTE_FREQ.C5, 0.16], [0, 0.12], [NOTE_FREQ.G4, 0.16], [0, 0.12], [NOTE_FREQ.E4, 0.24],
        [NOTE_FREQ.A4, 0.16], [NOTE_FREQ.B4, 0.16], [NOTE_FREQ.A4, 0.16],
        [NOTE_FREQ.Gs4, 0.20], [NOTE_FREQ.As4, 0.20], [NOTE_FREQ.Gs4, 0.20],
        [NOTE_FREQ.G4, 0.65]
      ];
      let t = 0.05;
      for (const [f, d] of seq) {
        if (f > 0) this._tone(f, d * 0.9, "square", 0.2, t, null, "25");
        t += d;
      }
    }

    sfxPause() {
      this.init();
      this._tone(NOTE_FREQ.E6, 0.07, "square", 0.2, 0, null, "25");
      this._tone(NOTE_FREQ.C6, 0.07, "square", 0.2, 0.08, null, "25");
      this._tone(NOTE_FREQ.E6, 0.07, "square", 0.2, 0.16, null, "25");
      this._tone(NOTE_FREQ.C6, 0.12, "square", 0.2, 0.24, null, "25");
    }

    sfxWarning() {
      this.init();
      const seq = [
        NOTE_FREQ.G4, NOTE_FREQ.A4, NOTE_FREQ.B4, NOTE_FREQ.G4,
        NOTE_FREQ.B4, NOTE_FREQ.C5, NOTE_FREQ.D5, NOTE_FREQ.B4
      ];
      seq.forEach((f, i) => this._tone(f, 0.08, "square", 0.2, i * 0.085, null, "25"));
    }

    // --- Background Music Sequencer ---
    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.currentTrack = null;
    }

    setTempoScale(scale) {
      if (this.tempoScale === scale) return;
      this.tempoScale = scale;
      if (this.currentTrack) {
        const t = this.currentTrack;
        this._startSequencer(t, false);
      }
    }

    playMusic(track) {
      if (this.currentTrack === track && this.musicTimer) return;
      this.init();
      this._startSequencer(track, true);
    }

    _startSequencer(track, resetStep) {
      if (this.musicTimer) clearInterval(this.musicTimer);
      this.currentTrack = track;
      if (resetStep) this.stepIndex = 0;

      const data = TRACKS[track];
      if (!data) return;

      const stepMs = (data.stepMs / this.tempoScale);
      const stepSec = stepMs / 1000;

      const tick = () => {
        if (!this.ctx || this.currentTrack !== track) return;
        const i = this.stepIndex % data.len;
        const m = data.lead[i];
        const b = data.bass[i];
        const h = data.harm ? data.harm[i] : null;
        const d = data.drum ? data.drum[i] : 0;

        if (m && m !== "R" && NOTE_FREQ[m]) {
          this._tone(NOTE_FREQ[m], stepSec * 0.88, "square", 0.14, 0, null, "25");
        }
        if (h && h !== "R" && NOTE_FREQ[h]) {
          this._tone(NOTE_FREQ[h], stepSec * 0.82, "square", 0.09, 0, null, "125");
        }
        if (b && b !== "R" && NOTE_FREQ[b]) {
          this._tone(NOTE_FREQ[b], stepSec * 0.9, "triangle", 0.24, 0);
        }
        if (d === 1) {
          this._noise(0.045, 0.08, 2800, 0);
        } else if (d === 2) {
          this._noise(0.08, 0.14, 1200, 0);
          this._tone(130, 0.05, "triangle", 0.18, 0, 55);
        }
        this.stepIndex++;
      };

      tick();
      this.musicTimer = setInterval(tick, stepMs);
    }
  }

  // Track definitions (authentic NES SMB melodies in concise step arrays)
  const overworldLead = [
    // Intro (16 steps)
    "E5","E5","R","E5","R","C5","E5","R","G5","R","R","R","G4","R","R","R",
    // Theme A1 (32)
    "C5","R","R","G4","R","R","E4","R","R","A4","R","B4","R","As4","A4","R",
    "G4","E5","G5","A5","R","F5","G5","R","E5","R","C5","D5","B4","R","R","R",
    // Theme A2 (32)
    "C5","R","R","G4","R","R","E4","R","R","A4","R","B4","R","As4","A4","R",
    "G4","E5","G5","A5","R","F5","G5","R","E5","R","C5","D5","B4","R","R","R",
    // Theme B1 (32)
    "R","R","G5","Fs5","F5","Ds5","R","E5","R","Gs4","A4","C5","R","A4","C5","D5",
    "R","R","G5","Fs5","F5","Ds5","R","E5","R","C6","R","C6","C6","R","R","R",
    // Theme B2 (32)
    "R","R","G5","Fs5","F5","Ds5","R","E5","R","Gs4","A4","C5","R","A4","C5","D5",
    "R","R","Ds5","R","R","D5","R","R","C5","R","R","R","R","R","R","R",
    // Theme C1 (32)
    "C5","C5","R","C5","R","C5","D5","R","E5","C5","R","A4","G4","R","R","R",
    "C5","C5","R","C5","R","C5","D5","E5","R","R","R","R","R","R","R","R",
    // Theme C2 (32)
    "C5","C5","R","C5","R","C5","D5","R","E5","C5","R","A4","G4","R","R","R",
    "E5","E5","R","E5","R","C5","E5","R","G5","R","R","R","G4","R","R","R"
  ];

  const overworldBass = [
    // Intro
    "D3","D3","R","D3","R","D3","D3","R","G3","R","R","R","G2","R","R","R",
    // A1
    "G3","R","R","E3","R","R","C3","R","R","F3","R","G3","R","Fs3","F3","R",
    "E3","C4","E4","F4","R","D4","E4","R","C4","R","A3","B3","G3","R","R","R",
    // A2
    "G3","R","R","E3","R","R","C3","R","R","F3","R","G3","R","Fs3","F3","R",
    "E3","C4","E4","F4","R","D4","E4","R","C4","R","A3","B3","G3","R","R","R",
    // B1
    "C3","R","R","G3","R","R","C4","R","F3","R","R","C4","C4","R","F3","R",
    "C3","R","R","E3","R","R","G3","C4","R","G3","R","G3","G3","R","R","R",
    // B2
    "C3","R","R","G3","R","R","C4","R","F3","R","R","C4","C4","R","F3","R",
    "C3","R","Gs3","R","R","As3","R","R","C4","R","R","G3","C3","R","R","R",
    // C1
    "Gs2","R","R","Ds3","R","R","Gs3","R","G3","R","R","C3","G2","R","R","R",
    "Gs2","R","R","Ds3","R","R","Gs3","R","G3","R","R","C3","G2","R","R","R",
    // C2
    "Gs2","R","R","Ds3","R","R","Gs3","R","G3","R","R","C3","G2","R","R","R",
    "D3","D3","R","D3","R","D3","D3","R","G3","R","R","R","G2","R","R","R"
  ];

  const overworldDrum = overworldLead.map((_, i) => {
    const m = i % 8;
    if (m === 0 || m === 4) return 1;
    if (m === 2 || m === 6) return 2;
    return 0;
  });

  const undergroundLead = [
    "C4","C5","A3","A4","As3","As4","R","R","R","R","R","R",
    "C4","C5","A3","A4","As3","As4","R","R","R","R","R","R",
    "F3","F4","D3","D4","Ds3","Ds4","R","R","R","R","R","R",
    "F3","F4","D3","D4","Ds3","Ds4","R","R","R","R","R","R",
    "Ds4","D4","Cs4","C4","Ds4","D4","Gs3","G3","Cs4","C4","Fs4","F4","E4","As4","A4","Gs4","Ds4","B3","As3","A3","Gs3","R","R","R"
  ];

  const starLead = [
    "C5","C5","C5","R","C5","R","C5","C5","R","C5","R","C5","C5","C5","C5","R",
    "B4","B4","B4","R","B4","R","B4","B4","R","B4","R","B4","B4","B4","B4","R"
  ];
  const starBass = [
    "F3","R","C4","R","F3","R","C4","R","F3","R","C4","R","F3","R","C4","R",
    "E3","R","B3","R","E3","R","B3","R","E3","R","B3","R","E3","R","B3","R"
  ];

  const TRACKS = {
    overworld: {
      stepMs: 145,
      len: overworldLead.length,
      lead: overworldLead,
      bass: overworldBass,
      drum: overworldDrum
    },
    underground: {
      stepMs: 150,
      len: undergroundLead.length,
      lead: undergroundLead,
      bass: undergroundLead.map(n => n),
      drum: undergroundLead.map(() => 0)
    },
    star: {
      stepMs: 95,
      len: starLead.length,
      lead: starLead,
      bass: starBass,
      drum: starLead.map((_, i) => (i % 2 === 0 ? 1 : 0))
    }
  };

  window.SMBAudio = new AudioEngine();
})();
