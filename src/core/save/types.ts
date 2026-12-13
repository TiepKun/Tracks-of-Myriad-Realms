import type { PersistentState } from '../state/types';

// Hợp đồng: docs/ARCHITECTURE.md mục 4 và 7.
export const LATEST_VERSION = 2;
export const SAVE_KEY = 'dcvg.save';
export const BACKUP_KEY = 'dcvg.save.bak';
/** Bản dự phòng đời trước: khi `.bak` bị thay bằng nội dung khác, bản cũ được chép sang đây. */
export const BACKUP2_KEY = 'dcvg.save.bak.2';

/** V1 (đóng băng): chưa có `dungeons`. Chỉ mô tả kiểu bản lưu cũ; code đọc luôn đi qua `migrate`. */
export type SaveV1 = { version: 1; savedAt: string } & Omit<PersistentState, 'dungeons'>;
export type SaveV2 = { version: 2; savedAt: string } & PersistentState;
export type SaveLatest = SaveV2;

export type WriteResult = { ok: true } | { ok: false; reason: string };

/**
 * Cổng lưu trữ (port), đồng bộ. `platform/` hiện thực.
 * `read` trả null khi khóa chưa có; lỗi đọc thật (bị chặn, hỏng bộ nhớ) thì ném, để
 * `loadGame` phân biệt được "chưa có bản lưu" với "không đọc được" và không ghi đè nhầm.
 */
export interface SaveStore {
  read(key: string): string | null;
  write(key: string, json: string): WriteResult;
}
