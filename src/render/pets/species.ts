import { Group, Vector3 } from 'three';
import type { Mesh } from 'three';
import { PAL, PetParts, withUnits } from './PetModel';
import type { GaitSample, PetPose } from './PetModel';
import { petKey } from '../gait-defs';
import { wrapVariant } from './variants';
import type { EnemyVariant } from '../../core/data/types';

// T-111. Dáng từng loài theo sheet T-103 B (Nấm Ô, Bọ Đèn, Cú La Bàn). Kích thước tính bằng mét; một texel cảnh ~0,057 m ở zoom mặc định.
// Mỗi hàm dựng mô hình vào `p.body` và trả hàm pose. Pose với amp = 0 phải về đúng tư thế nghỉ (giữ khóa pixel khi đứng yên).

const rest = (g: { position: { set(x: number, y: number, z: number): unknown }; rotation: { set(x: number, y: number, z: number): unknown }; scale: { set(x: number, y: number, z: number): unknown } }, y = 0): void => {
  g.position.set(0, y, 0);
  g.rotation.set(0, 0, 0);
  g.scale.set(1, 1, 1);
};

/** T-152. Mẫu → (kênh → giá trị khóa tại khung, đã nhân biên độ). Chỉ idle/đi: 'chay' (không dùng cho pet) coi như đi. */
const keyer = (id: string, s: GaitSample): ((ch: string) => number) => {
  const g = s.gait === 'idle' ? 'idle' : 'di';
  return (ch) => petKey(id, g, ch, s.frame) * s.amp;
};

export type SpeciesBuilder = (p: PetParts, bob: Group) => PetPose;

/** Nấm Ô: tán đỏ san hô xòe rộng có đốm, thân kem, hai giọt mưa ở mép tán. */
const namO: SpeciesBuilder = (p) => {
  const CAP_R = 0.36;
  const CAP_Y = 0.3;
  const CAP_SY = 0.6;
  p.cyl(PAL.cream, 0.15, 0.18, 0.34, 0, 0.17, 0); // thân
  p.eye(-0.065, 0.16, 0.15, 0.04);
  p.eye(0.065, 0.16, 0.15, 0.04);
  p.ball(PAL.blush, 0.035, -0.12, 0.11, 0.125);
  p.ball(PAL.blush, 0.035, 0.12, 0.11, 0.125);
  const cap = new Group();
  cap.position.y = CAP_Y;
  p.body.add(cap);
  p.cyl(PAL.coralDark, CAP_R, CAP_R * 0.96, 0.06, 0, 0, 0, 14, cap); // mặt dưới tán sẫm
  cap.add(p.dome(PAL.coral, CAP_R, 0, 0.02, 0, CAP_SY)); // chuyển vào nhóm tán để lắc cùng
  // Đốm kem nằm trên mặt tán: y = 0,02 + SY * sqrt(R^2 - x^2 - z^2).
  const spot = (x: number, z: number, r: number, color: number): void => {
    const y = 0.02 + CAP_SY * Math.sqrt(CAP_R * CAP_R - x * x - z * z) - r * 0.3;
    p.ball(color, r, x, y, z, 1, 0.55, 1, cap);
  };
  spot(0.1, 0.17, 0.06, PAL.cream);
  spot(-0.17, 0.05, 0.05, PAL.cream);
  spot(0.0, -0.14, 0.055, PAL.cream);
  spot(0.2, -0.06, 0.04, PAL.cream);
  spot(-0.1, 0.2, 0.04, PAL.coralLight);
  const dropL = p.ball(PAL.rain, 0.045, -CAP_R - 0.01, -0.07, 0.02, 1, 1.3, 1, cap);
  const dropR = p.ball(PAL.rain, 0.045, CAP_R + 0.01, -0.07, 0.02, 1, 1.3, 1, cap);
  return (s) => {
    rest(p.body);
    rest(cap, CAP_Y);
    dropL.position.y = dropR.position.y = -0.07;
    if (!s || s.amp === 0) return;
    const k = keyer('nam-o', s);
    const d = (k('bead') - 4 * s.amp) / 5; // giọt mưa trượt theo hạt sáng
    p.body.position.y = k('lift') * 0.03;
    p.body.scale.set(1 - k('stretch') * 0.025, 1 + k('stretch') * 0.035, 1 - k('stretch') * 0.025);
    cap.rotation.z = k('sway') * 0.06;
    dropL.position.y = -0.07 - 0.03 * d;
    dropR.position.y = -0.07 + 0.03 * d;
  };
};

