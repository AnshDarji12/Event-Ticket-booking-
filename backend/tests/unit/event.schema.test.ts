import { describe, expect, it } from 'vitest';
import { searchQuerySchema } from '../../src/schemas/event.schema';

describe('searchQuerySchema', () => {
  it('rejects reversed price ranges but accepts equal bounds', () => {
    expect(searchQuerySchema.safeParse({ minPrice: '100', maxPrice: '99.99' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ minPrice: '75.5', maxPrice: '75.5' }).success).toBe(true);
  });
});
