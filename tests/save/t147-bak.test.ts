import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGame } from '../../src/core/save/load';
import { serialize, toSave } from '../../src/core/save/serialize';
import { BACKUP2_KEY, BACKUP_KEY, LATEST_VERSION, SAVE_KEY } from '../../src/core/save/types';
import { createInitialState } from '../../src/core/state/initial';
import { SPECIES } from '../fixtures/species';
import { MemoryStore } from '../helpers/memory-store';

// T-147 · sửa theo review T-135: G5 (bản gốc phiên bản cũ chép .bak khi di trú), G7 (toSave dùng LATEST_VERSION).

const fixture = (name: string): string => readFileSync(join(__dirname, '..', 'fixtures', 'saves', name), 'utf8');
const ctx = { species: SPECIES };

describe('T-147 G5 · di trú lên phiên bản mới chép bản gốc sang .bak, không báo sửa', () => {
  it('v1 hợp lệ: .bak = bản gốc v1, repaired rỗng, khóa chính không đổi', () => {
    const v1 = fixture('v1-hop-le.json');
    const store = new MemoryStore({ [SAVE_KEY]: v1 });
    const r = loadGame(store, ctx);
    expect(r).toMatchObject({ kind: 'da-nap', repaired: [] });
    expect(store.data.get(BACKUP_KEY)).toBe(v1);
    expect(store.data.get(SAVE_KEY)).toBe(v1);
    expect(store.writes.map((w) => w.key)).toEqual([BACKUP_KEY]);
  });

  it('v1 cần sửa: vẫn chỉ chép .bak một lần, repaired có nội dung', () => {
    const raw = fixture('v1-thieu-truong.json');
    const store = new MemoryStore({ [SAVE_KEY]: raw });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind === 'da-nap') expect(r.repaired.length).toBeGreaterThan(0);
    expect(store.writes.map((w) => w.key)).toEqual([BACKUP_KEY]);
  });

  it('v1 mà .bak đã trùng nội dung: không ghi gì; .bak khác thì xoay vòng sang .bak.2', () => {
    const v1 = fixture('v1-hop-le.json');
    const same = new MemoryStore({ [SAVE_KEY]: v1, [BACKUP_KEY]: v1 });
    expect(loadGame(same, ctx).kind).toBe('da-nap');
    expect(same.writes).toEqual([]);
    const other = new MemoryStore({ [SAVE_KEY]: v1, [BACKUP_KEY]: 'cu' });
    expect(loadGame(other, ctx).kind).toBe('da-nap');
    expect(other.data.get(BACKUP2_KEY)).toBe('cu');
    expect(other.data.get(BACKUP_KEY)).toBe(v1);
  });

  it('v1 mà không chép được .bak: không nạp, không cho bắt đầu mới (không mất bản gốc ở lần ghi sau)', () => {
    const store = new MemoryStore({ [SAVE_KEY]: fixture('v1-hop-le.json') });
    store.failKey = BACKUP_KEY;
    const r = loadGame(store, ctx);
    expect(r).toMatchObject({ kind: 'loi', canStartNew: false });
    if (r.kind === 'loi') expect(r.reason).toContain('nâng phiên bản');
  });

  it('bản lưu đã ở LATEST_VERSION và hợp lệ: không .bak, không ghi', () => {
    const store = new MemoryStore({ [SAVE_KEY]: serialize(toSave(createInitialState(), '2026-12-23T00:00:00.000Z')) });
    expect(loadGame(store, ctx)).toMatchObject({ kind: 'da-nap', repaired: [] });
    expect(store.writes).toEqual([]);
  });
});

describe('T-147 G7 · toSave ghi LATEST_VERSION', () => {
  it('version của bản ghi là LATEST_VERSION', () => {
    expect(toSave(createInitialState(), 's').version).toBe(LATEST_VERSION);
  });
});