/** Bọ Đèn: thân dẹt, râu cong, cánh vỏ có vạch, ba đôi chân, đuôi cong ôm đèn vàng. */
const boDen: SpeciesBuilder = (p, bob) => {
  // Bụng kem, hai nửa cánh vỏ bạc hà có vạch.
  p.ball(PAL.cream, 0.2, 0, 0.2, 0.02, 0.95, 0.55, 1.35);
  for (const s of [-1, 1]) {
    p.ball(PAL.mint, 0.2, s * 0.095, 0.3, -0.03, 0.55, 0.55, 1.45);
    p.ball(PAL.mintDark, 0.2, s * 0.095, 0.305, 0.04, 0.58, 0.5, 0.18);
    p.ball(PAL.mintDark, 0.2, s * 0.095, 0.305, -0.1, 0.58, 0.5, 0.18);
  }
  // Đầu kem ở +z, mắt.
  p.ball(PAL.cream, 0.15, 0, 0.26, 0.3, 1, 0.95, 1);
  p.eye(-0.07, 0.3, 0.42, 0.04);
  p.eye(0.07, 0.3, 0.42, 0.04);
  // Râu cong: hai đoạn mỗi bên.
  const ants: Group[] = [];
  for (const s of [-1, 1]) {
    const g = new Group();
    g.position.set(s * 0.06, 0.38, 0.34);
    p.body.add(g);
    const a = p.rod(PAL.outline, new Vector3(0, 0, 0), new Vector3(s * 0.04, 0.12, 0.06), 0.045);
    const b = p.rod(PAL.outline, new Vector3(s * 0.04, 0.12, 0.06), new Vector3(s * 0.12, 0.18, 0.16), 0.045);
    g.add(a, b);
    ants.push(g);
  }
  // Đuôi cong lên, đèn vàng và quầng.
  p.ball(PAL.mintDark, 0.1, 0, 0.27, -0.3);
  p.ball(PAL.mintDark, 0.085, 0, 0.38, -0.4);
  const lamp = new Group();
  lamp.position.set(0, 0.52, -0.42);
  p.body.add(lamp);
  p.ball(PAL.yellow, 0.12, 0, 0, 0, 1, 1, 1, lamp);
  const halo = p.glow(PAL.sand, 0.45, 0.2, 0, 0, 0);
  lamp.add(halo);
  // Ba đôi chân.
  for (const z of [0.14, 0.0, -0.14]) {
    for (const s of [-1, 1]) p.rod(PAL.outline, new Vector3(s * 0.1, 0.2, z), new Vector3(s * 0.25, 0.01, z + 0.04), 0.045);
  }
  // Nhấn sáng trên-trái (cố định theo màn hình) cho thân bạc hà dễ tách khỏi cỏ.
  p.ball(PAL.mintLight, 0.05, -0.07, 0.41, 0.02, 1, 0.6, 1.3, bob);
  return (s) => {
    rest(p.body);
    lamp.position.set(0, 0.52, -0.42);
    halo.scale.setScalar(1);
    for (const a of ants) a.rotation.set(0, 0, 0);
    if (!s || s.amp === 0) return;
    const k = keyer('bo-den', s);
    const a = s.amp;
    p.body.position.y = (k('lift') - 3 * a) * 0.025;
    p.body.rotation.z = (k('beat') - a) * 0.02;
    for (const an of ants) an.rotation.x = (k('beat') - a) * 0.1;
    lamp.position.y = 0.52 + (k('pulse') - a) * 0.012;
    halo.scale.setScalar(1 + (k('pulse') - a) * 0.05);
  };
};

