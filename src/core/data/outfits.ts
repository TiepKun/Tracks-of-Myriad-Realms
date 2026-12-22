// T-125. Trang phục của Nhà Chinh Phục (T-105 C "Đổi dáng"): ba bộ cho cả nam và nữ.
// Luật mở khóa là dữ liệu thuần, suy từ trạng thái có sẵn (cờ), không thêm danh sách "đã mở" vào bản lưu.
// Hình dáng nằm ở render (`render/hero-models.ts`); ở đây chỉ có ID, tên và điều kiện.

import { FLAG_VAO_HANG_RE_GAI } from './flags';

export type OutfitId = 'nguoi-lang-thang' | 'non-tan-rung' | 'trum-re-dem';

export const DEFAULT_OUTFIT: OutfitId = 'nguoi-lang-thang';

/** Cờ mở Trùm Rễ Đêm, đặt khi lần đầu vào Hang Rễ Gai (M6 §1). Hằng nằm ở `flags.ts`; xuất lại để import cũ không vỡ. */
export { FLAG_VAO_HANG_RE_GAI };

export type OutfitUnlock =
  | { kind: 'always' }
  /** Đã thuần hóa thành công ít nhất một pet (có cờ `tamed:<điểm gặp>`). */
  | { kind: 'tamed-any' }
  | { kind: 'flag'; flag: string };

export interface OutfitDef {
  id: OutfitId;
  name: string;
  /** Mô tả ngắn cho Tủ đồ. */
  desc: string;
  unlock: OutfitUnlock;
  /** Lý do hiện khi còn khóa. */
  lockedText: string;
}

export const OUTFITS: readonly OutfitDef[] = [
  { id: 'nguoi-lang-thang', name: 'Người Lang Thang', desc: 'Bộ khởi đầu của Nhà Chinh Phục.', unlock: { kind: 'always' }, lockedText: '' },
  {
    id: 'non-tan-rung', name: 'Nón Tán Rừng', desc: 'Nón lá nhọn và áo choàng lá, hợp Rừng Mưa Ngược.',
    unlock: { kind: 'tamed-any' }, lockedText: 'Mở khi thuần hóa pet đầu tiên',
  },
  {
    id: 'trum-re-dem', name: 'Trùm Rễ Đêm', desc: 'Mũ trùm tím đen viền sáng, hợp Hang Rễ Gai.',
    unlock: { kind: 'flag', flag: FLAG_VAO_HANG_RE_GAI }, lockedText: 'Mở ở Hang Rễ Gai',
  },
];

export const OUTFIT_IDS: readonly string[] = OUTFITS.map((o) => o.id);

export const isOutfitId = (v: unknown): v is OutfitId => typeof v === 'string' && OUTFIT_IDS.includes(v);

export function outfitDef(id: OutfitId): OutfitDef {
  return OUTFITS.find((o) => o.id === id) ?? (OUTFITS[0] as OutfitDef);
}

export function isOutfitUnlocked(id: OutfitId, flags: readonly string[]): boolean {
  const u = outfitDef(id).unlock;
  if (u.kind === 'always') return true;
  if (u.kind === 'flag') return flags.includes(u.flag);
  return flags.some((f) => f.startsWith('tamed:') && f.length > 6);
}
