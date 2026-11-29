/**
 * The in-app rest alarm: three rising beeps and a buzz when rest ends while BBR is open.
 * iPhone only plays sound from an audio context that was started by a tap, so primeAlarm()
 * runs on every set tick and the same context is reused when rest ends. Vibration is not
 * available in Safari on iPhone; Android and other browsers buzz.
 */
const SOUND_KEY = 'bbr-rest-sound';

type Ctx = AudioContext;
let ctx: Ctx | null = null;

export const restSoundOn = (): boolean => localStorage.getItem(SOUND_KEY) !== '0';
export const setRestSound = (on: boolean) => localStorage.setItem(SOUND_KEY, on ? '1' : '0');

function audio(): Ctx | null {
  if (ctx) return ctx;
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  try {
    ctx = new C();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from a tap: unlocks sound for later, when rest ends without a tap. */
export function primeAlarm(): void {
  if (!restSoundOn()) return;
  const c = audio();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    // A silent blip finishes the unlock on older iOS versions.
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* not supported */
  }
}

/** Plays the alarm. Both parts are best-effort. */
export function playRestAlarm(): void {
  try {
    navigator.vibrate?.([300, 120, 300, 120, 300]);
  } catch {
    /* not supported */
  }
  if (!restSoundOn()) return;
  const c = audio();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    const start = c.currentTime + 0.02;
    [0, 0.42, 0.84].forEach((offset, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'square';
      osc.frequency.value = 880 + i * 220;
      const t = start + offset;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.setValueAtTime(0.25, t + 0.26);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  } catch {
    /* not supported */
  }
}
