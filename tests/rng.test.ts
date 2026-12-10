import { describe, expect, it } from 'vitest';
import { FixedRng, SeededRng } from '../src/core/rng';

describe('SeededRng', () => {
  it('cùng seed cho cùng dãy', () => {
    const a = new SeededRng(42);
    const b = new SeededRng(42);
    for (let i = 0; i < 20; i++) expect(a.next()).toBe(b.next());
  });
  it('khác seed cho dãy khác', () => {
    expect(new SeededRng(1).next()).not.toBe(new SeededRng(2).next());
  });
  it('int(n) nằm trong [0, n)', () => {
    const r = new SeededRng(7);
    for (let i = 0; i < 500; i++) {
      const v = r.int(5);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(5);
    }
  });
});

describe('kiểm tham số', () => {
  it('int ném lỗi khi n không phải số nguyên dương', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity]) {
      expect(() => new SeededRng(1).int(bad)).toThrow();
      expect(() => new FixedRng([0.5]).int(bad)).toThrow();
    }
  });
  it('FixedRng ném lỗi khi có giá trị ngoài [0, 1)', () => {
    expect(() => new FixedRng([1])).toThrow();
    expect(() => new FixedRng([-0.1])).toThrow();
    expect(() => new FixedRng([0.5, NaN])).toThrow();
    expect(() => new FixedRng([0, 0.999])).not.toThrow();
  });
  it('phân phối nhẹ: int(100) < 70 xấp xỉ 70%', () => {
    const r = new SeededRng(12345);
    let hit = 0;
    for (let i = 0; i < 10000; i++) if (r.int(100) < 70) hit++;
    expect(hit / 10000).toBeGreaterThanOrEqual(0.67);
    expect(hit / 10000).toBeLessThanOrEqual(0.73);
  });
});

describe('FixedRng', () => {
  it('trả giá trị đã cho rồi lặp lại', () => {
    const r = new FixedRng([0, 0.5, 0.99]);
    expect([r.next(), r.next(), r.next(), r.next()]).toEqual([0, 0.5, 0.99, 0]);
  });
  it('int dùng giá trị đã cho', () => {
    const r = new FixedRng([0.5]);
    expect(r.int(4)).toBe(2);
  });
});
