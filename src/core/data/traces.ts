import type { EncounterId, SpeciesId } from '../ids';

// Dữ liệu cuộc săn của Đài Dò Vết (T-078). Hợp đồng: docs/ARCHITECTURE.md mục 4 và 5.

/** Một manh mối của dấu mờ. `anchorId` là id vật `clue` trong vùng của điểm gặp (T-079 đặt vào Bãi Đá Chỉ Phương). */
export interface HuntClueDef {
  id: string;
  anchorId: string;
}

/** Một cuộc săn: quay ra dấu vết của loài này. `id` cũng là `TraceState.id`. Vùng của manh mối = vùng của `encounterId`. */
export interface HuntDef {
  id: string;
  speciesId: SpeciesId;
  encounterId: EncounterId;
  /** Manh mối phải xem đủ khi dấu mờ. Dấu rõ không dùng. */
  clues: HuntClueDef[];
}

/** Vé trừ mỗi lần quay. */
export const TRACE_TICKET_ITEM = 've-do-vet';
export const TRACE_TICKET_COST = 1;
/** `rng.int(100) < TRACE_MO_PCT` → dấu mờ; còn lại dấu rõ. UI hiển thị 70/30 từ đây. */
export const TRACE_MO_PCT = 70;
export const TRACE_RO_PCT = 100 - TRACE_MO_PCT;

// Thứ tự khóa là thứ tự nhắm: vé đầu luôn nhắm cuộc săn đầu tiên chưa có dấu vết (Cú La Bàn).
export const HUNTS: Record<string, HuntDef> = {
  'san-cu-la-ban': {
    id: 'san-cu-la-ban',
    speciesId: 'cu-la-ban',
    encounterId: 'gap-cu-la-ban',
    clues: [
      { id: 'cu-manh-moi-1', anchorId: 'cu-manh-moi-1' },
      { id: 'cu-manh-moi-2', anchorId: 'cu-manh-moi-2' },
    ],
  },
};
