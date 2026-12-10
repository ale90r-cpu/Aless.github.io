/**
 * SISTEMA DE SONIDO — WEB AUDIO API (SFX) + MÚSICA DE FONDO EN BUCLE
 * Enruta la música por un GainNode de Web Audio API para que el control de volumen
 * (música suave por debajo de los efectos de sonido) funcione también en iPhone / iOS Safari.
 */

import { AUDIO_CONFIG } from './config.js';

const MUTE_STORAGE_KEY = 'aless_navidad_muted_v1';

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = this._loadMuted();
    this.unlocked = false;

    // Música de fondo única en bucle
    this.bgm = null;
    this.bgmGainNode = null;
    this.bgmMediaSource = null;
    this.bgmStarted = false;
  }

  _loadMuted() {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  _saveMuted() {
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  isMuted() {
    return this.muted;
  }

  /**
   * Prepara el elemento de música y conecta los gestos globales para desbloquear audio en iOS Safari.
   */
  initGlobalUnlock() {
    this._ensureBgmElement();

    // Intentar iniciar suavemente si el navegador ya permite autoplay
    if (!this.muted) {
      this._tryStartBgm();
    }

    const unlockHandler = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', unlockHandler, { passive: true });
    window.addEventListener('touchstart', unlockHandler, { passive: true });
    window.addEventListener('click', unlockHandler, { passive: true });
    window.addEventListener('keydown', unlockHandler, { passive: true });
  }

  _ensureContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx && !this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
      }
    }
    return this.ctx;
  }

  _ensureBgmElement() {
    if (this.bgm || !AUDIO_CONFIG.bgmEnabled || !AUDIO_CONFIG.bgmSrc) return;

    const audioEl = new Audio(AUDIO_CONFIG.bgmSrc);
    audioEl.loop = true;
    audioEl.preload = 'auto';
    audioEl.playsInline = true;
    // Fallback de volumen directo; cuando se conecta al GainNode de Web Audio, GainNode gobierna el nivel en iOS
    audioEl.volume = AUDIO_CONFIG.bgmVolume ?? 0.20;
    this.bgm = audioEl;
  }

  _connectBgmToWebAudio() {
    if (!this.bgm || this.bgmMediaSource) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    try {
      const source = ctx.createMediaElementSource(this.bgm);
      const gain = ctx.createGain();
      const targetVol = AUDIO_CONFIG.bgmVolume ?? 0.20;

      gain.gain.setValueAtTime(targetVol, ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);

      // Al pasar por GainNode dejamos el elemento base en 1.0 para no multiplicar 0.12 * 0.12
      this.bgm.volume = 1.0;
      this.bgmMediaSource = source;
      this.bgmGainNode = gain;
    } catch {
      // Si el navegador no permite MediaElementSource, mantener el fallback this.bgm.volume
      this.bgm.volume = AUDIO_CONFIG.bgmVolume ?? 0.20;
    }
  }

  unlock() {
    const ctx = this._ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    this.unlocked = true;

    if (!this.muted) {
      this._tryStartBgm();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this._saveMuted();

    if (this.muted) {
      if (this.bgm && !this.bgm.paused) {
        this.bgm.pause();
      }
      this.bgmStarted = false;
    } else {
      this.unlock();
      this._tryStartBgm();
      this.play('click');
    }

    return this.muted;
  }

  async _tryStartBgm() {
    if (this.muted || !AUDIO_CONFIG.bgmEnabled || !AUDIO_CONFIG.bgmSrc) return;

    this._ensureBgmElement();
    if (!this.bgm) return;

    if (this.ctx && this.ctx.state === 'running') {
      this._connectBgmToWebAudio();
    }

    if (!this.bgm.paused) {
      this.bgmStarted = true;
      return;
    }

    try {
      await this.bgm.play();
      this.bgmStarted = true;
      // Si ya arrancó y el contexto está activo, asegurar el enrutamiento por GainNode para iOS
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume().catch(() => {});
        }
        this._connectBgmToWebAudio();
      }
    } catch {
      // El navegador espera el primer toque del usuario; se reintentará automáticamente en pointerdown/touchstart
      this.bgmStarted = false;
    }
  }

  /**
   * Reproduce un efecto de sonido sintético navideño (con ganancia por encima de la música de fondo).
   */
  play(name) {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.bgmStarted) {
      this._tryStartBgm();
    }

    const now = this.ctx.currentTime;

    switch (name) {
      case 'click':
        this._tone(660, now, 0.055, 'sine', 0.12, 880);
        break;

      case 'flip':
        this._tone(420, now, 0.07, 'triangle', 0.13, 680);
        break;

      case 'jump':
        this._tone(340, now, 0.14, 'sine', 0.17, 740);
        break;

      case 'correct':
      case 'match':
        this._bell(1046.5, now, 0.22, 0.15);
        this._bell(1318.5, now + 0.08, 0.32, 0.17);
        break;

      case 'catchGood':
        this._bell(987.77, now, 0.16, 0.14);
        this._bell(1318.5, now + 0.05, 0.2, 0.13);
        break;

      case 'wrong':
      case 'hit':
        this._tone(240, now, 0.14, 'sawtooth', 0.12, 150);
        this._tone(175, now + 0.11, 0.18, 'triangle', 0.14, 115);
        break;

      case 'locked':
        this._tone(1100, now, 0.05, 'triangle', 0.1, 900);
        this._tone(820, now + 0.05, 0.07, 'triangle', 0.09, 760);
        break;

      case 'step':
        this._tone(210, now, 0.04, 'triangle', 0.06, 140);
        break;

      case 'thaw':
        [784, 988, 1175, 1568, 2093].forEach((freq, idx) => {
          this._bell(freq, now + idx * 0.065, 0.28, 0.13);
        });
        break;

      case 'openLetter':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
          this._bell(freq, now + idx * 0.07, 0.48, 0.14);
        });
        break;

      case 'win':
        [
          [523.25, 0.0, 0.18],
          [659.25, 0.1, 0.18],
          [783.99, 0.2, 0.2],
          [1046.5, 0.32, 0.48],
          [1318.5, 0.44, 0.55],
        ].forEach(([freq, offset, dur]) => {
          this._bell(freq, now + offset, dur, 0.16);
        });
        break;

      case 'lose':
        [
          [440, 0.0, 0.18],
          [392, 0.16, 0.18],
          [349.23, 0.32, 0.2],
          [311.13, 0.48, 0.38],
        ].forEach(([freq, offset, dur]) => {
          this._tone(freq, now + offset, dur, 'triangle', 0.14, freq * 0.96);
        });
        break;

      default:
        break;
    }
  }

  _tone(startFreq, startTime, duration, type = 'sine', peakGain = 0.12, endFreq = startFreq) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const boost = AUDIO_CONFIG.sfxBoost ?? 1.85;
    const boostedPeak = Math.min(0.45, peakGain * boost);

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(boostedPeak, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  _bell(freq, startTime, duration = 0.3, peakGain = 0.13) {
    if (!this.ctx) return;
    this._tone(freq, startTime, duration, 'sine', peakGain, freq);
    this._tone(freq * 2, startTime, duration * 0.55, 'triangle', peakGain * 0.28, freq * 2);
  }
}

export const audio = new SoundManager();