/** Cú La Bàn: thân tím hoa cà, tai lông, mặt kem mũi V, cánh xẻ, la bàn ở ngực. */
const cuLaBan: SpeciesBuilder = (p, bob) => {
  p.ball(PAL.lilac, 0.26, 0, 0.29, -0.01, 1, 1.1, 0.92); // thân
  p.ball(PAL.white, 0.19, 0, 0.24, 0.14, 1, 1.15, 0.5); // bụng
  const wings: Array<{ m: Mesh; s: number }> = [];
  for (const s of [-1, 1]) {
    const w = p.ball(PAL.violet, 0.22, s * 0.27, 0.32, -0.02, 0.4, 1.15, 0.85); // cánh gấp
    w.rotation.z = -s * 0.12;
    wings.push({ m: w, s });
  }
  p.ball(PAL.lilac, 0.25, 0, 0.6, 0, 1.2, 0.9, 1); // đầu
  const ears: Array<{ m: Mesh; s: number }> = [];
  for (const s of [-1, 1]) {
    const ear = p.cone(PAL.violetDark, 0.08, 0.22, s * 0.2, 0.83, 0.0); // tai lông
    ear.rotation.z = -s * 0.3;
    ears.push({ m: ear, s });
  }
  p.ball(PAL.cream, 0.21, 0, 0.58, 0.19, 1.2, 0.92, 0.6); // mặt
  for (const s of [-1, 1]) {
    p.ball(PAL.white, 0.09, s * 0.105, 0.61, 0.27, 1, 1, 0.5);
    p.ball(PAL.outline, 0.05, s * 0.105, 0.61, 0.31);
  }
  const beak = p.cone(PAL.orange, 0.05, 0.11, 0, 0.53, 0.36, 4);
  beak.rotation.x = Math.PI / 2;
  // La bàn ở ngực: vành vàng, mặt kem, kim cam.
  const ring = p.cyl(PAL.gold, 0.1, 0.1, 0.03, 0, 0.24, 0.27, 12);
  ring.rotation.x = Math.PI / 2;
  const face = p.cyl(PAL.cream, 0.075, 0.075, 0.03, 0, 0.24, 0.27, 12);
  face.rotation.x = Math.PI / 2;
  const needle = new Group();
  needle.position.set(0, 0.24, 0.295);
  p.body.add(needle);
  needle.add(p.box(PAL.orange, 0.028, 0.1, 0.012, 0, 0.025, 0), p.box(PAL.yellow, 0.028, 0.1, 0.012, 0, -0.025, 0));
  needle.rotation.z = -0.5;
  // Chân và đuôi.
  const feet: Array<{ m: Mesh; s: number }> = [];
  for (const s of [-1, 1]) feet.push({ m: p.box(PAL.sand, 0.1, 0.07, 0.14, s * 0.1, 0.035, 0.09), s });
  const tail = p.cone(PAL.violetDark, 0.1, 0.22, 0, 0.16, -0.27, 5);
  tail.rotation.x = -2.2;
  // Nhấn sáng trên-trái trên đầu (mặt sau tím dễ chìm nền cỏ).
  p.ball(PAL.white, 0.05, -0.12, 0.78, 0.0, 1, 0.6, 1, bob);
  return (s) => {
    rest(p.body);
    needle.rotation.z = -0.5;
    for (const w of wings) w.m.rotation.z = -w.s * 0.12;
    for (const e of ears) e.m.rotation.z = -e.s * 0.3;
    for (const f of feet) f.m.position.y = 0.035;
    if (!s || s.amp === 0) return;
    const k = keyer('cu-la-ban', s);
    p.body.position.y = k('lift') * 0.03;
    p.body.scale.y = 1 - k('bob') * 0.03;
    p.body.rotation.z = k('turn') * 0.06;
    for (const w of wings) w.m.rotation.z = -w.s * (0.12 + k('fan') * 0.25);
    const foot = k('foot');
    for (const f of feet) f.m.position.y = 0.035 + Math.max(0, f.s * foot) * 0.02;
    needle.rotation.z = -0.5 + k('needle') * 0.2;
    for (const e of ears) e.m.rotation.z = -e.s * 0.3 + k('tilt') * 0.1;
  };
};

