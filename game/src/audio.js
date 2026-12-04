// Kestrel Belt — synthesized sound effects.
// One job: every beep, ping and chime, made with WebAudio, no audio files.

let ctx = null;
let master = null;
let muted = false;

/** Create the audio context on the first user gesture; safe to call any time. */
export function initAudio() {
  if (ctx !== null) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, seconds, type = 'sine', slideTo = null, delay = 0) {
  if (ctx === null || master === null || muted) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.9, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export const sfx = {
  thrust() {
    tone(68, 0.14, 'sawtooth', 52);
  },
  mineTick() {
    tone(1180, 0.05, 'square', 900);
  },
  oreFull() {
    tone(520, 0.12, 'triangle', 780);
    tone(780, 0.16, 'triangle', 1040, 0.09);
  },
  scanPing() {
    tone(880, 0.5, 'sine', 1760);
    tone(440, 0.4, 'sine', 880, 0.12);
  },
  dockChime() {
    tone(523, 0.18, 'triangle');
    tone(659, 0.18, 'triangle', null, 0.12);
    tone(784, 0.3, 'triangle', null, 0.24);
  },
  sellCoin() {
    tone(1320, 0.07, 'square', 1560);
    tone(1560, 0.09, 'square', 1860, 0.07);
  },
  discovery() {
    tone(392, 0.16, 'triangle');
    tone(523, 0.16, 'triangle', null, 0.13);
    tone(659, 0.16, 'triangle', null, 0.26);
    tone(1046, 0.4, 'sine', null, 0.39);
  },
  bump() {
    tone(140, 0.12, 'sawtooth', 70);
  },
  alarm() {
    tone(220, 0.22, 'square', 180);
    tone(220, 0.22, 'square', 180, 0.26);
  },
  victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', null, i * 0.14));
  },
};
