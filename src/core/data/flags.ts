import { FLAG_D03, FLAG_MUON_DOI, FLAG_NANG_CAP_DAU, FLAG_NHAN_BO_DEN } from './npcs';

/** Cờ mở luồng mưa ngược ở Lối Rễ (T-058). */
export const FLAG_MO_LUONG_MUA = 'mo-luong-mua';

/** Cờ mà dữ liệu vùng được phép đọc (validateRegions kiểm). Cờ động `tamed:<id>` không nằm ở đây. */
export const KNOWN_FLAGS: readonly string[] = [
  FLAG_NHAN_BO_DEN, FLAG_D03, FLAG_MUON_DOI, FLAG_NANG_CAP_DAU, FLAG_MO_LUONG_MUA,
];

/** Cờ hợp lệ: cờ tĩnh trong KNOWN_FLAGS hoặc cờ động `tamed:<id>`. */
export const isKnownFlag = (flag: string): boolean => KNOWN_FLAGS.includes(flag) || (flag.startsWith('tamed:') && flag.length > 6);
