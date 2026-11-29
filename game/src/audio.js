// audio.js: the night's sound, made up as it plays — no audio files, no
// network. A soft pad that drifts through a slow chord, a breath of filtered
// noise like night air, and one low chime when a ring settles. The master gain
// is the session's quiet: it eases down as the rings settle, never jumping.
// Everything is guarded: where WebAudio is unavailable the game plays silent.

const CHORDS = [
  [174.61, 261.63, 349.23], // F major, low and warm
  [146.83, 220.00, 293.66], // D minor, a little darker
  [164.81, 246.94, 329.63], // E minor, drifting on
  [130.81, 196.00, 261.63], // C major, resting
];
const CHORD_S = 18; // a chord lasts eighteen slow seconds

export function createSound() {
  const sound = {
    ctx: null,
    master: null,
    padGain: null,
    noiseGain: null,
    oscillators: [],
    chordIndex: 0,
    chordT: 0,
    muted: false,
    started: false,
    targetGain: 0.5,
  };

  function ensure() {
    if (sound.ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      sound.ctx = ctx;
      sound.master = ctx.createGain();
      sound.master.gain.value = 0;
      sound.master.connect(ctx.destination);
      // The pad: three soft oscillators through one low, warm filter.
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.4;
      sound.padGain = ctx.createGain();
      sound.padGain.gain.value = 0.5;
      sound.padGain.connect(filter);
      filter.connect(sound.master);
      sound.oscillators = CHORDS[0].map((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = i === 2 ? 4 : -3;
        osc.connect(sound.padGain);
        osc.start();
        return osc;
      });
      // Night air: looped noise, very low, through its own slow filter.
      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02; // brown-ish, soft at the edges
        data[i] = last * 3.2;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.value = 320;
      sound.noiseGain = ctx.createGain();
      sound.noiseGain.gain.value = 0.05;
      noise.connect(noiseFilter);
      noiseFilter.connect(sound.noiseGain);
      sound.noiseGain.connect(sound.master);
      noise.start();
      return true;
    } catch {
      sound.ctx = null;
      return false;
    }
  }

  // Call from a real gesture (a click or a key): browsers ask for one.
  sound.start = function start() {
    if (sound.started) return;
    if (!ensure()) return;
    sound.started = true;
    try {
      if (sound.ctx.state === 'suspended') sound.ctx.resume();
      sound.master.gain.setTargetAtTime(sound.muted ? 0 : sound.targetGain, sound.ctx.currentTime, 2.5);
    } catch {
      // Silent is a fine way to wind down, too.
    }
  };

  // The session's quiet, 1.0 at the start down to QUIET_FLOOR: the pad and
  // the night air fade together, over seconds, never in a step.
  sound.setQuiet = function setQuiet(level) {
    sound.targetGain = 0.5 * level;
    if (!sound.ctx || !sound.started) return;
    try {
      sound.master.gain.setTargetAtTime(sound.muted ? 0 : sound.targetGain, sound.ctx.currentTime, 2.5);
    } catch {
      // ignore
    }
  };

  sound.setMuted = function setMuted(muted) {
    sound.muted = muted;
    if (!sound.ctx || !sound.started) return;
    try {
      sound.master.gain.setTargetAtTime(muted ? 0 : sound.targetGain, sound.ctx.currentTime, 0.8);
    } catch {
      // ignore
    }
  };

  // One low chime when a ring comes to rest: a sine that blooms and fades.
  sound.chime = function chime() {
    if (!sound.ctx || !sound.started || sound.muted) return;
    try {
      const t = sound.ctx.currentTime;
      const osc = sound.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 523.25;
      const gain = sound.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      osc.connect(gain);
      gain.connect(sound.master);
      osc.start(t);
      osc.stop(t + 3.4);
      const fifth = sound.ctx.createOscillator();
      fifth.type = 'sine';
      fifth.frequency.value = 783.99;
      const gain2 = sound.ctx.createGain();
      gain2.gain.setValueAtTime(0, t);
      gain2.gain.linearRampToValueAtTime(0.06, t + 0.05);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      fifth.connect(gain2);
      gain2.connect(sound.master);
      fifth.start(t);
      fifth.stop(t + 2.6);
    } catch {
      // ignore
    }
  };

  // Drift the pad to the next chord, one note at a time, over seconds.
  sound.step = function step(dt) {
    if (!sound.ctx || !sound.started) return;
    sound.chordT += dt;
    if (sound.chordT < CHORD_S) return;
    sound.chordT = 0;
    sound.chordIndex = (sound.chordIndex + 1) % CHORDS.length;
    try {
      const t = sound.ctx.currentTime;
      CHORDS[sound.chordIndex].forEach((freq, i) => {
        sound.oscillators[i].frequency.setTargetAtTime(freq, t, 3);
      });
    } catch {
      // ignore
    }
  };

  return sound;
}
