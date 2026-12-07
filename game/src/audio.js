// audio.js — tiny synthesized sounds (WebAudio, no audio files).
// Everything is wrapped so audio can never break the game: if the
// browser has no AudioContext, or it is blocked, calls are silent no-ops.

export function createAudio() {
  let ac = null;
  let unlocked = false;

  function ensure() {
    if (ac || !unlocked) return ac;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      return ac;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gain) {
    try {
      const c = ensure();
      if (!c) return;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur);
    } catch {
      /* silent */
    }
  }

  function noise(dur, gain) {
    try {
      const c = ensure();
      if (!c) return;
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const g = c.createGain();
      g.gain.value = gain || 0.1;
      src.connect(g).connect(c.destination);
      src.start();
    } catch {
      /* silent */
    }
  }

  return {
    unlock() {
      unlocked = true;
      ensure();
    },
    kick() {
      tone(140, 0.09, 'triangle', 0.12);
      noise(0.06, 0.06);
    },
    whistle() {
      tone(2100, 0.18, 'square', 0.05);
      setTimeout(() => tone(2100, 0.28, 'square', 0.05), 200);
    },
    cheer() {
      noise(1.4, 0.12);
      tone(660, 0.5, 'sine', 0.03);
    },
  };
}
