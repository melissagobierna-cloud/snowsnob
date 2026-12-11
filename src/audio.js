export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;

    // Preloaded audio buffers
    this.songBuffer = null;
    this.songLoading = false;
    this.shotBuffer = null;
    this.shotLoading = false;
    this.screamerBuffer = null;
    this.screamerLoading = false;

    this.songSource = null;
    this.songPlaying = false;
    this.songOffset = 0;
    this.songStartedAt = 0;
    this.musicGain = null;
    this.analyser = null;
    this.freqData = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._buildNoiseBuffer();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.52;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.muted ? 0 : 0.32;
      this.analyser.connect(this.musicGain);
      this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this._ensureShotLoaded();
    this._ensureScreamerLoaded();
  }

  _buildNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.45);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.12));
    }
    this.noiseBuffer = buf;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.03);
    }
  }

  async _fetchBuffer(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arr = await res.arrayBuffer();
    return this.ctx.decodeAudioData(arr);
  }

  async _ensureSongLoaded() {
    if (this.songBuffer || this.songLoading || !this.ctx) return;
    this.songLoading = true;
    try {
      this.songBuffer = await this._fetchBuffer('./assets/audio/trololo.mp3');
    } catch (err) {
      console.warn('Could not load trololo.mp3:', err);
    } finally {
      this.songLoading = false;
    }
  }

  async _ensureShotLoaded() {
    if (this.shotBuffer || this.shotLoading || !this.ctx) return;
    this.shotLoading = true;
    try {
      this.shotBuffer = await this._fetchBuffer('./assets/audio/shot.mp3');
    } catch (err) {
      console.warn('Could not load shot.mp3:', err);
    } finally {
      this.shotLoading = false;
    }
  }

  async _ensureScreamerLoaded() {
    if (this.screamerBuffer || this.screamerLoading || !this.ctx) return;
    this.screamerLoading = true;
    try {
      this.screamerBuffer = await this._fetchBuffer('./assets/audio/screamer.mp3');
    } catch (err) {
      console.warn('Could not load screamer.mp3:', err);
    } finally {
      this.screamerLoading = false;
    }
  }

  async startSong(resetPosition = true) {
    this.unlock();
    if (!this.ctx) return;
    await this._ensureSongLoaded();
    if (!this.songBuffer || !this.ctx) return;

    this._stopSongSource();
    if (resetPosition) {
      this.songOffset = 0;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.songBuffer;
    src.loop = true;
    src.connect(this.analyser);

    const startOffset = this.songOffset % this.songBuffer.duration;
    src.start(0, startOffset);
    this.songSource = src;
    this.songStartedAt = this.ctx.currentTime - startOffset;
    this.songPlaying = true;
  }

  _stopSongSource() {
    if (this.songSource) {
      try {
        this.songSource.stop();
        this.songSource.disconnect();
      } catch (_) {}
      this.songSource = null;
    }
    this.songPlaying = false;
  }

  pauseSong() {
    if (!this.songPlaying || !this.ctx || !this.songBuffer) return;
    this.songOffset = (this.ctx.currentTime - this.songStartedAt) % this.songBuffer.duration;
    this._stopSongSource();
  }

  resumeSong() {
    if (this.songPlaying) return;
    this.startSong(false);
  }

  stopSong() {
    this.songOffset = 0;
    this._stopSongSource();
  }

  getVocalMouthLevel() {
    if (!this.songPlaying || !this.analyser || !this.freqData) return 0;
    this.analyser.getByteFrequencyData(this.freqData);

    let sum = 0;
    let peak = 0;
    const startBin = 1;
    const endBin = Math.min(18, this.freqData.length);
    for (let i = startBin; i < endBin; i++) {
      const v = this.freqData[i];
      sum += v;
      if (v > peak) peak = v;
    }
    const avg = sum / (endBin - startBin) / 255;
    const normPeak = peak / 255;
    const combined = avg * 0.68 + normPeak * 0.32;
    return Math.max(0, Math.min(1, (combined - 0.14) * 2.1));
  }

  playShot() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (this.shotBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.shotBuffer;
      src.playbackRate.value = 0.96 + Math.random() * 0.08;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.68, t);
      src.connect(g).connect(this.ctx.destination);
      src.start(t);
    } else if (this.noiseBuffer) {
      // Fallback synth gunshot while shot.mp3 finishes decoding
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    }
  }

  playExplosion() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (this.noiseBuffer) {
      // Initial shockwave crack
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1400, t);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.85, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      crack.connect(hp).connect(cg).connect(this.ctx.destination);
      crack.start(t);

      // Deep roaring inferno rumble
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.28;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, t);
      filter.frequency.exponentialRampToValueAtTime(110, t + 1.55);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.95, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start(t);
    }

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(98, t);
    sub.frequency.exponentialRampToValueAtTime(20, t + 1.35);
    sg.gain.setValueAtTime(0.68, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    sub.connect(sg).connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 1.45);
  }

  playHellFinale() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;

    // Sustained deep abyssal rumble across the 9.5s cinematic
    if (this.noiseBuffer) {
      for (let i = 0; i < 3; i++) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.playbackRate.value = 0.14 + i * 0.04;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, t);
        filter.frequency.linearRampToValueAtTime(560 - i * 110, t + 1.85);
        filter.frequency.exponentialRampToValueAtTime(140, t + 9.2);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.01, t);
        g.gain.linearRampToValueAtTime(0.52, t + 1.9);
        g.gain.setValueAtTime(0.42, t + 6.5);
        g.gain.exponentialRampToValueAtTime(0.001, t + 9.4);
        src.connect(filter).connect(g).connect(this.ctx.destination);
        src.start(t + i * 0.18);
        src.stop(t + 9.5);
      }
    }

    // Eerie apocalyptic brass/sub chord swelling into detonation & descending into Hell
    [55.0, 82.41, 110.0, 146.83].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 1.18, t + 1.8);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.42, t + 9.1);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 1.85);
      g.gain.exponentialRampToValueAtTime(0.001, t + 9.2);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 9.3);
    });
  }

  playDevilLaugh() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Sinister booming "HA! HA! HA! HA! HAAA!" descending demon cackle
    const syllables = [
      { start: 0.0, dur: 0.24, f0: 145, f1: 112 },
      { start: 0.28, dur: 0.24, f0: 136, f1: 102 },
      { start: 0.56, dur: 0.25, f0: 126, f1: 92 },
      { start: 0.85, dur: 0.26, f0: 118, f1: 82 },
      { start: 1.16, dur: 0.85, f0: 112, f1: 58 },
    ];

    for (const s of syllables) {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      oscA.type = 'sawtooth';
      oscB.type = 'square';
      oscA.frequency.setValueAtTime(s.f0, t + s.start);
      oscA.frequency.exponentialRampToValueAtTime(s.f1, t + s.start + s.dur);
      oscB.frequency.setValueAtTime(s.f0 * 0.5, t + s.start);
      oscB.frequency.exponentialRampToValueAtTime(s.f1 * 0.5, t + s.start + s.dur);

      // Vibrato wobble for gravelly demonic throat texture
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 18;
      lfoGain.gain.value = 12;
      lfo.connect(lfoGain).connect(oscA.frequency);

      formant.type = 'bandpass';
      formant.Q.value = 2.4;
      formant.frequency.setValueAtTime(640, t + s.start);
      formant.frequency.exponentialRampToValueAtTime(340, t + s.start + s.dur);

      gain.gain.setValueAtTime(0.001, t + s.start);
      gain.gain.linearRampToValueAtTime(0.36, t + s.start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + s.start + s.dur);

      oscA.connect(formant);
      oscB.connect(formant);
      formant.connect(gain).connect(this.ctx.destination);

      lfo.start(t + s.start);
      lfo.stop(t + s.start + s.dur + 0.02);
      oscA.start(t + s.start);
      oscB.start(t + s.start);
      oscA.stop(t + s.start + s.dur + 0.02);
      oscB.stop(t + s.start + s.dur + 0.02);
    }
  }

  playScreamer() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.screamerBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.screamerBuffer;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.95, t);
      src.connect(g).connect(this.ctx.destination);
      src.start(t);
    } else {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.linearRampToValueAtTime(1280, t + 0.4);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.55);
    }
  }

  playHit(isHeadshot) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isHeadshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isHeadshot ? 1480 : 620, t);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2220 : 320, t + 0.09);
    g.gain.setValueAtTime(isHeadshot ? 0.22 : 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playReload() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 0.22].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 440 : 680, t + offset);
      g.gain.setValueAtTime(0.08, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.05);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.06);
    });
  }

  playPlayerHit() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.22);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playPunch() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.55, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.18);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  playWaveClear() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.07;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.38);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.4);
    });
  }
}
