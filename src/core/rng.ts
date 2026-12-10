// Ngẫu nhiên có seed. Luật chỉ dùng Rng truyền vào, không dùng Math.random.
export interface Rng {
  /** Số thực trong [0, 1). */
  next(): number;
  /** Số nguyên trong [0, n). */
  int(n: number): number;
}

function intFrom(rng: Rng, n: number): number {
  if (!Number.isInteger(n) || n <= 0) throw new Error(`int(n) cần n nguyên dương, nhận ${n}`);
  return Math.floor(rng.next() * n);
}

/** mulberry32: nhỏ, nhanh, đủ cho game. */
export class SeededRng implements Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number): number {
    return intFrom(this, n);
  }
}

/** Rng cho test: trả lần lượt các giá trị next() đã cho, hết thì lặp lại từ đầu. */
export class FixedRng implements Rng {
  private i = 0;
  constructor(private readonly values: readonly number[]) {
    if (values.length === 0) throw new Error('FixedRng cần ít nhất một giá trị');
    for (const v of values) {
      if (!(v >= 0 && v < 1)) throw new Error(`FixedRng: giá trị ${v} ngoài [0, 1)`);
    }
  }
  next(): number {
    const v = this.values[this.i % this.values.length] as number;
    this.i++;
    return v;
  }
  int(n: number): number {
    return intFrom(this, n);
  }
}
