// Synthesized Web Audio API Esports Sound Engine (Zero external audio files)

window.RovDraft = window.RovDraft || {};

(function (ns) {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playSelect() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.065);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  function playBan() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // Deep sub impact
    const sub = c.createOscillator();
    const subGain = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    subGain.gain.setValueAtTime(0.3, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    sub.connect(subGain).connect(c.destination);
    sub.start(now);
    sub.stop(now + 0.32);

    // Metallic crunch
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.18);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  function playPick() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const freqs = [330, 440, 659.25]; // E4, A4, E5 heroic power chord
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      const t0 = now + idx * 0.03;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.08 : 0.11, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(gain).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  function playTick(urgent = false) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 980 : 660, now);
    gain.gain.setValueAtTime(urgent ? 0.09 : 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playComplete() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A major esports fanfare
    notes.forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  ns.AudioSFX = {
    playSelect,
    playBan,
    playPick,
    playTick,
    playComplete,
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; }
  };
})(window.RovDraft);
