import { describe, expect, it } from 'vitest';
import { libraryOrder } from './util';

/** The Library's order: pinned first in pin order, then the latest played, then the rest as they came. */
describe('libraryOrder', () => {
  it('puts pins first, then the latest played, then the rest in their order', () => {
    const order = libraryOrder(['a', 'b', 'c', 'd', 'e'], ['d', 'b'], { e: 20, c: 10, b: 99 }, (k) => k);
    expect(order).toEqual(['d', 'b', 'e', 'c', 'a']);
  });
});
