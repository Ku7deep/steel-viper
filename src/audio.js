/* Retro Web Audio Synthesizer for Steel Viper */
(function (global) {
  "use strict";

  const NOTE_FREQ = {
    _: 0,
    C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, Ab2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
    C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
    C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
    C6: 1046.5, D6: 1174.66, E6: 1318.51
  };

  // Energetic arcade chiptune patterns (16th-note steps, 32 steps = 2 bars)
  const TRACKS = {
    jungle: {
      tempo: 152,
      lead: [
        "E4","E4","_","E4","G4","_","A4","_","B4","_","A4","G4","E4","_","D4","_",
        "E4","_","G4","A4","B4","_","D5","_","B4","A4","G4","A4","E4","_","_","_",
        "E4","E4","_","E4","G4","_","A4","_","B4","_","C5","B4","A4","_","G4","_",
        "A4","_","B4","A4","G4","_","E4","D4","E4","_","_","_","_","_","_","_"
      ],
      bass: [
        "E2","_","E2","E2","E2","_","E2","_","G2","_","G2","G2","A2","_","B2","_",
        "E2","_","E2","E2","E2","_","E2","_","C3","_","C3","B2","A2","_","G2","_",
        "E2","_","E2","E2","E2","_","E2","_","G2","_","G2","G2","A2","_","B2","_",
        "C3","_","C3","_","B2","_","B2","_","E2","_","E2","E2","D2","_","E2","_"
      ],
      kick:  [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0, 1,0,0,0,1,0,0,0,1,0,1,0,1,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1, 0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0],
      hat:   [1,0,1,0,1,0,1,0,1,0,1,0,1,1,1,0, 1,0,1,0,1,0,1,0,1,0,1,0,1,1,1,1]
    },
    fortress: {
      tempo: 162,
      lead: [
        "A4","_","A4","C5","D5","_","C5","A4","G4","_","A4","C5","E5","_","_","_",
        "F5","_","E5","D5","C5","_","D5","E5","B4","_","C5","B4","A4","_","_","_",
        "A4","A4","B4","C5","D5","_","E5","D5","C5","_","B4","A4","G4","_","E4","_",
        "F4","_","G4","A4","B4","_","C5","D5","E5","_","_","_","E5","D5","B4","_"
      ],
      bass: [
        "A2","A2","_","A2","A2","A2","_","A2","G2","G2","_","G2","E2","E2","G2","_",
        "F2","F2","_","F2","F2","F2","_","F2","E2","E2","_","E2","A2","A2","G2","_",
        "A2","A2","_","A2","A2","A2","_","A2","C3","C3","_","C3","G2","G2","_","G2",
        "F2","F2","_","F2","G2","G2","_","G2","E2","E2","E2","E2","E2","_","E2","_"
      ],
      kick:  [1,0,1,0,1,0,0,0,1,0,0,0,1,0,1,0, 1,0,1,0,1,0,0,0,1,0,1,0,1,0,0,0],
      snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,0, 0,0,0,0,1,0,0,1,0,0,0,0,1,0,1,1],
      hat:   [1,1,1,0,1,1,1,0,1,1,1,0,1,1,1,1, 1,1,1,0,1,1,1,0,1,1,1,0,1,1,1,1]
    },
    boss: {
      tempo: 172,
      lead: [
        "C5","B4","Bb4","A4","Ab4","G4","F4","G4","Ab4","_","G4","F4","Eb4","_","D4","_",
        "C5","B4","Bb4","A4","C5","D5","Eb5","D5","C5","_","B4","G4","C5","_","_","_",
        "Eb5","_","D5","C5","B4","_","C5","D5","Eb5","_","F5","Eb5","D5","_","_","_",
        "G5","_","F5","Eb5","D5","_","C5","B4","C5","_","G4","_","C5","_","_","_"
      ],
      bass: [
        "C2","C2","C3","C2","C2","C2","C3","C2","Ab2","Ab2","Ab2","Ab2","G2","G2","G2","G2",
        "C2","C2","C3","C2","C2","C2","C3","C2","F2","F2","G2","G2","C2","C2","Bb2","_",
        "Eb2","Eb2","Eb3","Eb2","D2","D2","D3","D2","C2","C2","C3","C2","G2","G2","G2","_",
        "F2","F2","F2","F2","G2","G2","G2","G2","C2","C2","C2","C2","G2","G2","C2","_"
      ],
      kick:  [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0, 1,0,1,0,1,0,1,0,1,0,1,0,1,1,1,0],
      snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,1,0,1, 0,0,1,0,0,0,1,0,0,0,1,0,1,0,1,1],
      hat:   [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1, 1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
    },
    alien: {
      tempo: 158,
      lead: [
        "D4","F4","Ab4","F4","G4","_","F4","D4","Cs4","_","D4","F4","A4","_","_","_",
        "Bb4","_","A4","G4","F4","_","E4","F4","G4","_","F4","E4","D4","_","_","_",
        "D4","F4","A4","C5","Bb4","_","A4","G4","F4","_","E4","D4","Cs4","_","A4","_",
        "Bb4","_","A4","F4","E4","_","G4","F4","D4","_","_","_","F4","E4","D4","_"
      ],
      bass: [
        "D2","D2","_","D2","D2","D2","F2","_","G2","G2","_","G2","A2","_","G2","F2",
        "D2","D2","_","D2","Bb2","_","Bb2","_","A2","A2","A2","_","G2","F2","E2","_",
        "D2","D2","_","D2","D2","D2","A2","_","G2","G2","_","G2","F2","F2","E2","_",
        "Bb2","_","Bb2","_","A2","_","A2","_","D2","D2","D2","D2","A2","_","D2","_"
      ],
      kick:  [1,0,0,1,1,0,0,0,1,0,0,1,1,0,1,0, 1,0,0,1,1,0,0,0,1,0,1,0,1,0,0,0],
      snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,1,0, 0,0,0,0,1,0,0,1,0,0,0,0,1,1,0,1],
      hat:   [1,0,1,1,1,0,1,1,1,0,1,1,1,1,1,0, 1,0,1,1,1,0,1,1,1,0,1,1,1,1,1,1]
    }
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.currentTrack = null;
      this.step = 0;
      this.stepTimer = 0;
      this.paused = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.36;
        this.master.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.28;
        this.musicGain.connect(this.master);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.72;
        this.sfxGain.connect(this.master);

        // Precompute noise buffer
        const len = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.36, this.ctx.currentTime, 0.01);
      }
      return this.muted;
    }

    setMusic(trackName) {
      if (this.currentTrack === trackName) return;
      this.currentTrack = trackName;
      this.step = 0;
      this.stepTimer = 0;
    }

    stopMusic() {
      this.currentTrack = null;
    }

    setPaused(paused) {
      this.paused = paused;
    }

    update(dt) {
      if (!this.ctx || this.ctx.state !== "running" || this.paused || this.muted || !this.currentTrack) {
        return;
      }
      const track = TRACKS[this.currentTrack];
      if (!track) return;
      const stepDur = 60 / track.tempo / 4;
      this.stepTimer += dt;
      while (this.stepTimer >= stepDur) {
        this.stepTimer -= stepDur;
        this._playMusicStep(track, this.step);
        this.step = (this.step + 1) % 32;
      }
    }

    _playMusicStep(track, i) {
      const t = this.ctx.currentTime;
      const leadNote = track.lead[i];
      if (leadNote && leadNote !== "_" && NOTE_FREQ[leadNote]) {
        this._tone(NOTE_FREQ[leadNote], "square", 0.095, 0.14, this.musicGain, t);
      }
      const bassNote = track.bass[i];
      if (bassNote && bassNote !== "_" && NOTE_FREQ[bassNote]) {
        this._tone(NOTE_FREQ[bassNote], "triangle", 0.11, 0.28, this.musicGain, t);
      }
      if (track.kick[i]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(125, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.08);
        gain.gain.setValueAtTime(0.32, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.095);
      }
      if (track.snare[i]) {
        this._noise(0.06, 1800, "highpass", 0.14, this.musicGain, t);
      }
      if (track.hat[i]) {
        this._noise(0.025, 6500, "highpass", 0.055, this.musicGain, t);
      }
    }

    _tone(freq, type, dur, vol, dest, startTime, freqEnd) {
      if (!this.ctx || !dest) return;
      const t = startTime || this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (freqEnd !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
      }
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    }

    _noise(dur, filterFreq, filterType, vol, dest, startTime) {
      if (!this.ctx || !this.noiseBuffer || !dest) return;
      const t = startTime || this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(t);
      src.stop(t + dur + 0.01);
    }

    shoot(weapon) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      if (weapon === "S") {
        this._noise(0.09, 900, "bandpass", 0.34, this.sfxGain, t);
        this._tone(290, "sawtooth", 0.08, 0.24, this.sfxGain, t, 85);
      } else if (weapon === "L") {
        this._tone(1180, "sawtooth", 0.11, 0.22, this.sfxGain, t, 220);
        this._tone(880, "square", 0.09, 0.12, this.sfxGain, t, 180);
      } else if (weapon === "F") {
        this._noise(0.11, 600, "bandpass", 0.25, this.sfxGain, t);
        this._tone(360, "triangle", 0.11, 0.2, this.sfxGain, t, 130);
      } else if (weapon === "M") {
        this._noise(0.045, 2200, "bandpass", 0.22, this.sfxGain, t);
        this._tone(520, "square", 0.04, 0.16, this.sfxGain, t, 140);
      } else {
        this._noise(0.045, 1900, "bandpass", 0.18, this.sfxGain, t);
        this._tone(460, "square", 0.045, 0.14, this.sfxGain, t, 150);
      }
    }

    enemyShoot() {
      if (!this.ctx || this.muted) return;
      this._tone(320, "square", 0.055, 0.09, this.sfxGain, this.ctx.currentTime, 120);
    }

    enemyHit() {
      if (!this.ctx || this.muted) return;
      this._tone(210, "triangle", 0.035, 0.14, this.sfxGain, this.ctx.currentTime, 90);
    }

    explosion(scale = 1) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const dur = Math.min(0.85, 0.18 + scale * 0.14);
      this._noise(dur, 480 / Math.max(0.7, scale * 0.65), "lowpass", Math.min(0.55, 0.28 + scale * 0.08), this.sfxGain, t);
      this._tone(110 / Math.max(0.8, scale * 0.6), "sawtooth", dur * 0.85, 0.24, this.sfxGain, t, 28);
    }

    bridgeBlast() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      this._noise(0.32, 340, "lowpass", 0.4, this.sfxGain, t);
      this._tone(95, "square", 0.24, 0.22, this.sfxGain, t, 26);
    }

    jump() {
      if (!this.ctx || this.muted) return;
      this._tone(190, "triangle", 0.09, 0.16, this.sfxGain, this.ctx.currentTime, 390);
    }

    splash() {
      if (!this.ctx || this.muted) return;
      this._noise(0.16, 1200, "bandpass", 0.22, this.sfxGain, this.ctx.currentTime);
    }

    powerup() {
      if (!this.ctx || this.muted) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone(n, "square", 0.09, 0.2, this.sfxGain, this.ctx.currentTime + idx * 0.06);
      });
    }

    extraLife() {
      if (!this.ctx || this.muted) return;
      const notes = [659.25, 783.99, 987.77, 1318.51, 987.77, 1318.51];
      notes.forEach((n, idx) => {
        this._tone(n, "square", 0.085, 0.22, this.sfxGain, this.ctx.currentTime + idx * 0.065);
      });
    }

    konami() {
      if (!this.ctx || this.muted) return;
      const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
      notes.forEach((n, idx) => {
        this._tone(n, "square", 0.11, 0.24, this.sfxGain, this.ctx.currentTime + idx * 0.075);
      });
    }

    playerDie() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      this._noise(0.24, 650, "lowpass", 0.36, this.sfxGain, t);
      const notes = [392, 349.23, 311.13, 261.63, 196];
      notes.forEach((n, idx) => {
        this._tone(n, "sawtooth", 0.11, 0.2, this.sfxGain, t + idx * 0.07);
      });
    }

    bossAlarm() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        this._tone(240, "sawtooth", 0.14, 0.2, this.sfxGain, t + i * 0.22, 420);
      }
    }

    stageClear() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const notes = [
        [392, 0.1], [523.25, 0.1], [659.25, 0.1], [783.99, 0.18],
        [659.25, 0.1], [783.99, 0.32]
      ];
      let offset = 0;
      for (const [f, d] of notes) {
        this._tone(f, "square", d, 0.22, this.sfxGain, t + offset);
        offset += d + 0.02;
      }
    }

    victory() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const seq = [
        [523.25, 0.12], [523.25, 0.12], [659.25, 0.14], [783.99, 0.18],
        [659.25, 0.12], [783.99, 0.14], [1046.5, 0.42]
      ];
      let offset = 0;
      for (const [f, d] of seq) {
        this._tone(f, "square", d, 0.22, this.sfxGain, t + offset);
        this._tone(f / 2, "triangle", d, 0.18, this.sfxGain, t + offset);
        offset += d + 0.025;
      }
    }

    pause() {
      if (!this.ctx || this.muted) return;
      this._tone(520, "square", 0.06, 0.16, this.sfxGain, this.ctx.currentTime);
      this._tone(390, "square", 0.08, 0.14, this.sfxGain, this.ctx.currentTime + 0.06);
    }
  }

  global.SV = global.SV || {};
  global.SV.SoundEngine = SoundEngine;
})(window);
