import { dropIndex, moveItem } from './useDragReorder';

describe('moveItem', () => {
  it('moves an item down and up', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });
  it('leaves the list alone for the same or an out-of-range index', () => {
    const xs = ['a', 'b'];
    expect(moveItem(xs, 1, 1)).toEqual(xs);
    expect(moveItem(xs, 0, 5)).toEqual(xs);
    expect(moveItem(xs, 0, 1)).not.toBe(xs);
  });
});

describe('dropIndex', () => {
  // Three cards 100px tall, 10px apart: middles at 50, 160, 270.
  const tops = [0, 110, 220];
  const heights = [100, 100, 100];
  it('stays put until the dragged card passes a neighbour middle', () => {
    expect(dropIndex(0, 150, tops, heights)).toBe(0);
    expect(dropIndex(0, 170, tops, heights)).toBe(1);
    expect(dropIndex(0, 400, tops, heights)).toBe(2);
  });
  it('moves up past earlier cards', () => {
    expect(dropIndex(2, 100, tops, heights)).toBe(1);
    expect(dropIndex(2, -20, tops, heights)).toBe(0);
  });
});
