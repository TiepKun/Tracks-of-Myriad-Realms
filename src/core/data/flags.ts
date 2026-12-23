import { FLAG_D03, FLAG_GAP_NHAN_O_TRAM, FLAG_MUON_DOI, FLAG_NANG_CAP_DAU, FLAG_NHAN_BO_DEN } from './npcs';

export { FLAG_GAP_NHAN_O_TRAM };

/** Cờ mở luồng mưa ngược ở Lối Rễ (T-058). */
export const FLAG_MO_LUONG_MUA = 'mo-luong-mua';

/** Cờ Chỉ Cổng đã dùng ở Đài Quan Sát (T-081): cổng Biển Treo đã lộ. */
export const FLAG_CHI_CONG_XONG = 'chi-cong-xong';

/** Cờ Dựng Bậc đã dùng ở Gờ Đá của Bãi Đá Chỉ Phương (T-128): bậc đá còn đó, lên được gờ. */
export const FLAG_BAC_BAI_DA = 'bac:bai-da-go';

/** Cờ Dựng Bậc ở Gờ Đá phụ của Thềm Rễ, Hang Rễ Gai (T-137): lên được gờ, nhặt Hạt Mưa. */
export const FLAG_BAC_THEM_RE = 'bac:hrg-them-re';

/**
 * Cờ đã cứu Nhạn ở Lòng Rễ (M6 §5). T-140: đặt trong móc `afterBossDefeated` cùng kết quả với `bossDefeated` (khai ở
 * `DungeonDef.rescue`); bản lưu cũ đã thắng boss mà thiếu cờ thì `loadGame` bù. Có cờ thì Nhạn đứng ở Trạm Giao Giới.
 */
export const FLAG_NHAN_DUOC_CUU = 'nhan-duoc-cuu';

/** Cờ lần đầu vào Hang Rễ Gai (M6 §1): mở bộ Trùm Rễ Đêm (T-125). `outfits.ts` xuất lại hằng này. */
export const FLAG_VAO_HANG_RE_GAI = 'vao-hang-re-gai';

/** Cờ mà dữ liệu vùng được phép đọc (validateRegions kiểm). Cờ động `tamed:<id>` không nằm ở đây. */
export const KNOWN_FLAGS: readonly string[] = [
  FLAG_NHAN_BO_DEN, FLAG_D03, FLAG_MUON_DOI, FLAG_NANG_CAP_DAU, FLAG_MO_LUONG_MUA, FLAG_CHI_CONG_XONG, FLAG_BAC_BAI_DA,
  FLAG_NHAN_DUOC_CUU, FLAG_VAO_HANG_RE_GAI, FLAG_BAC_THEM_RE, FLAG_GAP_NHAN_O_TRAM,
];

/** Cờ hợp lệ: cờ tĩnh trong KNOWN_FLAGS hoặc cờ động `tamed:<id>`. */
export const isKnownFlag = (flag: string): boolean => KNOWN_FLAGS.includes(flag) || (flag.startsWith('tamed:') && flag.length > 6);
