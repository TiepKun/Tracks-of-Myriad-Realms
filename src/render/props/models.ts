import { BufferGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { P } from '../palette';
import { PartBuilder } from './geo';

// T-110. Đạo cụ low-poly theo docs/art/proposals/T-106-moi-truong-pixel/a-ghi-chu.md. Mỗi hàm trả một BufferGeometry
// (một mesh, một vật liệu toon dùng màu theo đỉnh). Đơn vị mét, đáy ở y = 0, hướng "mặt trước" là +z.

const PI = Math.PI;

/** Khối chóp cụt bốn mặt (mái): nửa cạnh đáy `hb`, nửa cạnh đỉnh `ht` theo hai trục. */
function frustum(hbx: number, hbz: number, htx: number, htz: number, h: number): BufferGeometry {
  const k = Math.SQRT2;
  const g = new CylinderGeometry(1, 1, h, 4, 1);
  g.rotateY(PI / 4);
  // Bốn đỉnh trên (y > 0) co về ht, bốn đỉnh dưới giữ hb; nửa cạnh đơn vị = 1/k.
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    const x = pos.getX(i) * k;
    const z = pos.getZ(i) * k;
    pos.setXYZ(i, x * (top ? htx : hbx), pos.getY(i), z * (top ? htz : hbz));
  }
  pos.needsUpdate = true;
  return g;
}

/** Cây: trụ 6 cạnh, rễ nổi, ba tán đa diện ép dẹt. Cao khoảng 3,6 m. */
export function tree(): BufferGeometry {
  const b = new PartBuilder();
  b.cyl(0.2, 0.3, 1.7, 6, P.goGiua, { y: 0.85 });
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.4;
    b.box(0.55, 0.2, 0.2, P.goToi, { x: Math.cos(a) * 0.3, y: 0.1, z: Math.sin(a) * 0.3, ry: -a });
  }
  b.dodeca(1.2, P.coGiua, { y: 2.45, sy: 0.82 });
  b.dodeca(0.9, P.coGiua, { x: 0.8, y: 2.05, z: 0.3, sy: 0.8 });
  b.dodeca(0.85, P.coSang, { x: -0.65, y: 2.75, z: -0.25, sy: 0.8 });
  return b.build();
}

function mushroom(seg: number, withSpots: boolean): BufferGeometry {
  const b = new PartBuilder();
  b.cyl(0.14, 0.2, 0.5, 6, P.kem, { y: 0.25 });
  b.cyl(0.19, 0.2, 0.06, 6, P.vienNam, { y: 0.06 }); // gốc sẫm
  b.dome(0.58, seg, P.tanGiua, { y: 0.42, sy: 0.8 });
  b.cyl(0.46, 0.5, 0.07, seg, P.vienNam, { y: 0.42 }); // mép dưới tán
  if (withSpots) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3;
      const d = k === 4 ? 0 : 0.34;
      const y = 0.42 + 0.8 * Math.sqrt(Math.max(0, 0.58 * 0.58 - d * d));
      b.box(0.11, 0.07, 0.11, P.kem, { x: Math.cos(a) * d, y: y - 0.02, z: Math.sin(a) * d });
    }
  }
  return b.build();
}
export const mushroomBig = (): BufferGeometry => mushroom(10, true);
export const mushroomSmall = (): BufferGeometry => mushroom(6, false);

/** Đá lớn: khối 12 mặt cắt đáy, đường kính khoảng 2 m. */
export function rockBig(): BufferGeometry {
  const b = new PartBuilder();
  b.dodeca(1, P.daGiua, { y: 0.28, sy: 0.62, sx: 1.05 });
  b.dodeca(0.5, P.daToi, { x: 0.95, y: 0.1, z: 0.45, sy: 0.6 });
  b.dodeca(0.34, P.daToi, { x: -0.8, y: 0.06, z: 0.7, sy: 0.6 });
  return b.build();
}
export const rockSmall = (): BufferGeometry => new PartBuilder().octa(0.3, P.daGiua, { y: 0.1, sy: 0.55, sx: 1.2 }).build();

/** Búi cỏ nhỏ (ba lá) và búi có hoa. */
export function tuft(flower: boolean): BufferGeometry {
  const b = new PartBuilder();
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1;
    b.cyl(0, 0.05, 0.34, 4, P.coToi, { x: Math.cos(a) * 0.07, y: 0.17, z: Math.sin(a) * 0.07, rz: Math.cos(a) * 0.35, rx: Math.sin(a) * 0.35 });
  }
  if (flower) b.box(0.1, 0.1, 0.1, P.kem, { y: 0.36 });
  return b.build();
}

