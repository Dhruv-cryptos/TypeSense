// Tiny Web Audio click synth — no assets, ~0 latency, created lazily.
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function playKey(kind: 'ok' | 'error' | 'done'): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  const [freq, dur, vol] = kind === 'ok' ? [1800, 0.025, 0.035] : kind === 'error' ? [220, 0.07, 0.06] : [880, 0.25, 0.06];
  osc.type = kind === 'error' ? 'square' : 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (kind === 'done') osc.frequency.exponentialRampToValueAtTime(1320, t + 0.15);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.01);
}
