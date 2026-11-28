import { clock, distFromDisplay, distToDisplay, formatSet, parseClock } from './weights';
import { parseReps, repsText } from '../screens/train/SetTable';

describe('time fields', () => {
  it('formats and parses minutes and seconds', () => {
    expect(clock(600)).toBe('10:00');
    expect(clock(3725)).toBe('1:02:05');
    expect(parseClock('10:00', 'sec')).toBe(600);
    expect(parseClock('1:02:05', 'sec')).toBe(3725);
    expect(parseClock('45', 'sec')).toBe(45);
    expect(parseClock('10', 'min')).toBe(600);
    expect(parseClock('1:', 'sec')).toBeUndefined();
    expect(parseClock('', 'sec')).toBeUndefined();
  });
});

describe('distance', () => {
  it('converts miles and kilometres', () => {
    expect(distToDisplay(distFromDisplay(0.5, 'imperial'), 'imperial')).toBe(0.5);
    expect(distFromDisplay(5, 'metric')).toBe(5000);
    expect(formatSet({ distanceM: distFromDisplay(0.5, 'imperial'), durationSec: 600 }, 'distance', 'imperial')).toBe('0.5 mi in 10:00');
  });
});

describe('reps field', () => {
  it('accepts a number or a range', () => {
    expect(parseReps('10')).toEqual({ repsMin: 10, repsMax: 10 });
    expect(parseReps('8-12')).toEqual({ repsMin: 8, repsMax: 12 });
    expect(parseReps('8-')).toEqual({ repsMin: 8, repsMax: 8 }); // mid-typing
    expect(parseReps('abc')).toBeNull();
    expect(repsText(8, 12)).toBe('8-12');
    expect(repsText(10, 10)).toBe('10');
  });
});
