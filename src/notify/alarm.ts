/**
 * The in-app rest alarm: a short sound (six to choose from) and a buzz when rest ends while BBR is open.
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
  // iPhone can leave a context 'interrupted' or 'closed' after a call, Siri or the screen locking. A
  // closed one can't come back, so start a fresh one.
  if (ctx && ctx.state === 'closed') ctx = null;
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
    if (c.state !== 'running') void c.resume();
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

export type AlarmTone = 'beeps' | 'chime' | 'bell' | 'whistle' | 'digital' | 'pulse';

/** The alarm sounds. All are made by the app from plain tones, so there are no sound files or licences. */
export const ALARM_TONES: { id: AlarmTone; label: string; sub: string }[] = [
  { id: 'beeps', label: 'Beeps', sub: 'Three rising beeps (the original)' },
  { id: 'chime', label: 'Chime', sub: 'Two soft, bright notes' },
  { id: 'bell', label: 'Bell', sub: 'One deep ring that fades' },
  { id: 'whistle', label: 'Whistle', sub: 'Two quick coach whistles' },
  { id: 'digital', label: 'Digital', sub: 'Sports watch double beeps' },
  { id: 'pulse', label: 'Pulse', sub: 'Low, punchy thumps' },
];

const TONE_KEY = 'bbr-rest-tone';
export const restTone = (): AlarmTone => {
  const v = localStorage.getItem(TONE_KEY);
  return ALARM_TONES.some((t) => t.id === v) ? (v as AlarmTone) : 'beeps';
};
export const setRestTone = (tone: AlarmTone) => localStorage.setItem(TONE_KEY, tone);

interface Note {
  at: number; // seconds after start
  len: number; // seconds
  freq: number;
  to?: number; // slide to this pitch
  wave: OscillatorType;
  vol: number;
  /** 'flat' holds then cuts; 'ring' fades out like a bell. */
  shape: 'flat' | 'ring';
}

/** The notes for each sound. Exported for tests. */
export function toneNotes(tone: AlarmTone): Note[] {
  switch (tone) {
    case 'chime':
      return [
        { at: 0, len: 0.9, freq: 1318.5, wave: 'sine', vol: 0.35, shape: 'ring' },
        { at: 0.28, len: 1.2, freq: 1046.5, wave: 'sine', vol: 0.35, shape: 'ring' },
      ];
    case 'bell':
      return [
        { at: 0, len: 2.2, freq: 440, wave: 'sine', vol: 0.4, shape: 'ring' },
        { at: 0, len: 1.4, freq: 1108, wave: 'sine', vol: 0.12, shape: 'ring' },
        { at: 0, len: 0.8, freq: 1760, wave: 'sine', vol: 0.06, shape: 'ring' },
      ];
    case 'whistle':
      return [
        { at: 0, len: 0.22, freq: 1800, to: 2600, wave: 'sine', vol: 0.3, shape: 'flat' },
        { at: 0.32, len: 0.45, freq: 1800, to: 2700, wave: 'sine', vol: 0.3, shape: 'flat' },
      ];
    case 'digital':
      return [0, 0.5, 1.0].flatMap((t) => [
        { at: t, len: 0.08, freq: 2000, wave: 'square' as const, vol: 0.18, shape: 'flat' as const },
        { at: t + 0.14, len: 0.08, freq: 2000, wave: 'square' as const, vol: 0.18, shape: 'flat' as const },
      ]);
    case 'pulse':
      return [0, 0.3, 0.6, 1.1].map((t) => ({ at: t, len: 0.22, freq: 110, to: 70, wave: 'triangle' as const, vol: 0.6, shape: 'ring' as const }));
    case 'beeps':
    default:
      return [0, 0.42, 0.84].map((t, i) => ({ at: t, len: 0.32, freq: 880 + i * 220, wave: 'square' as const, vol: 0.25, shape: 'flat' as const }));
  }
}

/** Plays the alarm (in the chosen sound, or the one given to preview it). Both parts are best-effort. */
export function playRestAlarm(tone: AlarmTone = restTone()): void {
  try {
    navigator.vibrate?.([300, 120, 300, 120, 300]);
  } catch {
    /* not supported */
  }
  if (!restSoundOn()) return;
  const c = audio();
  if (!c) return;
  try {
    if (c.state !== 'running') void c.resume();
    const start = c.currentTime + 0.02;
    for (const n of toneNotes(tone)) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = n.wave;
      const t = start + n.at;
      osc.frequency.setValueAtTime(n.freq, t);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t + n.len);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(n.vol, t + 0.01);
      if (n.shape === 'flat') gain.gain.setValueAtTime(n.vol, t + n.len - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.len);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + n.len + 0.02);
    }
  } catch {
    /* not supported */
  }
}
