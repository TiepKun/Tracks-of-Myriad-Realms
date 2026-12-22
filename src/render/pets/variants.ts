import type { PetParts } from './PetModel';
import { PAL } from './PetModel';
import type { SpeciesBuilder } from './species';

// T-138. Biến thể địch của Hang Rễ Gai theo sheet T-093 B "Rễ Đen Tương Phản Cao":
// Nhiễm Gai = đổi bảng màu mô hình T-111 sang tím đen/hồng tinh thể + phần gai; mọi địch hang có viền sáng
// (inverted hull) để không chìm nền tối. Chỉ hiển thị.

/** Bảng đổi màu loài thường -> Nhiễm Gai (hex của b-bang-mau.json). Màu viền tối, hồng nhạt không đổi. */
export const NG_TINT: Readonly<Record<number, number>> = {
  [PAL.coral]: 0xbc1688,
  [PAL.coralDark]: 0x821662,
  [PAL.coralLight]: 0xff63d8,
  [PAL.cream]: 0xbda9cd,
  [PAL.mint]: 0x62417c,
  [PAL.mintDark]: 0x43305c,
  [PAL.mintLight]: 0x8955a3,
  [PAL.yellow]: 0xff902a,
  [PAL.rain]: 0xffb3f2,
};
export const ngTint = (c: number): number => NG_TINT[c] ?? c;

/** Màu viền sáng (chữ/viền sáng của sheet B). */
export const RIM_COLOR = 0xf9eff9;
const THORN = 0xf821b6;
const THORN_LIGHT = 0xffb3f2;

/** Loài có mô hình riêng đã mang màu hang: không đổi màu hay gắn gai, chỉ thêm viền sáng. */
export const INTRINSIC = new Set(['loi-gai', 'me-re-nguoc']);

/** Gai tinh thể hồng trên tán Nấm Ô / lưng Bọ Đèn. */
export function addThorns(p: PetParts, speciesId: string): void {
  p.tint = null; // màu gai là màu tuyệt đối của bảng, không đi qua bảng đổi màu
  if (speciesId === 'nam-o') {
    // Tán ở y 0,3, dome bán kính 0,36 cao 0,6: gai mọc dọc mặt tán.
    const spots: Array<[number, number, number]> = [[0, 0.02, 0.11], [0.19, 0.0, 0.07], [-0.19, 0.0, 0.1], [0.07, -0.19, 0.1], [-0.1, 0.18, 0.08]];
    for (const [x, z, h] of spots) {
      const y = 0.3 + 0.02 + 0.6 * Math.sqrt(Math.max(0, 0.36 * 0.36 - x * x - z * z));
      const c = p.cone(h > 0.09 ? THORN : THORN_LIGHT, 0.045, 0.16 + h, x, y + 0.04, z, 5);
      c.rotation.set(z * 1.5, 0, -x * 1.5);
    }
  } else if (speciesId === 'bo-den') {
    for (const [x, z] of [[-0.09, 0.1], [0.09, 0.0], [-0.09, -0.12], [0.09, -0.2]] as const) {
      const c = p.cone(z > -0.1 ? THORN : THORN_LIGHT, 0.04, 0.17, x, 0.4, z, 5);
      c.rotation.x = -0.25;
    }
  }
}

/**
 * Bọc bộ dựng của một loài cho biến thể địch hang. `thuong` giữ nguyên. `nhiem-gai`: đổi màu, gắn gai, gộp mesh
 * (một lượt vẽ cho cả thân), viền sáng. Loài riêng (INTRINSIC) tự gộp mesh; ở đây chỉ thêm viền sáng.
 */
export function wrapVariant(base: SpeciesBuilder, speciesId: string, variant: string): SpeciesBuilder {
  if (variant === 'thuong') return base;
  return (p, bob) => {
    const own = INTRINSIC.has(speciesId);
    if (!own && variant === 'nhiem-gai') p.tint = ngTint;
    const pose = base(p, bob);
    if (!own) {
      addThorns(p, speciesId);
      // Địch đứng yên trong trận: gộp cả thân (kể cả nhóm tán/râu) thành một mesh; pose không còn xoay các nhóm đó.
      p.mergeUnits([]);
    }
    p.tint = null;
    p.rimShell(RIM_COLOR);
    return pose;
  };
}
