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
  get clientHeight(): number {
    return 100;
  }
  get scrollHeight(): number {
    return 100;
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
});
