import { changeText, cmToInput, fitSize, formatLength, inputToCm, summarize } from './body';

describe('measurements', () => {
  it('converts and formats lengths', () => {
    expect(formatLength(81.3, 'metric')).toBe('81.3 cm');
    expect(formatLength(81.3, 'imperial')).toBe('32 in');
    expect(inputToCm(32, 'imperial')).toBeCloseTo(81.28);
    expect(cmToInput(100, 'imperial')).toBe(39.4);
    expect(changeText(-1.25, 'metric')).toBe('−1.3 cm');
    expect(changeText(0.02, 'metric')).toBe('no change');
  });

  it('summarizes the latest value and changes per site', () => {
    const s = summarize([
      { day: '2026-10-01', site: 'waist', cm: 90 },
      { day: '2026-10-20', site: 'waist', cm: 88.5 },
      { day: '2026-11-28', site: 'waist', cm: 86 },
      { day: '2026-11-28', site: 'arm', cm: 38 },
    ]);
    expect(s.map((x) => x.site)).toEqual(['waist', 'arm']);
    expect(s[0]).toMatchObject({ sinceFirst: -4, since4Weeks: -2.5, count: 3 });
    expect(s[1]).toMatchObject({ sinceFirst: null, since4Weeks: null });
  });
});

describe('photos', () => {
  it('fits inside a box without upscaling', () => {
    expect(fitSize(4032, 3024, 1600)).toEqual({ w: 1600, h: 1200 });
    expect(fitSize(3024, 4032, 360)).toEqual({ w: 270, h: 360 });
    expect(fitSize(800, 600, 1600)).toEqual({ w: 800, h: 600 });
  });
});
