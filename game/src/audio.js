// Ember Ascent — tiny synthesized sound effects.
// One job: every sound the game makes, built from WebAudio oscillators so
// the game ships no audio files and needs no network. Silent until the
// first player gesture creates the AudioContext.
export function createSoundBank() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(startFreq, endFreq, seconds, type, volume) {
    const audio = ensureContext();
    if (audio === null || muted) return;
    if (audio.state === 'suspended') void audio.resume();
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFreq, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Pitch climbs with the chain, so a long chain sounds rewarding. */
    collect(chain) {
      const base = 520 + Math.min(chain, 8) * 70;
      tone(base, base * 1.6, 0.12, 'sine', 0.16);
    },
    golden() {
      tone(660, 1320, 0.22, 'triangle', 0.2);
      tone(990, 1980, 0.18, 'sine', 0.1);
    },
    hit() {
      tone(180, 55, 0.28, 'sawtooth', 0.22);
    },
    wallScrape() {
      tone(320, 240, 0.08, 'square', 0.07);
    },
    waveUp() {
      tone(440, 440, 0.1, 'triangle', 0.14);
      tone(660, 660, 0.14, 'triangle', 0.14);
    },
    gameOver() {
      tone(392, 392, 0.18, 'triangle', 0.16);
      tone(311, 311, 0.18, 'triangle', 0.16);
      tone(233, 150, 0.4, 'triangle', 0.16);
    },
  };
}
