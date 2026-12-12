import { describe, expect, it } from 'vitest';
import { stillFromSearch } from '../../src/render/still';

describe('T-115 cờ still', () => {
  it('chỉ bật khi có cả e2e=1 và still=1', () => {
    expect(stillFromSearch('?e2e=1&still=1')).toBe(true);
    expect(stillFromSearch('?still=1')).toBe(false);
    expect(stillFromSearch('?e2e=1')).toBe(false);
    expect(stillFromSearch('')).toBe(false);
  });
});
