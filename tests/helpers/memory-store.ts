import type { SaveStore, WriteResult } from '../../src/core/save/types';

/** SaveStore giả trong bộ nhớ. `failWrites` quyết định lần ghi nào thất bại. */
export class MemoryStore implements SaveStore {
  readonly data = new Map<string, string>();
  readonly writes: Array<{ key: string; json: string; ok: boolean }> = [];
  /** Số lần ghi tới sẽ thất bại (đếm xuống). */
  failNext = 0;
  /** Nếu khác null, `read` ném lỗi này. */
  readError: Error | null = null;
  /** Nếu có, chỉ ghi vào khóa này thất bại (vô hạn). */
  failKey: string | null = null;

  constructor(initial: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(initial)) this.data.set(k, v);
  }

  read(key: string): string | null {
    if (this.readError) throw this.readError;
    return this.data.get(key) ?? null;
  }

  write(key: string, json: string): WriteResult {
    if (this.failNext > 0 || this.failKey === key) {
      if (this.failNext > 0) this.failNext--;
      this.writes.push({ key, json, ok: false });
      return { ok: false, reason: 'Bộ nhớ đầy (giả lập).' };
    }
    this.data.set(key, json);
    this.writes.push({ key, json, ok: true });
    return { ok: true };
  }
}
