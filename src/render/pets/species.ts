import { Group, Vector3 } from 'three';
import { PAL, PetParts, withUnits } from './PetModel';
import type { PetPose } from './PetModel';

// T-111. Dáng từng loài theo sheet T-103 B (Nấm Ô, Bọ Đèn, Cú La Bàn). Kích thước tính bằng mét; một texel cảnh ~0,057 m ở zoom mặc định.
// Mỗi hàm dựng mô hình vào `p.body` và trả hàm pose. Pose với amp = 0 phải về đúng tư thế nghỉ (giữ khóa pixel khi đứng yên).

const rest = (g: { position: { set(x: number, y: number, z: number): unknown }; rotation: { set(x: number, y: number, z: number): unknown }; scale: { set(x: number, y: number, z: number): unknown } }, y = 0): void => {
  g.position.set(0, y, 0);
  g.rotation.set(0, 0, 0);
  g.scale.set(1, 1, 1);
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
  return (phase, amp) => {
    if (amp === 0) {
      rest(p.body);
      rest(cap, CAP_Y);
      dropL.position.y = dropR.position.y = -0.07;
      return;
    }
    const hop = Math.abs(Math.sin(phase));
    p.body.position.y = hop * 0.1 * amp;
    p.body.scale.set(1 + 0.05 * (1 - hop) * amp, 1 - 0.07 * (1 - hop) * amp, 1 + 0.05 * (1 - hop) * amp);
    cap.rotation.z = Math.sin(phase) * 0.07 * amp;
    dropL.position.y = -0.07 - 0.03 * Math.sin(phase + 1) * amp;
    dropR.position.y = -0.07 - 0.03 * Math.sin(phase + 2) * amp;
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
  return (phase, amp) => {
    if (amp === 0) {
      rest(p.body);
      lamp.position.set(0, 0.52, -0.42);
      for (const a of ants) a.rotation.set(0, 0, 0);
      return;
    }
    p.body.position.y = Math.abs(Math.sin(phase * 1.6)) * 0.035 * amp;
    p.body.rotation.z = Math.sin(phase * 0.8) * 0.05 * amp;
    lamp.position.y = 0.52 + Math.sin(phase * 0.8 + 1) * 0.025 * amp;
    for (const [i, a] of ants.entries()) a.rotation.x = Math.sin(phase * 1.6 + i) * 0.18 * amp;
  };
};

/** Cú La Bàn: thân tím hoa cà, tai lông, mặt kem mũi V, cánh xẻ, la bàn ở ngực. */
const cuLaBan: SpeciesBuilder = (p, bob) => {
  p.ball(PAL.lilac, 0.26, 0, 0.29, -0.01, 1, 1.1, 0.92); // thân
  p.ball(PAL.white, 0.19, 0, 0.24, 0.14, 1, 1.15, 0.5); // bụng
  for (const s of [-1, 1]) {
    const w = p.ball(PAL.violet, 0.22, s * 0.27, 0.32, -0.02, 0.4, 1.15, 0.85); // cánh gấp
    w.rotation.z = -s * 0.12;
  }
  p.ball(PAL.lilac, 0.25, 0, 0.6, 0, 1.2, 0.9, 1); // đầu
  for (const s of [-1, 1]) {
    const ear = p.cone(PAL.violetDark, 0.08, 0.22, s * 0.2, 0.83, 0.0); // tai lông
    ear.rotation.z = -s * 0.3;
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
  for (const s of [-1, 1]) p.box(PAL.sand, 0.1, 0.07, 0.14, s * 0.1, 0.035, 0.09);
  const tail = p.cone(PAL.violetDark, 0.1, 0.22, 0, 0.16, -0.27, 5);
  tail.rotation.x = -2.2;
  // Nhấn sáng trên-trái trên đầu (mặt sau tím dễ chìm nền cỏ).
  p.ball(PAL.white, 0.05, -0.12, 0.78, 0.0, 1, 0.6, 1, bob);
  return (phase, amp) => {
    if (amp === 0) {
      rest(p.body);
      needle.rotation.z = -0.5;
      return;
    }
    p.body.position.y = Math.abs(Math.sin(phase)) * 0.045 * amp;
    p.body.rotation.z = Math.sin(phase) * 0.1 * amp; // lạch bạch
    needle.rotation.z = -0.5 + Math.sin(phase * 0.7) * 0.25 * amp;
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
  const walk: PetPose = (phase, amp) => {
    if (amp === 0) {
      rest(p.body);
      shell.rotation.set(0, 0, 0);
      for (const a of ants) a.rotation.set(0, 0, 0);
      return;
    }
    p.body.position.y = Math.abs(Math.sin(phase * 0.8)) * 0.03 * amp;
    p.body.scale.set(1, 1 - 0.03 * Math.abs(Math.sin(phase * 0.8)) * amp, 1 + 0.03 * Math.abs(Math.sin(phase * 0.8)) * amp);
    shell.rotation.z = Math.sin(phase * 0.8) * 0.05 * amp;
    for (const [i, a] of ants.entries()) a.rotation.x = Math.sin(phase * 1.3 + i * 1.7) * 0.2 * amp;
  };
  return withUnits(walk, { shell, ant0: ants[0]!, ant1: ants[1]! }); // T-124: khung Gục cho Ốc thụt vào vỏ
};

/** Khối tạm cho loài chưa có mô hình. */
const fallback = (): SpeciesBuilder => (p) => {
  p.ball(0xc9a0ff, 0.28, 0, 0.3, 0);
  p.eye(-0.08, 0.38, 0.25, 0.05);
  p.eye(0.08, 0.38, 0.25, 0.05);
  return (phase, amp) => {
    p.body.position.y = amp === 0 ? 0 : Math.abs(Math.sin(phase)) * 0.08 * amp;
  };
};

export const SPECIES_BUILDERS: Record<string, SpeciesBuilder> = {
  'nam-o': namO,
  'bo-den': boDen,
  'cu-la-ban': cuLaBan,
  'oc-bac-thang': ocBacThang,
};

export function builderFor(speciesId: string): SpeciesBuilder {
  return SPECIES_BUILDERS[speciesId] ?? fallback();
}