/**
 * T-118. Ốc Bậc Thang theo sheet T-076 C "Thềm Ngọc": thân mềm hồng đào có vạch nâu, đầu kem, đôi râu cong có hạt sáng,
 * vỏ là ba bậc đá vuông thu nhỏ chạy chéo, tinh thể đánh dấu mép bậc, dây leo quấn quanh. Dài ~0,95 m, cao ~0,85 m.
 */
const ocBacThang: SpeciesBuilder = (p) => {
  const BROWN = 0x975d49;
  const VINE = 0x65ac70;
  const VINE_LIGHT = 0xa5d671;
  // Thân mềm: đế cát, lưng hồng đào, vạch nâu ngang hai bên.
  p.ball(PAL.sand, 0.2, 0, 0.07, -0.02, 1.05, 0.34, 2.35);
  p.ball(PAL.blush, 0.2, 0, 0.19, -0.04, 0.92, 0.6, 2.1);
  for (const z of [-0.2, -0.04, 0.12]) for (const s of [-1, 1]) p.box(BROWN, 0.025, 0.05, 0.05, s * 0.175, 0.17, z);
  // Đầu kem ở +z, hai mắt dưới hai râu.
  p.ball(PAL.cream, 0.17, 0, 0.31, 0.38, 1, 1.05, 1);
  p.eye(-0.07, 0.34, 0.52, 0.04);
  p.eye(0.07, 0.34, 0.52, 0.04);
  p.ball(PAL.blush, 0.03, -0.12, 0.28, 0.5);
  p.ball(PAL.blush, 0.03, 0.12, 0.28, 0.5);
  // Râu cong, đầu có hạt sáng (cùng màu tinh thể).
  const ants: Group[] = [];
  for (const s of [-1, 1]) {
    const g = new Group();
    g.position.set(s * 0.08, 0.42, 0.42);
    p.body.add(g);
    const a = new Vector3(0, 0, 0);
    const b = new Vector3(s * 0.06, 0.17, 0.05);
    const c = new Vector3(s * 0.16, 0.3, 0.02);
    p.rod(PAL.outline, a, b, 0.045, g);
    p.rod(PAL.outline, b, c, 0.045, g);
    p.ball(PAL.rain, 0.05, c.x, c.y + 0.03, c.z, 1, 1, 1, g);
    ants.push(g);
  }
  // Vỏ: ba bậc đá vuông, bậc cao dịch về phía sau-phải để đọc thành thềm chéo.
  const shell = new Group();
  shell.position.set(0.02, 0.28, -0.15);
  p.body.add(shell);
  const tiers: Array<{ w: number; h: number; x: number; y: number; z: number; color: number; top: number }> = [
    { w: 0.56, h: 0.2, x: 0, y: 0.1, z: 0, color: 0xe58352, top: 0xffd398 },
    { w: 0.42, h: 0.2, x: 0.02, y: 0.3, z: -0.03, color: 0xd79a61, top: 0xffe09b },
    { w: 0.28, h: 0.2, x: 0.04, y: 0.5, z: -0.06, color: 0xc88960, top: 0xfff2d8 },
  ];
  for (const t of tiers) {
    p.box(t.color, t.w, t.h, t.w, t.x, t.y, t.z, shell);
    p.box(t.top, t.w + 0.02, 0.03, t.w + 0.02, t.x, t.y + t.h / 2, t.z, shell); // gờ sáng mép trên bậc
    // Tinh thể đánh dấu mép bậc: một ở góc gần (xanh giọt), một ở góc xa (vàng).
    const c1 = p.cone(PAL.rain, 0.045, 0.14, t.x - t.w / 2, t.y + t.h / 2 + 0.07, t.z + t.w / 2, 4, shell);
    c1.rotation.z = 0.15;
    const c2 = p.cone(PAL.yellow, 0.04, 0.11, t.x + t.w / 2, t.y + t.h / 2 + 0.055, t.z - t.w / 2 + 0.03, 4, shell);
    c2.rotation.z = -0.15;
  }
  // Dây leo: thanh xanh quấn chéo qua ba bậc kèm vài lá.
  p.rod(VINE, new Vector3(-0.28, 0.02, 0.28), new Vector3(0.04, 0.32, 0.24), 0.05, shell);
  p.rod(VINE, new Vector3(0.04, 0.32, 0.24), new Vector3(0.0, 0.5, 0.1), 0.05, shell);
  p.rod(VINE_LIGHT, new Vector3(0.28, 0.2, -0.2), new Vector3(0.16, 0.4, -0.1), 0.045, shell);
  p.ball(VINE_LIGHT, 0.045, -0.12, 0.18, 0.28, 1, 0.6, 1, shell);
  p.ball(VINE, 0.04, 0.0, 0.36, 0.2, 1, 0.6, 1, shell);
  p.ball(VINE_LIGHT, 0.04, 0.2, 0.3, -0.12, 1, 0.6, 1, shell);
  p.mergeUnits([shell, ...ants]); // ~35 khối thành 4 mesh (ngân sách lượt vẽ, T-110)
  const SHELL_Y = shell.position.y;
  const SHELL_Z = shell.position.z;
  const walk: PetPose = (s) => {
    rest(p.body);
    shell.rotation.set(0, 0, 0);
    shell.position.y = SHELL_Y;
    shell.position.z = SHELL_Z;
    for (const a of ants) a.rotation.set(0, 0, 0);
    if (!s || s.amp === 0) return;
    const k = keyer('oc-bac-thang', s);
    shell.position.z = SHELL_Z + k('shell') * 0.03;
    shell.position.y = SHELL_Y + k('rise') * 0.025;
    p.body.scale.z = 1 + (k('reach') - k('tail')) * 0.02;
    for (const a of ants) a.rotation.x = k('feel') * 0.12;
  };
  return withUnits(walk, { shell, ant0: ants[0]!, ant1: ants[1]! }); // T-124: khung Gục cho Ốc thụt vào vỏ
};

