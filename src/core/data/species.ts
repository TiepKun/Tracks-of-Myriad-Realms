import type { SpeciesId } from '../ids';
import type { SpeciesDef } from './types';

// modelId tạm `tam-<id>` cho tới khi PM chọn asset; tamingId `thuan-<id>`.
export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  'nam-o': {
    id: 'nam-o', name: 'Nấm Ô', hpByLevel: [30, 36], basicPower: 6, skillId: 'tan-che',
    fieldAbilityId: 'che-mua', modelId: 'tam-nam-o', tamingId: 'thuan-nam-o', element: 'mam',
  },
  'oc-bac-thang': {
    id: 'oc-bac-thang', name: 'Ốc Bậc Thang', hpByLevel: [38, 44], basicPower: 7, skillId: 'vo-xoan',
    fieldAbilityId: 'dung-bac', modelId: 'tam-oc-bac-thang', tamingId: 'thuan-oc-bac-thang', element: 'da',
  },
  'cu-la-ban': {
    id: 'cu-la-ban', name: 'Cú La Bàn', hpByLevel: [36, 42], basicPower: 8, skillId: 'kim-xoay',
    fieldAbilityId: 'chi-cong', modelId: 'tam-cu-la-ban', tamingId: 'thuan-cu-la-ban', element: 'di-tinh',
  },
  'bo-den': {
    id: 'bo-den', name: 'Bọ Đèn', hpByLevel: [32], basicPower: 7, skillId: 'tia-den',
    fieldAbilityId: 'soi-dau', modelId: 'tam-bo-den', element: 'hon',
  },
  // T-134 (M6 §3.7). Chỉ làm địch trong Hang Rễ Gai: không kỹ năng pet, không thuần hóa. modelId tạm.
  'loi-gai': {
    id: 'loi-gai', name: 'Lõi Gai', hpByLevel: [24], basicPower: 0, modelId: 'tam-loi-gai',
  },
  'me-re-nguoc': {
    id: 'me-re-nguoc', name: 'Mẹ Rễ Ngược', hpByLevel: [120], basicPower: 0, modelId: 'tam-me-re-nguoc', element: 'da',
  },
};

/** Bảng HP theo cấp để truyền vào validateSave (`ctx.species`). */
export function speciesHpTable(): Record<SpeciesId, { hpByLevel: readonly number[] }> {
  const out: Record<SpeciesId, { hpByLevel: readonly number[] }> = {};
  for (const [id, def] of Object.entries(SPECIES)) out[id] = { hpByLevel: def.hpByLevel };
  return out;
}
