import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Furthest the page can scroll right now. */
export function maxScrollY(doc: Document = document, win: Window = window): number {
  const height = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0);
  return Math.max(0, height - win.innerHeight);
}

/** If the page is scrolled past its content (iOS keeps the old position after the keyboard
 * closes or the page gets shorter), bring it back to the real bottom. Returns true if it moved. */
export function clampScroll(doc: Document = document, win: Window = window): boolean {
  const max = maxScrollY(doc, win);
  if (win.scrollY > max + 1) {
    win.scrollTo(0, max);
    return true;
  }
  return false;
}

/** Start each new page at the top, and pull the page back when it is scrolled into empty space. */
export function useScrollFix() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => clampScroll());
    };
    // Wait until scrolling has settled so the iOS bounce at the bottom is left alone.
    let idle = 0;
    const onScroll = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(check, 250);
    };
    // focusout: the keyboard is closing. resize: the visible area changed.
    window.addEventListener('focusout', check);
    window.addEventListener('resize', check);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.visualViewport?.addEventListener('resize', check);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
    observer?.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(idle);
      window.removeEventListener('focusout', check);
      window.removeEventListener('resize', check);
      window.removeEventListener('scroll', onScroll);
      window.visualViewport?.removeEventListener('resize', check);
      observer?.disconnect();
    };
  }, []);
}