/** Một đoạn hàng rào dài 1,5 m dọc trục x: 3 cọc, 4 thanh ngang. */
export function fenceSegment(): BufferGeometry {
  const b = new PartBuilder();
  for (const x of [-0.7, 0, 0.7]) {
    b.box(0.14, 0.95, 0.14, P.goGiua, { x, y: 0.475 });
    b.box(0.17, 0.07, 0.17, P.goSang, { x, y: 0.97 });
  }
  for (const y of [0.35, 0.7]) {
    for (const z of [-0.09, 0.09]) b.box(1.5, 0.08, 0.05, P.goSang, { y, z });
  }
  return b.build();
}

/** Đèn lồng treo trên cột gỗ; tay đòn hướng +x. */
export function lantern(): BufferGeometry {
  const b = new PartBuilder();
  b.cyl(0.2, 0.26, 0.22, 6, P.daSang, { y: 0.11 });
  b.box(0.13, 2.3, 0.13, P.goGiua, { y: 1.3 });
  b.box(0.85, 0.12, 0.12, P.goGiua, { x: 0.4, y: 2.35 });
  b.box(0.3, 0.07, 0.3, P.goToi, { x: 0.78, y: 2.1 });
  b.sphere(0.22, 8, P.den, { x: 0.78, y: 1.88, sy: 1.2 });
  b.cyl(0, 0.08, 0.22, 6, P.aoCam, { x: 0.78, y: 1.52 });
  return b.build();
}

/** Cổng đá: hai trụ bậc, bảy viên vòm, khóa vòm vàng. Rộng 4,4 m dọc trục x, cao khoảng 4,4 m. */
export function gateStone(rung: boolean): BufferGeometry {
  const b = new PartBuilder();
  for (const sx of [-1, 1]) {
    b.box(1, 0.3, 1, P.daGiua, { x: sx * 2, y: 0.15 });
    b.box(0.7, 2.3, 0.7, P.daToi, { x: sx * 2, y: 1.45 });
    b.box(0.74, 0.16, 0.74, P.daSang, { x: sx * 2, y: 2.62 });
    for (const y of [0.9, 1.6, 2.2]) b.box(0.72, 0.05, 0.72, P.vienDa, { x: sx * 2, y });
    if (rung) b.box(0.28, 0.28, 0.06, P.aoNgoc, { x: sx * 2, y: 1.7, z: 0.37 });
  }
  const R = 2;
  const cy = 2.7;
  for (let k = 0; k < 7; k++) {
    const a = PI - ((k + 0.5) * PI) / 7;
    const key = k === 3;
    b.box(key ? 0.7 : 0.82, key ? 0.7 : 0.62, 0.72, key ? P.khan : k % 2 ? P.daGiua : P.daSang, {
      x: Math.cos(a) * R,
      y: cy + Math.sin(a) * R * 0.82,
      rz: a - PI / 2,
    });
  }
  if (rung) {
    b.dodeca(0.5, P.coGiua, { x: -1.5, y: 4.0, z: 0.1, sy: 0.8 });
    b.dodeca(0.55, P.coSang, { x: 1.4, y: 4.05, z: -0.1, sy: 0.8 });
    b.dodeca(0.4, P.coToi, { x: -0.6, y: 4.55, z: 0.15, sy: 0.8 });
    b.dodeca(0.38, P.coGiua, { x: 0.7, y: 4.6, z: 0, sy: 0.8 });
    for (const x of [-1.2, -0.8, 0.9, 1.3]) b.box(0.07, 0.9 + (x < 0 ? 0.2 : 0), 0.07, P.coToi, { x, y: 3.55, z: 0.38 });
  }
  return b.build();
}

/** Đài Dò Vết: ba hộp đá, vành vàng. Phần xoay (đĩa ngọc và kim) tách ra `shrineDisc`. */
export function shrineBase(): BufferGeometry {
  const b = new PartBuilder();
  b.box(2.1, 0.36, 2.1, P.daSang, { y: 0.18 });
  b.box(1.5, 0.4, 1.5, P.daGiua, { y: 0.56 });
  b.box(1.1, 0.46, 1.1, P.daSang, { y: 0.99 });
  b.cyl(0.8, 0.8, 0.12, 16, P.khan, { y: 1.28 });
  return b.build();
}
export function shrineDisc(): BufferGeometry {
  const b = new PartBuilder();
  b.cyl(0.62, 0.62, 0.1, 16, P.aoNgoc, { y: 0.07 });
  b.box(0.09, 0.05, 0.86, P.den, { y: 0.14 });
  b.box(0.2, 0.05, 0.2, P.den, { y: 0.14 });
  return b.build();
}
export const SHRINE_DISC_Y = 1.34;

