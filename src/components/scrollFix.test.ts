import { describe, expect, it, vi } from 'vitest';
import { clampScroll, maxScrollY } from './scrollFix';

function fakePage(scrollHeight: number, innerHeight: number, scrollY: number) {
  const scrollTo = vi.fn();
  const doc = { documentElement: { scrollHeight }, body: { scrollHeight: 0 } } as unknown as Document;
  const win = { innerHeight, scrollY, scrollTo } as unknown as Window;
  return { doc, win, scrollTo };
}

describe('scroll fix', () => {
  it('works out how far the page can scroll', () => {
    const { doc, win } = fakePage(2000, 800, 0);
    expect(maxScrollY(doc, win)).toBe(1200);
    const short = fakePage(500, 800, 0);
    expect(maxScrollY(short.doc, short.win)).toBe(0);
  });

  it('pulls the page back when it is scrolled past the content', () => {
    const { doc, win, scrollTo } = fakePage(1000, 800, 700);
    expect(clampScroll(doc, win)).toBe(true);
    expect(scrollTo).toHaveBeenCalledWith(0, 200);
  });

  it('leaves a normal scroll position alone', () => {
    const { doc, win, scrollTo } = fakePage(1000, 800, 200);
    expect(clampScroll(doc, win)).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
