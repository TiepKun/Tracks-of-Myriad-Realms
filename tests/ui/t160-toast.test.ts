import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// T-160: toast xếp trong một hộp chung; hết hạn thì gỡ, hộp trống thì bỏ. Không có jsdom nên dùng DOM giả tối thiểu.

class FakeEl {
  className = '';
  textContent = '';
  parentNode: FakeEl | null = null;
  children: FakeEl[] = [];
  append(c: FakeEl): void {
    c.parentNode = this;
    this.children.push(c);
  }
  get firstElementChild(): FakeEl | null {
    return this.children[0] ?? null;
  }
  dataset: Record<string, string> = {};
  static clientH = 10000;
  get clientHeight(): number {
    return FakeEl.clientH;
  }
  get scrollHeight(): number {
    return this.children.length * 100;
  }
  remove(): void {
    const p = this.parentNode;
    if (p) p.children = p.children.filter((x) => x !== this);
    this.parentNode = null;
  }
}

describe('showToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeEl.clientH = 10000;
    vi.stubGlobal('document', { createElement: () => new FakeEl() });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('hai toast cùng lúc nằm cùng một hộp, cái mới ở dưới; hết hạn thì dồn lên; hết cả thì bỏ hộp', async () => {
    const { showToast } = await import('../../src/ui/Toast');
    const root = new FakeEl();
    showToast(root as unknown as HTMLElement, 'một', 4000);
    showToast(root as unknown as HTMLElement, 'hai', 9000);
    expect(root.children).toHaveLength(1);
    const stack = root.children[0]!;
    expect(stack.className).toBe('dc-toasts');
    expect(stack.children.map((c) => c.textContent)).toEqual(['một', 'hai']);
    vi.advanceTimersByTime(4001);
    expect(stack.children.map((c) => c.textContent)).toEqual(['hai']);
    vi.advanceTimersByTime(5000);
    expect(root.children).toHaveLength(0);
    showToast(root as unknown as HTMLElement, 'ba', 1000);
    expect(root.children).toHaveLength(1);
    expect(root.children[0]!.children.map((c) => c.textContent)).toEqual(['ba']);
  });

  it('đầy 3 toast thì gỡ cái hết hạn sớm nhất, cái mới không bị cắt', async () => {
    const { showToast } = await import('../../src/ui/Toast');
    const root = new FakeEl();
    for (const t of ['a', 'b', 'c', 'd']) showToast(root as unknown as HTMLElement, t, 5000);
    expect(root.children[0]!.children.map((c) => c.textContent)).toEqual(['b', 'c', 'd']);
  });

  it('đầy thì không gỡ toast sống lâu nhất: lời cứu 16,5 s + ba toast 4 s', async () => {
    const { showToast } = await import('../../src/ui/Toast');
    const root = new FakeEl();
    const r = root as unknown as HTMLElement;
    showToast(r, 'lời cứu', 16500);
    for (const t of ['x', 'y', 'z']) showToast(r, t, 4000);
    expect(root.children[0]!.children.map((c) => c.textContent)).toContain('lời cứu');
    expect(root.children[0]!.children).toHaveLength(3);
  });

  it('toast trùng chữ không nhân bản, chỉ gia hạn', async () => {
    const { showToast } = await import('../../src/ui/Toast');
    const root = new FakeEl();
    const r = root as unknown as HTMLElement;
    showToast(r, 'từ chối', 4000);
    vi.advanceTimersByTime(3000);
    showToast(r, 'từ chối', 4000);
    expect(root.children[0]!.children).toHaveLength(1);
    vi.advanceTimersByTime(2000); // 5 s: bản cũ lẽ ra hết hạn lúc 4 s
    expect(root.children[0]!.children).toHaveLength(1);
    vi.advanceTimersByTime(2100);
    expect(root.children).toHaveLength(0);
  });

  it('gia hạn trùng chữ không rút ngắn deadline cũ', async () => {
    const { showToast } = await import('../../src/ui/Toast');
    const root = new FakeEl();
    const r = root as unknown as HTMLElement;
    showToast(r, 'lâu', 10000);
    vi.advanceTimersByTime(1000);
    showToast(r, 'lâu', 1000); // now+1000 = 2000 < 10000: giữ 10000
    vi.advanceTimersByTime(8500); // t = 9,5 s
    expect(root.children[0]!.children).toHaveLength(1);
    vi.advanceTimersByTime(600);
    expect(root.children).toHaveLength(0);
  });

  describe('gỡ theo chiều cao hộp', () => {
    const texts = (root: FakeEl) => root.children[0]!.children.map((c) => c.textContent);

    it('toast mới nhất luôn còn', async () => {
      const { showToast } = await import('../../src/ui/Toast');
      FakeEl.clientH = 250;
      const root = new FakeEl();
      const r = root as unknown as HTMLElement;
      showToast(r, 'a', 4000);
      showToast(r, 'b', 5000);
      showToast(r, 'c', 1000); // hết hạn sớm nhất nhưng là cái mới nhất
      expect(texts(root)).toContain('c');
      expect(texts(root)).toEqual(['b', 'c']);
    });

    it('gỡ cái có deadline sớm nhất, lời cứu 16,5 s vẫn còn', async () => {
      const { showToast } = await import('../../src/ui/Toast');
      FakeEl.clientH = 250;
      const root = new FakeEl();
      const r = root as unknown as HTMLElement;
      showToast(r, 'lời cứu', 16500);
      showToast(r, 'x', 4000);
      showToast(r, 'y', 4000);
      expect(texts(root)).toEqual(['lời cứu', 'y']);
    });

    it('vòng lặp dừng ở một toast dù vẫn tràn', async () => {
      const { showToast } = await import('../../src/ui/Toast');
      FakeEl.clientH = 50;
      const root = new FakeEl();
      const r = root as unknown as HTMLElement;
      showToast(r, 'a', 4000);
      showToast(r, 'b', 4000);
      showToast(r, 'c', 4000);
      expect(texts(root)).toEqual(['c']);
    });
  });
});
