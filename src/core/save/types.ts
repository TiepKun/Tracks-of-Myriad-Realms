import type { PersistentState } from '../state/types';

// Hợp đồng: docs/ARCHITECTURE.md mục 4 và 7.
export const LATEST_VERSION = 1;
export const SAVE_KEY = 'dcvg.save';
export const BACKUP_KEY = 'dcvg.save.bak';

export type SaveV1 = { version: 1; savedAt: string } & PersistentState;
export type SaveLatest = SaveV1;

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
