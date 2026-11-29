import { formatHeight, formatVolume, formatWeight, kgToLb, kgToWeightInput, lbToKg, waterSteps, weightInputToKg } from './units';

describe('units', () => {
  it('converts weight both ways', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 2);
    expect(lbToKg(kgToLb(82.4))).toBeCloseTo(82.4, 6);
    expect(weightInputToKg(200, 'imperial')).toBeCloseTo(90.718, 2);
    expect(weightInputToKg(80, 'metric')).toBe(80);
    expect(kgToWeightInput(90.7185, 'imperial')).toBe(200);
  });
  it('formats with units written out', () => {
    expect(formatWeight(82.44, 'metric')).toBe('82.4 kg');
    expect(formatWeight(82.44, 'imperial')).toBe('181.7 lb');
    expect(formatHeight(180, 'imperial')).toBe('5 ft 11 in');
    expect(formatHeight(180, 'metric')).toBe('180 cm');
    expect(formatVolume(1500, 'metric')).toBe('1.5 L');
    expect(formatVolume(250, 'metric')).toBe('250 ml');
    expect(formatVolume(1000, 'imperial')).toBe('34 fl oz');
  });
});

describe('waterSteps', () => {
  it('uses ml in metric and fl oz in imperial, stored as ml', () => {
    expect(waterSteps('metric').map((w) => w.label)).toEqual(['250 ml', '500 ml', '750 ml']);
    expect(waterSteps('imperial')).toEqual([{ ml: 237, label: '8 fl oz' }, { ml: 473, label: '16 fl oz' }, { ml: 710, label: '24 fl oz' }]);
  });
});