/** Đài Quan Sát: đế bậc, vòm, ba ống lồng đồng trục chĩa ra phía nam, bệ đá nhô ra (+z). */
export function observatory(): BufferGeometry {
  const b = new PartBuilder();
  b.cyl(2.25, 2.4, 0.5, 16, P.daGiua, { y: 0.25 });
  b.cyl(1.85, 2.0, 1.2, 16, P.daSang, { y: 1.1 });
  b.box(0.9, 0.9, 0.08, P.goToi, { y: 0.95, z: 1.95 }); // cửa
  b.dome(1.8, 12, P.daSang, { y: 1.7 });
  b.cyl(0.26, 0.3, 1.4, 8, P.khan, { y: 2.7, z: 0.9, rx: PI / 2 - 0.65 });
  b.cyl(0.2, 0.24, 0.9, 8, P.goSang, { y: 3.25, z: 1.55, rx: PI / 2 - 0.65 });
  b.cyl(0.15, 0.17, 0.5, 8, P.aoNgoc, { y: 3.62, z: 1.95, rx: PI / 2 - 0.65 });
  b.box(0.8, 0.5, 0.8, P.daGiua, { y: 0.25, z: 2.9 });
  b.box(0.9, 0.1, 0.9, P.daSang, { y: 0.55, z: 2.9 });
  return b.build();
}

/** Phiến đá ba vạch, 5 x 1,6 m: hộp vát, ba rãnh sẫm xòe ra. */
export function slab(): BufferGeometry {
  const b = new PartBuilder();
  b.box(5, 0.7, 1.6, P.daGiua, { y: 0.35 });
  b.box(4.6, 0.3, 1.25, P.daSang, { y: 0.85 });
  b.box(3.9, 0.15, 0.85, P.daSang, { y: 1.08 });
  for (let k = 0; k < 3; k++) b.box(0.15, 0.06, 0.95, P.muc, { x: (k - 1) * 1.1, y: 1.17, ry: (k - 1) * 0.5 });
  return b.build();
}

/** Nhà trạm, 8 x 6 m: tường đất, hai tầng mái chóp cụt, cột cờ. */
export function stationHouse(): BufferGeometry {
  const b = new PartBuilder();
  b.box(7.4, 0.4, 5.4, P.daToi, { y: 0.2 });
  b.box(6.6, 2.5, 4.6, P.datNang, { y: 1.65 });
  b.box(1.1, 1.9, 0.1, P.goToi, { x: 0.9, y: 1.35, z: 2.33 }); // cửa
  b.box(0.8, 0.9, 0.1, P.den, { x: -1.9, y: 2.0, z: 2.33 });
  b.box(0.1, 0.9, 0.8, P.den, { x: 3.33, y: 2.0, z: 0.4 });
  b.box(0.1, 0.9, 0.8, P.den, { x: 3.33, y: 2.0, z: -1.2 });
  b.add(frustum(4.0, 3.0, 2.3, 1.65, 1.5), P.tanGiua, { y: 4.65 });
  b.add(frustum(2.3, 1.65, 0.45, 0.4, 1.3), P.tanSang, { y: 6.05 });
  b.box(0.7, 0.35, 0.7, P.goSang, { y: 6.8 });
  b.cyl(0.05, 0.05, 1.5, 5, P.goGiua, { y: 7.7 });
  b.box(0.85, 0.5, 0.06, P.aoNgoc, { x: 0.45, y: 8.15 });
  b.box(0.2, 0.2, 0.08, P.den, { x: 0.45, y: 8.15 });
  return b.build();
}

/** Thùng gỗ 1,3 m, hai đai chéo ở mặt trước và mặt bên. */
export function crate(): BufferGeometry {
  const b = new PartBuilder();
  b.box(1.3, 1.3, 1.3, P.goSang, { y: 0.65 });
  for (const s of [-1, 1]) {
    b.box(1.75, 0.12, 0.05, P.goToi, { y: 0.65, z: 0.66, rz: s * 0.78 });
    b.box(0.05, 0.12, 1.75, P.goToi, { x: 0.66, y: 0.65, rx: s * 0.78 });
  }
  b.box(1.4, 0.1, 1.4, P.goGiua, { y: 1.3 });
  return b.build();
}

