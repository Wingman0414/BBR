import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { flushSync } from 'react-dom';

/** How long a press on a card header must last before it picks the card up. */
export const HOLD_MS = 350;
/** Moving further than this before the hold ends means the person is scrolling. */
const SLOP_PX = 8;
/** Distance from the top or bottom of the screen where the page scrolls while dragging. */
const EDGE_PX = 80;
const DROP_MS = 150;

/** Returns a copy of xs with the item at `from` moved to `to`. */
export function moveItem<T>(xs: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= xs.length || to < 0 || to >= xs.length) return [...xs];
  const copy = [...xs];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item!);
  return copy;
}

/** Where the dragged item lands: the number of other items whose middle sits above the dragged item's middle. */
export function dropIndex(from: number, center: number, tops: readonly number[], heights: readonly number[]): number {
  let to = 0;
  for (let j = 0; j < tops.length; j++) {
    if (j !== from && tops[j]! + heights[j]! / 2 < center) to++;
  }
  return to;
}

interface Pending {
  index: number;
  pointerId: number;
  x: number;
  y: number;
  timer: number;
}

interface Active {
  from: number;
  to: number;
  grab: number;
  clientY: number;
  tops: number[];
  heights: number[];
  gap: number;
  raf: number;
}

const INTERACTIVE = 'button, input, textarea, select, [contenteditable="true"]';

/**
 * Press-and-hold drag reordering for a vertical list (touch and mouse), plus arrow keys on the handle.
 *
 * Put `listRef` on the list, `data-reorder-item` on each item, spread `holdProps(i)` on the part that can be
 * held (a card header) and `handleProps(i, label)` on a grip button, which picks the card up at once.
 * While a card is held, the list gets the `reordering` class, which the CSS uses to fold cards to their headers.
 * `keys` names the items in their current order, so the drop can wait for the new order to arrive.
 */
