let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastClickAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) return null;

  if (!audioCtx) {
    try {
      audioCtx = new AudioCtor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  // Short 15ms dry white noise burst for the mechanical piezo click feel
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.015));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.22));
  }
  noiseBuffer = buffer;
  return buffer;
}

/**
 * Unlocks Web Audio on a user gesture (required by iOS Safari).
 */
export function unlockIpodAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // Ignore autoplay errors on locked devices
    });
  }
  try {
    getNoiseBuffer(ctx);
  } catch {
    // Ignore buffer creation issues
  }
}

/**
 * Synthesizes a classic iPod click-wheel "カリッ" sound.
 */
export function playIpodClick(kind: 'tick' | 'confirm' = 'tick'): void {
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  // Throttle slightly so fast wheel spins sound crisp without clipping
  if (kind === 'tick' && nowMs - lastClickAt < 26) return;
  lastClickAt = nowMs;

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(kind === 'confirm' ? 10 : 4);
    } catch {
      // Ignore vibrate restrictions
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const t = ctx.currentTime;

  try {
    // 1. Dry filtered noise transient (the crisp "カリ" snap)
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kind === 'confirm' ? 3600 : 3100, t);
    filter.Q.setValueAtTime(2.8, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(kind === 'confirm' ? 0.24 : 0.2, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.011);

    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.014);

    // 2. Tiny resonant wood/plastic body blip
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const startFreq = kind === 'confirm' ? 2100 : 1750;
    const endFreq = kind === 'confirm' ? 880 : 620;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.009);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(kind === 'confirm' ? 0.14 : 0.11, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.01);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.012);
  } catch {
    // Ignore transient audio playback errors
  }
}
