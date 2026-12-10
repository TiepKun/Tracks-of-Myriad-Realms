import { describe, expect, it } from 'vitest';
import { LocalStorageSaveStore } from '../../src/platform/LocalStorageSaveStore';

function fakeStorage(throwOnSet?: Error) {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (throwOnSet) throw throwOnSet;
      m.set(k, v);
    },
  };
}

describe('LocalStorageSaveStore', () => {
  it('ghi rồi đọc lại', () => {
    const storage = fakeStorage();
    const st = new LocalStorageSaveStore(() => storage);
    expect(st.read('k')).toBeNull();
    expect(st.write('k', 'v')).toEqual({ ok: true });
    expect(st.read('k')).toBe('v');
  });
  it('quota và SecurityError trả ok:false, không ném', () => {
    const quota = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    const sec = Object.assign(new Error('no'), { name: 'SecurityError' });
    const r1 = new LocalStorageSaveStore(() => fakeStorage(quota)).write('k', 'v');
    const r2 = new LocalStorageSaveStore(() => fakeStorage(sec)).write('k', 'v');
    expect(r1.ok).toBe(false);
    expect(r2.ok).toBe(false);
  });
  it('truy cập storage tự ném thì write vẫn trả ok:false, read ném lên', () => {
    const st = new LocalStorageSaveStore(() => {
      throw new Error('SecurityError');
    });
    expect(st.write('k', 'v').ok).toBe(false);
    expect(() => st.read('k')).toThrow();
  });
});
