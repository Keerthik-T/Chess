// ============================================================================
// WEB AUDIO SYNTHESIZER & AMBIENT CHESS SOUND ENGINE
// ============================================================================

import { state } from './state.js';

export function getAudioContext() {
  if (!state.audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) state.audioCtx = new AudioCtx();
  }
  if (state.audioCtx && state.audioCtx.state === 'suspended') {
    state.audioCtx.resume();
  }
  return state.audioCtx;
}

export function playSound(type) {
  if (state.soundVolume <= 0) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(state.soundVolume, now);
    master.connect(ctx.destination);

    if (state.soundStyle === 'arcade') {
      playArcadeSound(ctx, master, type, now);
    } else if (state.soundStyle === 'modern') {
      playModernSound(ctx, master, type, now);
    } else {
      playOperaSound(ctx, master, type, now);
    }
  } catch (e) {
    console.warn('Audio playback error:', e);
  }
}

function playOperaSound(ctx, master, type, now) {
  if (type === 'move') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (type === 'capture') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.12);
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.12);
  } else if (type === 'check') {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.2, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65 + i * 0.04);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + i * 0.04);
      osc.stop(now + 0.7 + i * 0.04);
    });
  } else if (type === 'victory') {
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.3, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.46);
    });
  } else if (type === 'defeat') {
    [440, 415.3, 392, 349.23].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.15);
      gain.gain.setValueAtTime(0.25, now + idx * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.5);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + idx * 0.15);
      osc.stop(now + idx * 0.15 + 0.52);
    });
  } else if (type === 'droplet') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.06);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

function playArcadeSound(ctx, master, type, now) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  if (type === 'move') {
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.setValueAtTime(440, now + 0.04);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (type === 'capture') {
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.12);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.12);
  } else {
    playOperaSound(ctx, master, type, now);
  }
}

function playModernSound(ctx, master, type, now) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  if (type === 'move') {
    osc.frequency.setValueAtTime(540, now);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.04);
  } else if (type === 'capture') {
    osc.frequency.setValueAtTime(920, now);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.06);
  } else {
    playOperaSound(ctx, master, type, now);
  }
}

export function toggleBackgroundMusic(showToast) {
  state.isMusicPlaying = !state.isMusicPlaying;
  if (state.isMusicPlaying) {
    startAmbientMusic();
    state.dom.bgMusicIcon.className = 'fa-solid fa-music text-hydro-400 animate-pulse';
    state.dom.bgMusicLabel.textContent = 'Audio On';
    state.dom.modalMusicToggleBtn.textContent = 'Pause';
    if (showToast) showToast('Ambient audio playing', 'info');
  } else {
    stopAmbientMusic();
    state.dom.bgMusicIcon.className = 'fa-solid fa-music text-slate-400';
    state.dom.bgMusicLabel.textContent = 'Ambient';
    state.dom.modalMusicToggleBtn.textContent = 'Play';
    if (showToast) showToast('Ambient audio paused.', 'info');
  }
}

export function startAmbientMusic() {
  stopAmbientMusic();
  const ctx = getAudioContext();
  if (!ctx) return;

  const chords = [
    { bass: 87.31, chord: [261.63, 311.13, 392.00] },
    { bass: 116.54, chord: [293.66, 349.23, 466.16] },
    { bass: 130.81, chord: [261.63, 329.63, 392.00] },
    { bass: 87.31, chord: [261.63, 311.13, 392.00] }
  ];

  const melody = [
    [523.25, 622.25, 783.99],
    [466.16, 523.25, 698.46],
    [523.25, 659.25, 783.99],
    [783.99, 698.46, 523.25]
  ];

  let beat = 0;
  state.musicMeasure = 0;

  state.musicLoopInterval = setInterval(() => {
    if (!state.isMusicPlaying || state.musicVolume <= 0) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(state.musicVolume * 0.45, now);
    master.connect(ctx.destination);

    const currentChord = chords[state.musicMeasure % chords.length];

    if (beat === 0) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(currentChord.bass, now);
      bassGain.gain.setValueAtTime(0.4, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      bassOsc.connect(bassGain);
      bassGain.connect(master);
      bassOsc.start(now);
      bassOsc.stop(now + 0.6);

      const melOsc = ctx.createOscillator();
      const melGain = ctx.createGain();
      melOsc.type = 'sine';
      melOsc.frequency.setValueAtTime(melody[state.musicMeasure % melody.length][0], now);
      melGain.gain.setValueAtTime(0.2, now);
      melGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      melOsc.connect(melGain);
      melGain.connect(master);
      melOsc.start(now);
      melOsc.stop(now + 0.5);
    } else {
      currentChord.chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.02);
        gain.gain.setValueAtTime(0.12, now + idx * 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(master);
        osc.start(now + idx * 0.02);
        osc.stop(now + 0.36);
      });
    }

    beat = (beat + 1) % 3;
    if (beat === 0) state.musicMeasure++;
  }, 450);
}

export function stopAmbientMusic() {
  if (state.musicLoopInterval) {
    clearInterval(state.musicLoopInterval);
    state.musicLoopInterval = null;
  }
}