export function useDragReorder(keys: readonly string[], onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [settling, setSettling] = useState<{ expected: string; to: number; anchor: number } | null>(null);
  const pending = useRef<Pending | null>(null);
  const active = useRef<Active | null>(null);
  const anchor = useRef<{ to: number; top: number } | null>(null);
  const focusAfter = useRef<number | null>(null);
  const onMoveRef = useRef(onMove);
  const signature = keys.join('\u0000');

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const items = useCallback(
    () => Array.from(listRef.current?.querySelectorAll<HTMLElement>(':scope > [data-reorder-item]') ?? []),
    [],
  );

  const layout = useCallback(() => {
    const a = active.current;
    if (!a) return;
    const els = items();
    const top = a.clientY + window.scrollY - a.grab;
    const h = a.heights[a.from]!;
    const to = dropIndex(a.from, top + h / 2, a.tops, a.heights);
    a.to = to;
    const shift = h + a.gap;
    els.forEach((el, j) => {
      if (j === a.from) {
        el.style.transform = `translateY(${top - a.tops[j]!}px)`;
        return;
      }
      const t = j > a.from && j <= to ? -shift : j < a.from && j >= to ? shift : 0;
      el.style.transform = t ? `translateY(${t}px)` : '';
    });
  }, [items]);

  const clearStyles = useCallback(() => {
    items().forEach((el) => {
      el.style.transform = '';
      el.style.transition = '';
    });
  }, [items]);

  const stopListening = useRef<() => void>(() => {});

  const finish = useCallback(() => {
    stopListening.current();
    const a = active.current;
    active.current = null;
    if (!a) return;
    cancelAnimationFrame(a.raf);
    const els = items();
    const el = els[a.from];
    const { from, to } = a;
    // Glide the card into its slot, then commit the new order.
    const slot = to > from ? a.tops[to]! + a.heights[to]! - a.heights[from]! : a.tops[to]!;
    if (el) {
      el.style.transition = `transform ${DROP_MS}ms ease-out`;
      el.style.transform = `translateY(${slot - a.tops[from]!}px)`;
    }
    const anchorTop = slot - window.scrollY;
    window.setTimeout(() => {
      if (from === to) {
        clearStyles();
        anchor.current = { to, top: anchorTop };
        setDragging(null);
        return;
      }
      setSettling({ expected: moveItem(keys, from, to).join('\u0000'), to, anchor: anchorTop });
      onMoveRef.current(from, to);
    }, DROP_MS);
  }, [items, clearStyles, keys]);

  // The new order may arrive later (saved to the device first), so the cards stay put until it does.
  useLayoutEffect(() => {
    if (!settling) return;
    const done = () => {
      clearStyles();
      anchor.current = { to: settling.to, top: settling.anchor };
      setSettling(null);
      setDragging(null);
    };
    if (signature === settling.expected) {
      done();
      return;
    }
    const t = window.setTimeout(done, 1500);
    return () => window.clearTimeout(t);
  }, [settling, signature, clearStyles]);

  // Once the cards unfold, keep the moved card where the person let go of it.
  useLayoutEffect(() => {
    if (dragging !== null || !anchor.current) return;
    const { to, top } = anchor.current;
    anchor.current = null;
    const el = items()[to];
    if (el) window.scrollBy(0, el.getBoundingClientRect().top - top);
  }, [dragging, items]);

  useLayoutEffect(() => {
    if (focusAfter.current === null) return;
    const i = focusAfter.current;
    focusAfter.current = null;
    items()[i]?.querySelector<HTMLElement>('[data-reorder-handle]')?.focus();
  }, [signature, items]);

  const activate = useCallback(
    (index: number, clientY: number) => {
      const before = items()[index]?.getBoundingClientRect().top;
      if (before === undefined) return;
      flushSync(() => setDragging(index));
      let els = items();
      // Folding the cards moves things around; scroll so the held card stays under the finger.
      window.scrollBy(0, els[index]!.getBoundingClientRect().top - before);
      els = items();
      const rects = els.map((el) => el.getBoundingClientRect());
      const r = rects[index]!;
      active.current = {
        from: index,
        to: index,
        grab: Math.min(Math.max(clientY - r.top, 0), r.height),
        clientY,
        tops: rects.map((x) => x.top + window.scrollY),
        heights: rects.map((x) => x.height),
        gap: parseFloat(getComputedStyle(listRef.current!).rowGap) || 0,
        raf: 0,
      };
      navigator.vibrate?.(10);
      const tick = () => {
        const a = active.current;
        if (!a) return;
        const vh = window.innerHeight;
        const speed = a.clientY < EDGE_PX ? -(EDGE_PX - a.clientY) / 4 : a.clientY > vh - EDGE_PX ? (a.clientY - (vh - EDGE_PX)) / 4 : 0;
        if (speed) {
          window.scrollBy(0, speed);
          layout();
        }
        a.raf = requestAnimationFrame(tick);
      };
      layout();
      active.current.raf = requestAnimationFrame(tick);
    },
    [items, layout],
  );

  const start = useCallback(
    (index: number, e: ReactPointerEvent, immediate: boolean) => {
      if (e.button !== 0 || active.current || pending.current || settling) return;
      if (!immediate && (e.target as HTMLElement).closest(INTERACTIVE)) return;
      const pointerId = e.pointerId;
      let suppressClick = false;

      const onPointerMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const p = pending.current;
        if (p && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > SLOP_PX) {
          cleanup();
          return;
        }
        const a = active.current;
        if (a) {
          ev.preventDefault();
          a.clientY = ev.clientY;
          layout();
        }
      };
      const onPointerUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (active.current) {
          suppressClick = true;
          finish();
        } else cleanup();
      };
      // Stop the page scrolling under a held card on phones.
      const onTouchMove = (ev: TouchEvent) => {
        if (active.current && ev.cancelable) ev.preventDefault();
      };
      const onContextMenu = (ev: Event) => {
        if (pending.current || active.current) ev.preventDefault();
      };
      // Links and pictures in the header would otherwise start the browser's own drag and cancel ours.
      const onDragStart = (ev: Event) => ev.preventDefault();
      const onClick = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      const cleanup = () => {
        if (pending.current) window.clearTimeout(pending.current.timer);
        pending.current = null;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('contextmenu', onContextMenu);
        window.removeEventListener('dragstart', onDragStart);
        if (suppressClick) {
          // A drag that ends over a link must not follow it.
          window.addEventListener('click', onClick, { capture: true, once: true });
          window.setTimeout(() => window.removeEventListener('click', onClick, { capture: true }), 300);
        }
        stopListening.current = () => {};
      };
      stopListening.current = cleanup;
      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('contextmenu', onContextMenu);
      window.addEventListener('dragstart', onDragStart);

      if (immediate) {
        e.preventDefault();
        activate(index, e.clientY);
        return;
      }
      const clientY = e.clientY;
      pending.current = {
        index,
        pointerId,
        x: e.clientX,
        y: clientY,
        timer: window.setTimeout(() => {
          const p = pending.current;
          pending.current = null;
          if (p) activate(p.index, p.y);
        }, HOLD_MS),
      };
    },
    [activate, finish, layout, settling],
  );

  useEffect(() => () => {
    stopListening.current();
    if (active.current) cancelAnimationFrame(active.current.raf);
  }, []);

  const holdProps = (index: number) => ({
    onPointerDown: (e: ReactPointerEvent) => start(index, e, false),
  });

  const handleProps = (index: number, label: string) => ({
    type: 'button' as const,
    'data-reorder-handle': '',
    'aria-label': `Reorder ${label}. Hold and drag, or use the arrow keys.`,
    title: 'Hold and drag to reorder',
    onPointerDown: (e: ReactPointerEvent) => start(index, e, true),
    onKeyDown: (e: KeyboardEvent) => {
      const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : -1;
      if (to < 0 || to >= keys.length) return;
      e.preventDefault();
      focusAfter.current = to;
      onMoveRef.current(index, to);
    },
  });

  return { listRef, dragging, holdProps, handleProps };
}