/**
 * T-138. Lõi Gai (địch phòng Lõi Gai): lõi tím đen bọc cụm tinh thể hồng mọc tỏa, đã mang màu hang nên không qua bảng đổi màu.
 * Cao ~0,6 m, đứng yên (không nhúng).
 */
const loiGai: SpeciesBuilder = (p) => {
  const DARK = 0x241a38;
  p.ball(0x302246, 0.22, 0, 0.26, 0, 1.1, 0.9, 1.1); // đế rễ
  p.ball(DARK, 0.2, 0, 0.4, 0);
  p.ball(0xff63d8, 0.07, 0, 0.42, 0.14); // mắt lõi
  const COLORS = [0xf821b6, 0xff63d8, 0xbc1688, 0xffb3f2];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const tall = i % 3 === 0;
    const c = p.cone(COLORS[i % COLORS.length]!, 0.06, tall ? 0.4 : 0.26, Math.sin(a) * 0.17, 0.46 + (tall ? 0.08 : 0), Math.cos(a) * 0.17, 5);
    c.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
  }
  p.cone(0xffb3f2, 0.07, 0.46, 0, 0.7, 0, 5);
  p.mergeUnits([]);
  return (s) => {
    p.body.position.y = !s || s.amp === 0 ? 0 : keyer('nam-o', s)('lift') * 0.02;
  };
};

/**
 * T-138. Mẹ Rễ Ngược (boss, hệ Đá) dựng ở cỡ pet; sân nhân BOSS_SCALE. Thân rễ tím đen, gân hồng tinh thể, hai mắt hồng,
 * hai mảng Giáp Gai (plate0, plate1) ở vai và lõi lửa #FF4925 chỉ lộ khi giáp về 0. Hàm `armor` ẩn/hiện mảng giáp theo số mảnh còn lại.
 */