/** Bàn chăm pet: ba hộp, đệm bán cầu, hộp cứu trợ có dấu thập. */
export function careBench(): BufferGeometry {
  const b = new PartBuilder();
  b.box(1.5, 0.8, 0.95, P.goGiua, { y: 0.4 });
  b.box(1.9, 0.14, 1.25, P.goSang, { y: 0.87 });
  b.box(1.1, 0.1, 0.8, P.goToi, { y: 0.2, z: 0.02 });
  b.dome(0.42, 8, P.tanSang, { x: -0.45, y: 0.94, sy: 0.6 });
  b.box(0.56, 0.42, 0.34, P.aoNgoc, { x: 0.55, y: 1.15 });
  b.box(0.3, 0.07, 0.04, P.giay, { x: 0.55, y: 1.15, z: 0.18 });
  b.box(0.07, 0.3, 0.04, P.giay, { x: 0.55, y: 1.15, z: 0.18 });
  return b.build();
}

/** Điệp: đầu đa diện, thân hộp, hai chân, khăn vàng. Cao khoảng 1,8 m. */
export function diep(): BufferGeometry {
  const b = new PartBuilder();
  b.box(0.2, 0.55, 0.22, P.goToi, { x: -0.16, y: 0.28 });
  b.box(0.2, 0.55, 0.22, P.goToi, { x: 0.16, y: 0.28 });
  b.box(0.62, 0.75, 0.42, P.aoNgoc, { y: 0.93 });
  b.box(0.16, 0.55, 0.2, P.aoNgoc, { x: -0.4, y: 0.95 });
  b.box(0.16, 0.55, 0.2, P.aoNgoc, { x: 0.4, y: 0.95 });
  b.box(0.7, 0.16, 0.5, P.khan, { y: 1.36 });
  b.dodeca(0.3, P.daNguoi, { y: 1.68 });
  b.dome(0.34, 6, P.tocNau, { y: 1.72, sy: 0.95 });
  b.box(0.1, 0.1, 0.05, P.vien, { x: -0.1, y: 1.66, z: 0.28 });
  b.box(0.1, 0.1, 0.05, P.vien, { x: 0.1, y: 1.66, z: 0.28 });
  return b.build();
}

/**
 * Nhạn (T-140): hình khối tạm cùng dáng Diệp, áo choàng lục thông và mũ vải kem (theo hướng T-093, chưa phải asset
 * đã chọn), túi đeo chéo và cọc đo của khảo sát viên. Cao khoảng 1,8 m.
 */
export function nhan(): BufferGeometry {
  const b = new PartBuilder();
  b.box(0.2, 0.55, 0.22, P.goToi, { x: -0.16, y: 0.28 });
  b.box(0.2, 0.55, 0.22, P.goToi, { x: 0.16, y: 0.28 });
  b.box(0.66, 0.8, 0.46, P.coToi, { y: 0.92 });
  b.box(0.16, 0.55, 0.2, P.coToi, { x: -0.41, y: 0.95 });
  b.box(0.16, 0.55, 0.2, P.coToi, { x: 0.41, y: 0.95 });
  b.box(0.3, 0.26, 0.14, P.goGiua, { x: 0.22, y: 0.78, z: 0.28 });
  b.box(0.06, 1.5, 0.06, P.goSang, { x: 0.56, y: 0.75, z: 0.12 });
  b.dodeca(0.3, P.daNguoi, { y: 1.68 });
  b.dome(0.34, 6, P.tocNau, { y: 1.72, sy: 0.9 });
  b.box(0.78, 0.06, 0.78, P.kem, { y: 1.9 });
  b.box(0.42, 0.16, 0.42, P.kem, { y: 2.0 });
  b.box(0.1, 0.1, 0.05, P.vien, { x: -0.1, y: 1.66, z: 0.28 });
  b.box(0.1, 0.1, 0.05, P.vien, { x: 0.1, y: 1.66, z: 0.28 });
  return b.build();
}

/** Vách rễ (đất nổi) cho collider hộp: thân đất, nắp cỏ, rễ nổi dọc chân. Cao `h`. */
export function rootCliff(w: number, d: number, h: number): BufferGeometry {
  const b = new PartBuilder();
  b.box(w, h, d, P.datNung, { y: h / 2 });
  b.box(w + 0.12, 0.18, d + 0.12, P.coSang, { y: h + 0.02 });
  b.box(w + 0.02, 0.5, d + 0.02, P.datSam, { y: 0.25 });
  const root = (): BufferGeometry => new TorusGeometry(0.34, 0.11, 5, 6, PI);
  // Rễ nổi trên hai mặt dài; mặt ngắn một cái ở giữa.
  const along = w >= d;
  const len = along ? w : d;
  const n = Math.max(1, Math.round(len / 3.6));
  for (let i = 0; i < n; i++) {
    const t = -len / 2 + ((i + 0.5) * len) / n;
    for (const s of [-1, 1]) {
      if (along) b.add(root(), P.goGiua, { x: t, y: 0, z: s * (d / 2 + 0.12), ry: PI / 2 });
      else b.add(root(), P.goGiua, { x: s * (w / 2 + 0.12), y: 0, z: t });
    }
  }
  return b.build();
}

