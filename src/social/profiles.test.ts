import { normalizeUsername, profileErrors, validUsername } from './profiles';

describe('profile rules', () => {
  it('normalizes and validates usernames', () => {
    expect(normalizeUsername('  @Alex_Lifts ')).toBe('alex_lifts');
    expect(validUsername('alex_lifts')).toBe(true);
    expect(validUsername('al')).toBe(false);
    expect(validUsername('alex lifts')).toBe(false);
    expect(validUsername('a'.repeat(21))).toBe(false);
  });
  it('checks display name and bio length', () => {
    expect(profileErrors({ username: 'alex', displayName: 'Alex', bio: '' })).toEqual([]);
    expect(profileErrors({ username: 'alex', displayName: '  ', bio: '' })).toHaveLength(1);
    expect(profileErrors({ username: 'alex', displayName: 'Alex', bio: 'x'.repeat(161) })).toHaveLength(1);
  });
});
