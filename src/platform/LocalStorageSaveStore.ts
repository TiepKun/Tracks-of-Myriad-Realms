import type { SaveStore, WriteResult } from '../core/save/types';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * SaveStore trên localStorage. `write` bắt lỗi quota/SecurityError và trả `{ ok: false }`.
 * `read` để lỗi truyền lên (SecurityError...) cho `loadGame` xử lý, vì "không đọc được"
 * khác với "chưa có bản lưu".
 * `getStorage` được gọi mỗi lần (truy cập `window.localStorage` tự nó cũng có thể ném).
 */
export class LocalStorageSaveStore implements SaveStore {
  constructor(private readonly getStorage: () => StorageLike = () => window.localStorage) {}

  read(key: string): string | null {
    return this.getStorage().getItem(key);
  }

  write(key: string, json: string): WriteResult {
    try {
      this.getStorage().setItem(key, json);
      return { ok: true };
    } catch (e) {
      const name = e instanceof Error ? e.name : '';
      const reason =
        name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
          ? 'Bộ nhớ trình duyệt đã đầy.'
          : name === 'SecurityError'
            ? 'Trình duyệt chặn ghi bộ nhớ (chế độ riêng tư hoặc bị tắt).'
            : `Không ghi được bản lưu: ${e instanceof Error ? e.message : String(e)}`;
      return { ok: false, reason };
    }
  }
}
