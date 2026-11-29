import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** A missing brace silently swallows every rule after it in the bundle (it once hid the calendar and Train styles). */
function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n: string) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : [];
  });
}

describe('stylesheets', () => {
  const files = cssFiles('src');
  it('finds the app stylesheets', () => expect(files.length).toBeGreaterThan(5));
  it.each(files)('%s has balanced braces', (file) => {
    let depth = 0;
    for (const c of readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')) {
      if (c === '{') depth++;
      if (c === '}') depth--;
      expect(depth).toBeGreaterThanOrEqual(0);
    }
    expect(depth).toBe(0);
  });
});
