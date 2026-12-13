import { LATEST_VERSION, type SaveLatest } from './types';

export type MigrateResult =
  | { ok: true; save: SaveLatest }
  | { ok: false; reason: string; kind: 'hong' | 'phien-ban-moi' };

type Raw = Record<string, unknown>;
/** Bước `vN → vN+1`. Khóa là N. Thêm phiên bản mới = thêm một dòng vào MIGRATION_STEPS và nâng LATEST_VERSION. */
export type MigrationSteps = Record<number, (raw: Raw) => Raw>;

export const MIGRATION_STEPS: MigrationSteps = {
  // v1 → v2 (T-136): thêm tiến trình hang, rỗng. `validateSave` không báo sửa vì `dungeons: {}` là hợp lệ.
  1: (raw) => ({ ...raw, dungeons: {} }),
};

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Tách ra để test khung chuỗi bước với `latest`/`steps` giả. Kết quả chưa kiểm nội dung: phải qua `validateSave`. */
export function migrateWith(raw: unknown, latest: number, steps: MigrationSteps): MigrateResult {
  if (!isRecord(raw)) return { ok: false, kind: 'hong', reason: 'Bản lưu không phải một đối tượng hợp lệ.' };
  const v = raw.version;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    return { ok: false, kind: 'hong', reason: 'Bản lưu thiếu hoặc sai số phiên bản.' };
  }
  if (v > latest) {
    return {
      ok: false,
      kind: 'phien-ban-moi',
      reason: `Bản lưu thuộc phiên bản ${v}, mới hơn game này (${latest}). Hãy cập nhật game; bản lưu được giữ nguyên.`,
    };
  }
  let cur: Raw = raw;
  for (let n = v; n < latest; n++) {
    const step = steps[n];
    if (!step) return { ok: false, kind: 'hong', reason: `Không có bước chuyển bản lưu từ v${n} lên v${n + 1}.` };
    try {
      cur = { ...step(cur), version: n + 1 };
    } catch {
      return { ok: false, kind: 'hong', reason: `Bước chuyển bản lưu v${n} lên v${n + 1} thất bại.` };
    }
  }
  return { ok: true, save: cur as unknown as SaveLatest };
}

export function migrate(raw: unknown): MigrateResult {
  return migrateWith(raw, LATEST_VERSION, MIGRATION_STEPS);
}
