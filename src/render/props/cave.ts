import type { BufferGeometry } from 'three';
import { P } from '../palette';
import { PartBuilder } from './geo';

// T-137. Khối tạm cho Hang Rễ Gai: Khe Gai, Đài Lửa Tinh, gai chặn cửa phòng. Chỉ để chơi được; T-138 thay bằng
// mô hình và màu theo T-093 B (đã chọn). Tạm dùng các tông tối, tím xám có sẵn trong bảng A, gom ở đây để thay một chỗ.

/** Màu tạm của hang (lấy từ bảng A). */
export const CAVE = {
  gaiSang: P.daToi,
  gaiGiua: P.vienDa,
  gaiToi: P.vienNam,
  nenSang: P.vienDa,
  nenToi: P.muc,
  nenPad: P.daToi,
  nenPadAlt: P.daGiua,
  vien: P.vien,
} as const;

/** Cụm gai tinh thể tím: `n` gai chĩa lên, xòe theo hình quạt, rộng khoảng `w` mét. */
export function thornCluster(w: number, n = 7): BufferGeometry {
  const b = new PartBuilder();
  for (let k = 0; k < n; k++) {
    const t = n === 1 ? 0 : k / (n - 1) - 0.5;
    const h = 1.6 + 1.1 * Math.cos(t * Math.PI) + (k % 2) * 0.35;
    const color = k % 3 === 0 ? CAVE.gaiSang : k % 3 === 1 ? CAVE.gaiGiua : CAVE.gaiToi;
    b.cyl(0, 0.32, h, 5, color, { x: t * w, y: h / 2, z: (k % 2 ? 0.25 : -0.2), rz: -t * 0.6 });
  }
  b.box(w + 0.6, 0.25, 1.1, CAVE.vien, { y: 0.12 });
  return b.build();
}

/** Đài Lửa Tinh (tạm): bệ đá hai tầng, bát đá. */
export function brazierBase(): BufferGeometry {
  const b = new PartBuilder();
  b.cyl(0.75, 0.9, 0.3, 8, P.daToi, { y: 0.15 });
  b.cyl(0.32, 0.42, 0.75, 8, P.daGiua, { y: 0.67 });
  b.cyl(0.65, 0.35, 0.3, 8, P.daSang, { y: 1.18 });
  for (let k = 0; k < 4; k++) b.box(0.12, 0.12, 0.12, P.vienDa, { x: Math.cos((k * Math.PI) / 2) * 0.55, y: 1.36, z: Math.sin((k * Math.PI) / 2) * 0.55 });
  return b.build();
}

/** Lửa tinh trên bát (hiện khi Đài đã thắp). */
export function brazierFlame(): BufferGeometry {
  const b = new PartBuilder();
  b.octa(0.34, P.den, { y: 1.75, sy: 1.6 });
  b.cyl(0, 0.22, 0.5, 6, P.aoCam, { y: 1.62 });
  return b.build();
}

/** Than nguội trong bát (Đài chưa thắp). */
export function brazierCold(): BufferGeometry {
  return new PartBuilder().dodeca(0.28, CAVE.gaiToi, { y: 1.42, sy: 0.6 }).build();
}
