// Tiny WebAudio cues: hit, hurt, pickup, quest and the changed-pass toll.
// Guarded so headless and muted environments stay silent and safe.

let ctx = null;

function tone(freq, dur, type = "square", gain = 0.05) {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // audio unavailable — the game plays silently
  }
}

export const sfx = {
  hit() { tone(180, 0.07); },
  hurt() { tone(90, 0.12, "sawtooth", 0.06); },
  pickup() { tone(660, 0.09, "sine", 0.05); },
  quest() { tone(523, 0.12, "sine"); setTimeout(() => tone(784, 0.14, "sine"), 110); },
  toll() { tone(196, 0.4, "sine", 0.08); },
};