/** Gò rễ cho collider tròn bán kính r: nhô đất, ba rễ vòng. */
export function rootMound(r: number): BufferGeometry {
  const b = new PartBuilder();
  b.dodeca(r, P.goGiua, { y: 0.1, sy: 0.4 });
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.5;
    b.add(new TorusGeometry(r * 0.5, 0.13, 5, 6, PI), P.goSang, { x: Math.cos(a) * r * 0.55, z: Math.sin(a) * r * 0.55, ry: -a });
  }
  return b.build();
}

/** Hai trụ đá của Vách Mưa Ngược (nửa rộng `half`, dọc trục x): trụ bậc, lõi sáng. */
export function rainPillars(half: number): BufferGeometry {
  const b = new PartBuilder();
  for (const sx of [-1, 1]) {
    const x = sx * (half + 0.2);
    b.box(1.2, 0.35, 1.2, P.daGiua, { x, y: 0.175 });
    b.cyl(0.42, 0.5, 4.2, 8, P.daToi, { x, y: 2.45 });
    b.cyl(0.52, 0.52, 0.22, 8, P.daSang, { x, y: 4.65 });
    b.box(0.2, 0.7, 0.06, P.den, { x, y: 2.6, z: 0.46 });
    b.box(0.2, 0.7, 0.06, P.den, { x, y: 2.6, z: -0.46 });
    for (const y of [1.2, 3.4]) b.cyl(0.52, 0.52, 0.1, 8, P.vienDa, { x, y });
  }
  return b.build();
}

/** T-128. Gờ Đá: khối đá cao `h` có nắp sáng, chân tối và vài đá nhỏ trên mặt. Gốc ở tâm đáy. */
export function ledgeBlock(w: number, d: number, h: number): BufferGeometry {
  const b = new PartBuilder();
  b.box(w, h, d, P.daGiua, { y: h / 2 });
  b.box(w + 0.02, 0.3, d + 0.02, P.daToi, { y: 0.15 });
  b.box(w + 0.16, 0.14, d + 0.16, P.daSang, { y: h - 0.05 });
  b.box(w - 0.5, 0.04, d - 0.5, P.cat, { y: h + 0.02 });
  b.dodeca(0.28, P.daToi, { x: -w / 2 + 0.5, y: h + 0.18, z: -d / 2 + 0.45, sy: 0.7 });
  b.dodeca(0.2, P.daGiua, { x: w / 2 - 0.55, y: h + 0.14, z: -d / 2 + 0.6, sy: 0.7 });
  b.dodeca(0.22, P.daGiua, { x: -w / 2 + 0.6, y: h + 0.15, z: d / 2 - 0.6, sy: 0.7 });
  return b.build();
}

/** T-128. Bậc đá Ốc Bậc Thang dựng (tọa độ tuyệt đối trong vùng): mỗi bậc một khối đá, tinh thể sáng ở hai mép như khung cuối dải T-120 B. */
export function stoneSteps(steps: ReadonlyArray<{ x: number; z: number; w: number; d: number; h: number }>): BufferGeometry {
  const b = new PartBuilder();
  for (const s of steps) {
    b.box(s.w, s.h, s.d, P.daGiua, { x: s.x, y: s.h / 2, z: s.z });
    b.box(s.w + 0.08, 0.1, s.d + 0.08, P.daSang, { x: s.x, y: s.h - 0.03, z: s.z });
    b.box(s.w, 0.12, s.d, P.daToi, { x: s.x, y: 0.06, z: s.z });
    for (const sx of [-1, 1]) {
      b.octa(0.15, P.giot, { x: s.x + sx * (s.w / 2 - 0.1), y: s.h + 0.12, z: s.z, sy: 1.6 });
      b.octa(0.07, P.kem, { x: s.x + sx * (s.w / 2 - 0.1), y: s.h + 0.32, z: s.z, sy: 1.5 });
    }
  }
  return b.build();
}
