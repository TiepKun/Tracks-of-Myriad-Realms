import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGame } from '../../src/core/save/load';
import { BACKUP2_KEY, BACKUP_KEY, SAVE_KEY } from '../../src/core/save/types';
import { MemoryStore } from '../helpers/memory-store';

const fixture = (name: string): string => readFileSync(join(__dirname, '..', 'fixtures', 'saves', name), 'utf8');
const A = '{ day la ban hong A';
const B = fixture('v1-thieu-truong.json'); // hợp lệ nhưng cần sửa
const C = fixture('v1-hp-am-va-pet-la.json'); // hợp lệ nhưng cần sửa

describe('xoay vòng .bak và .bak.2', () => {
  it('BACKUP2_KEY đúng tên', () => {
    expect(BACKUP2_KEY).toBe('dcvg.save.bak.2');
  });

  it('chưa có .bak: chỉ ghi .bak', () => {
    const store = new MemoryStore({ [SAVE_KEY]: A });
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: true });
    expect(store.data.get(BACKUP_KEY)).toBe(A);
    expect(store.data.has(BACKUP2_KEY)).toBe(false);
  });

  it('kịch bản reviewer: A hỏng, bắt đầu mới ghi B, nạp B cần sửa → .bak = B, .bak.2 = A', () => {
    const store = new MemoryStore({ [SAVE_KEY]: A });
    loadGame(store);
    expect(store.data.get(BACKUP_KEY)).toBe(A);
    store.data.set(SAVE_KEY, B); // người chơi bắt đầu mới rồi game ghi B
    const r = loadGame(store);
    expect(r.kind).toBe('da-nap');
    expect(store.data.get(BACKUP_KEY)).toBe(B);
    expect(store.data.get(BACKUP2_KEY)).toBe(A);
  });

  it('bản dự phòng trùng nội dung: không đụng .bak.2', () => {
    const store = new MemoryStore({ [SAVE_KEY]: B, [BACKUP_KEY]: B, [BACKUP2_KEY]: 'cu' });
    loadGame(store);
    expect(store.data.get(BACKUP_KEY)).toBe(B);
    expect(store.data.get(BACKUP2_KEY)).toBe('cu');
  });

  it('lần thứ ba: .bak.2 bị đè bằng .bak cũ', () => {
    const store = new MemoryStore({ [SAVE_KEY]: A });
    loadGame(store);
    store.data.set(SAVE_KEY, B);
    loadGame(store);
    store.data.set(SAVE_KEY, C);
    loadGame(store);
    expect(store.data.get(BACKUP_KEY)).toBe(C);
    expect(store.data.get(BACKUP2_KEY)).toBe(B);
  });

  it('thứ tự ghi: .bak.2 trước, .bak sau', () => {
    const store = new MemoryStore({ [SAVE_KEY]: B, [BACKUP_KEY]: A });
    loadGame(store);
    expect(store.writes.map((w) => w.key)).toEqual([BACKUP2_KEY, BACKUP_KEY]);
  });

  it('không chép được .bak.2: không nạp, .bak cũ còn nguyên', () => {
    const store = new MemoryStore({ [SAVE_KEY]: B, [BACKUP_KEY]: A });
    store.failKey = BACKUP2_KEY;
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: false });
    expect(store.data.get(BACKUP_KEY)).toBe(A);
  });

  it('chép .bak.2 xong mà ghi .bak lỗi: không nạp, A vẫn còn ở .bak', () => {
    const store = new MemoryStore({ [SAVE_KEY]: B, [BACKUP_KEY]: A });
    store.failKey = BACKUP_KEY;
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: false });
    expect(store.data.get(BACKUP_KEY)).toBe(A);
    expect(store.data.get(BACKUP2_KEY)).toBe(A);
  });

  it('không đọc được .bak hiện có: không nạp, không ghi gì', () => {
    class Store extends MemoryStore {
      override read(key: string): string | null {
        if (key === BACKUP_KEY) throw new Error('bị chặn');
        return super.read(key);
      }
    }
    const store = new Store({ [SAVE_KEY]: B, [BACKUP_KEY]: A });
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: false });
    expect(store.writes).toEqual([]);
  });

  it('bản hỏng cũng xoay vòng và không chép được thì canStartNew = false', () => {
    const store = new MemoryStore({ [SAVE_KEY]: A, [BACKUP_KEY]: B });
    store.failKey = BACKUP2_KEY;
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: false });
  });
});
