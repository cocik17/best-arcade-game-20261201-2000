// LUMEN DRIFT — procedural sound. Every effect is synthesised with WebAudio
// oscillators and filtered noise, and the bass loop is a tiny step sequencer.
// No audio files exist; nothing is loaded, and a missing AudioContext (or a
// browser that blocks it before a gesture) just means silence, never a crash.

const NOTES = [55, 55, 65.41, 49, 55, 55, 82.41, 73.42]; // A1 A1 C2 G1 A1 A1 E2 D2

/**
 * Create the sound engine. Call unlock() from a user gesture; until then
 * every call is a no-op so headless screenshot runs stay silent and safe.
 */
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let bassTimer = null;
  let bassStep = 0;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!context || !master || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    if (!context || !master || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function startBass() {
    if (bassTimer || !context) return;
    bassTimer = window.setInterval(() => {
      if (muted || !context) return;
      const freq = NOTES[bassStep % NOTES.length];
      bassStep += 1;
      tone(freq, 0.22, 'sawtooth', 0.055);
      tone(freq * 2, 0.1, 'square', 0.02);
    }, 190);
  }

  return {
    /** Call from a click/keypress: builds the context and starts the bass loop. */
    unlock() {
      if (!ensure()) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
      startBass();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    laser() {
      tone(880, 0.09, 'square', 0.12, 220);
    },
    explosion() {
      noise(0.35, 0.5, 900);
      tone(160, 0.3, 'sawtooth', 0.25, 40);
    },
    pickup(chain) {
      const base = 520 + Math.min(chain, 12) * 45;
      tone(base, 0.08, 'sine', 0.22);
      tone(base * 1.5, 0.1, 'sine', 0.16);
    },
    graze() {
      tone(1320, 0.06, 'sine', 0.14, 1760);
    },
    horn() {
      tone(220, 0.35, 'sawtooth', 0.2, 330);
      tone(277, 0.35, 'sawtooth', 0.16, 415);
    },
    hit() {
      noise(0.2, 0.4, 1400);
      tone(90, 0.25, 'sawtooth', 0.3, 45);
    },
    gameOver() {
      tone(392, 0.3, 'triangle', 0.25);
      window.setTimeout(() => tone(311, 0.3, 'triangle', 0.25), 280);
      window.setTimeout(() => tone(233, 0.7, 'triangle', 0.28), 560);
    },
  };
}
