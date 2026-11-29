import { afterEach, describe, expect, it } from 'vitest';
import { ALARM_TONES, restTone, setRestTone, toneNotes } from './alarm';

afterEach(() => localStorage.clear());

describe('alarm sounds', () => {
  it('defaults to the original beeps', () => {
    expect(restTone()).toBe('beeps');
    expect(toneNotes('beeps').map((n) => n.freq)).toEqual([880, 1100, 1320]);
  });

  it('remembers the chosen sound and ignores unknown values', () => {
    setRestTone('bell');
    expect(restTone()).toBe('bell');
    localStorage.setItem('bbr-rest-tone', 'siren');
    expect(restTone()).toBe('beeps');
  });

  it('keeps every sound short and at a safe volume', () => {
    for (const { id } of ALARM_TONES) {
      const notes = toneNotes(id);
      expect(notes.length).toBeGreaterThan(0);
      expect(Math.max(...notes.map((n) => n.at + n.len))).toBeLessThanOrEqual(2.5);
      expect(Math.max(...notes.map((n) => n.vol))).toBeLessThanOrEqual(0.6);
    }
  });
});