const meReNguoc: SpeciesBuilder = (p) => {
  const ROOT = 0x302246;
  const ROOT_LIGHT = 0x43305c;
  const VEIN = 0xf821b6;
  p.ball(ROOT, 0.34, 0, 0.55, 0, 1.15, 1, 1); // thân
  p.ball(0x241a38, 0.27, 0, 0.78, -0.04, 1.1, 0.8, 1); // mão rễ
  // Rễ ngược: nhánh vươn lên từ đỉnh (như cây lộn ngược) và rễ chân chống xuống đất.
  for (const [i, s] of [-1, -0.5, 0, 0.5, 1].entries()) {
    p.rod(i % 2 ? ROOT_LIGHT : 0x62417c, new Vector3(s * 0.12, 0.85, -0.04), new Vector3(s * 0.34, 1.12 + (i % 2) * 0.08, -0.08), 0.07);
  }
  for (const s of [-1, 1]) {
    p.rod(ROOT_LIGHT, new Vector3(s * 0.26, 0.4, 0.04), new Vector3(s * 0.42, 0.02, 0.18), 0.1);
    p.rod(ROOT_LIGHT, new Vector3(s * 0.2, 0.35, -0.12), new Vector3(s * 0.36, 0.02, -0.26), 0.09);
  }
  // Gân hồng chạy trên thân.
  p.rod(VEIN, new Vector3(-0.2, 0.9, 0.2), new Vector3(0, 0.55, 0.33), 0.04);
  p.rod(VEIN, new Vector3(0.2, 0.9, 0.2), new Vector3(0, 0.55, 0.33), 0.04);
  p.rod(VEIN, new Vector3(0, 0.55, 0.33), new Vector3(0, 0.22, 0.2), 0.04);
  // Mắt.
  for (const s of [-1, 1]) {
    p.ball(0xff63d8, 0.06, s * 0.13, 0.7, 0.3, 1.3, 0.8, 0.6);
    p.ball(0x0b0813, 0.025, s * 0.13, 0.7, 0.34);
  }
  // Mảng giáp tinh thể ở hai vai: mỗi mảng là một nhóm (một mesh sau khi gộp) để ẩn khi mất mảnh.
  const plates: Group[] = [];
  for (const s of [-1, 1]) {
    const g = new Group();
    g.position.set(s * 0.36, 0.82, 0.02);
    p.body.add(g);
    p.cone(0xffb3f2, 0.1, 0.34, 0, 0.12, 0, 5, g).rotation.z = -s * 0.35;
    p.cone(0xff63d8, 0.07, 0.24, s * 0.1, 0.02, 0.05, 5, g).rotation.z = -s * 0.8;
    p.cone(0xffb3f2, 0.06, 0.2, -s * 0.06, 0.0, 0.1, 5, g).rotation.z = s * 0.2;
    plates.push(g);
  }
  // Lõi lửa lộ khi giáp vỡ.
  const core = new Group();
  core.position.set(0, 0.55, 0.3);
  p.body.add(core);
  p.ball(0xff4925, 0.11, 0, 0, 0.02, 1, 1, 0.7, core);
  p.ball(0xffdd54, 0.05, 0, 0, 0.08, 1, 1, 0.6, core);
  p.mergeUnits([...plates, core]);
  core.visible = false;
  const pose: PetPose = (s) => {
    rest(p.body);
    if (!s || s.amp === 0) return;
    p.body.position.y = keyer('nam-o', s)('lift') * 0.03;
  };
  pose.armor = (n) => {
    plates.forEach((g, i) => (g.visible = n === null || i < n));
    core.visible = n === 0;
  };
  return pose;
};

/** Khối tạm cho loài chưa có mô hình. */
const fallback = (): SpeciesBuilder => (p) => {
  p.ball(0xc9a0ff, 0.28, 0, 0.3, 0);
  p.eye(-0.08, 0.38, 0.25, 0.05);
  p.eye(0.08, 0.38, 0.25, 0.05);
  return (s) => {
    p.body.position.y = !s || s.amp === 0 ? 0 : keyer('nam-o', s)('lift') * 0.03;
  };
};

export const SPECIES_BUILDERS: Record<string, SpeciesBuilder> = {
  'nam-o': namO,
  'bo-den': boDen,
  'cu-la-ban': cuLaBan,
  'oc-bac-thang': ocBacThang,
  'loi-gai': loiGai,
  'me-re-nguoc': meReNguoc,
};

/** Bộ dựng của loài theo biến thể địch (T-138): `nhiem-gai`/`boss` thêm màu hang, gai và viền sáng. */
export function builderFor(speciesId: string, variant: EnemyVariant = 'thuong'): SpeciesBuilder {
  return wrapVariant(SPECIES_BUILDERS[speciesId] ?? fallback(), speciesId, variant);
}
