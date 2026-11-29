import { BARS, PLATES, describePlates, platesFor } from './plates';

describe('platesFor', () => {
  it('loads 100 kg on a 20 kg bar as 25 + 15 each side', () => {
    const r = platesFor(100, 20, PLATES.metric);
    expect(r.exact).toBe(true);
    expect(r.load.perSide).toEqual([25, 15]);
    expect(r.load.total).toBe(100);
  });

  it('loads 225 lb on a 45 lb bar as two 45s each side', () => {
    const r = platesFor(225, 45, PLATES.imperial);
    expect(r.load.perSide).toEqual([45, 45]);
    expect(describePlates(r.load.perSide)).toBe('2 × 45');
  });

  it('handles small plates without floating noise', () => {
    const r = platesFor(62.5, 20, PLATES.metric);
    expect(r.exact).toBe(true);
    expect(r.load.perSide).toEqual([20, 1.25]);
    expect(r.load.total).toBe(62.5);
  });

  it('gives the closest loads either side when the target cannot be loaded', () => {
    const r = platesFor(101, 20, PLATES.metric);
    expect(r.exact).toBe(false);
    expect(r.load.total).toBe(100);
    expect(r.above?.total).toBe(102.5);
  });

  it('respects missing plate sizes', () => {
    const r = platesFor(100, 20, [20, 10, 5]);
    expect(r.load.perSide).toEqual([20, 20]);
    const odd = platesFor(70, 20, [20, 15]);
    // 25 per side cannot be made from 20s and 15s; 20 or 30 can.
    expect(odd.exact).toBe(false);
    expect(odd.load.total).toBe(60);
    expect(odd.above?.total).toBe(80);
  });

  it('finds combinations greedy loading would miss', () => {
    // 30 per side from 20s and 15s: 15 + 15, not 20 + nothing.
    const r = platesFor(80, 20, [20, 15]);
    expect(r.exact).toBe(true);
    expect(r.load.perSide).toEqual([15, 15]);
  });

  it('says when the target is lighter than the bar, and works with no bar', () => {
    expect(platesFor(15, 20, PLATES.metric).belowBar).toBe(true);
    expect(platesFor(20, 20, PLATES.metric)).toMatchObject({ exact: true, load: { perSide: [], total: 20 } });
    expect(platesFor(50, 0, PLATES.metric).load.perSide).toEqual([25]);
    expect(BARS.metric).toContain(0);
  });

  it('describes repeated plates', () => {
    expect(describePlates([])).toBe('No plates');
    expect(describePlates([25, 25, 10, 2.5])).toBe('2 × 25, 10, 2.5');
  });
});
