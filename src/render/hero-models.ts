import { Group, Vector3 } from 'three';
import { PetParts, withUnits } from './pets/PetModel';
import type { PetPose } from './pets/PetModel';

// T-118. Hai mô hình Nhà Chinh Phục riêng (T-075 C "Người Lang Thang"), low-poly dựng từ khối nguyên thủy.
// Màu lấy từ bốn dải vật liệu của sheet (c-build.py): mù tạt, rỉ sắt, da/cát, nâu xám. Hướng: mặt ở +z cục bộ,
// vai phải của nhân vật ở -x (nhìn từ camera thì nằm bên trên-trái màn hình). Cao ~1,46 m (nam, đầu to dạng chibi như sheet) và ~1,5 m (nữ).
// Mọi hàm trả hàm pose như pet: amp = 0 phải về đúng tư thế nghỉ (giữ khóa pixel khi đứng yên).

export type HeroBodyId = 'nam' | 'nu';

const H = {
  outline: 0x3a2a3f,
  // mù tạt (mũ)
  mustardLight: 0xffc342,
  mustard: 0xc18a2d,
  mustardDark: 0x815029,
  // rỉ sắt (áo tơi, khăn)
  rustLight: 0xff792e,
  rust: 0xd74720,
  rustDark: 0x983421,
  rustDeep: 0x612732,
  // da
  skinLight: 0xffd19a,
  skin: 0xda8854,
  // nâu
  brown: 0x884932,
  brownDark: 0x482b2a,
  // xám xương, đồng
  bone: 0xd6c8ac,
  boneLight: 0xfff1cf,
  boneDark: 0x95816d,
  khaki: 0x62534b,
  khakiDark: 0x312128,
} as const;

/** Chiều cao (m) từ chân đến đỉnh, dùng chọn điểm ngực và để test. */
export const HERO_HEIGHT: Record<HeroBodyId, number> = { nam: 1.46, nu: 1.5 };

interface Limbs {
  legL: Group;
  legR: Group;
  armL: Group;
  armR: Group;
  /** Phần thân trên nhún nhẹ khi bước. */
  torso: Group;
}

const grp = (parent: Group, x: number, y: number, z: number): Group => {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

/** Pose dùng chung: chân và tay đưa ngược pha, thân nhún; một vòng chân = bốn khung "Đi" của T-104 B (480 ms). Về đúng 0 khi amp = 0. */
function walkPose(L: Limbs, legSwing: number, armSwing: number, bob: number, body: Group): PetPose {
  const pose: PetPose = (phase, amp) => {
    if (amp === 0) {
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      L.torso.position.y = 0;
      for (const g of [L.legL, L.legR, L.armL, L.armR]) g.rotation.set(0, 0, 0);
      return;
    }
    const s = Math.sin(phase);
    L.legL.rotation.x = s * legSwing * amp;
    L.legR.rotation.x = -s * legSwing * amp;
    L.armL.rotation.x = -s * armSwing * amp;
    L.armR.rotation.x = s * armSwing * amp;
    L.torso.position.y = Math.abs(Math.cos(phase)) * bob * amp;
  };
  return withUnits(pose, { armR: L.armR, armL: L.armL }); // T-124: khung Đánh/Bị đánh/Gục xoay tay
}

/** Nam: mũ vành rộng mù tạt, áo tơi rỉ sắt gấu xẻ tua, tù và ở vai phải, túi đeo chéo, la bàn xương đồng trước ngực. Dáng chắc, đầu to. */
function buildNam(p: PetParts): PetPose {
  const legs = grp(p.body, 0, 0, 0);
  const mk = (s: number): Group => {
    const leg = grp(legs, s * 0.1, 0.4, 0);
    p.cyl(H.khaki, 0.075, 0.085, 0.3, 0, -0.14, 0, 8, leg); // ống quần
    p.box(H.brownDark, 0.16, 0.13, 0.26, 0, -0.3, 0.04, leg); // giày
    p.box(H.brown, 0.16, 0.03, 0.26, 0, -0.37, 0.04, leg); // đế
    return leg;
  };
  const legR = mk(-1);
  const legL = mk(1);
  const torso = grp(p.body, 0, 0, 0);
  // Áo tơi: hình chuông từ vai tới gối, gấu sẫm xẻ tua.
  p.cyl(H.rust, 0.17, 0.3, 0.56, 0, 0.68, 0, 10, torso);
  p.cyl(H.rustLight, 0.19, 0.21, 0.08, 0, 0.95, 0, 10, torso); // cổ áo
  p.cyl(H.rustDark, 0.3, 0.33, 0.09, 0, 0.42, 0, 10, torso); // gấu
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const t = p.box(i % 2 ? H.rustDeep : H.rustDark, 0.06, 0.09, 0.03, Math.sin(a) * 0.335, 0.33, Math.cos(a) * 0.335, torso);
    t.rotation.y = a;
  }
  // Tay: ống tay rỉ sắt, bàn tay da.
  const mkArm = (s: number): Group => {
    const arm = grp(torso, s * 0.27, 0.9, 0);
    p.cyl(H.rustDark, 0.055, 0.065, 0.26, 0, -0.12, 0, 8, arm);
    p.ball(H.skinLight, 0.055, 0, -0.28, 0.01, 1, 1, 1, arm);
    return arm;
  };
  const armR = mkArm(-1);
  const armL = mkArm(1);
  // Đầu to: mặt da sáng, tóc nâu sẫm buộc thấp, hai mắt.
  const head = grp(torso, 0, 1.14, 0);
  p.ball(H.skinLight, 0.19, 0, 0, 0.01, 1, 1, 1, head);
  p.eye(-0.075, -0.03, 0.178, 0.035, head);
  p.eye(0.075, -0.03, 0.178, 0.035, head);
  p.ball(H.brownDark, 0.195, 0, 0.04, -0.06, 1, 1, 0.9, head); // tóc sau
  p.ball(H.brownDark, 0.07, 0, -0.1, -0.2, 1, 1.3, 1, head); // búi thấp
  // Mũ vành rộng hơi võng: vành, chỏm, dải nâu. Vành rộng vừa đủ để vẫn thấy mặt từ camera 3/4.
  p.cyl(H.mustardLight, 0.2, 0.37, 0.06, 0, 0.145, 0, 14, head);
  p.cyl(H.mustard, 0.35, 0.37, 0.02, 0, 0.11, 0, 14, head); // mép dưới vành
  p.cyl(H.mustardLight, 0.13, 0.18, 0.14, 0, 0.25, 0, 12, head);
  p.cyl(H.mustardDark, 0.185, 0.195, 0.04, 0, 0.185, 0, 12, head);
  // Tù và ở vai phải (-x): sừng xương, miệng loe.
  const horn = p.cone(H.boneLight, 0.06, 0.3, -0.25, 0.92, -0.1, 7, torso);
  horn.rotation.set(0.5, 0, 0.35);
  p.cyl(H.boneDark, 0.065, 0.065, 0.03, -0.3, 1.02, -0.17, 8, torso).rotation.set(0.5, 0, 0.35);
  // Túi đeo chéo: dây qua ngực, túi ở hông trái (+x).
  const strap = p.box(H.brown, 0.045, 0.58, 0.02, 0, 0.74, 0.19, torso);
  strap.rotation.z = -0.55;
  p.box(H.skin, 0.19, 0.2, 0.1, 0.28, 0.55, 0.08, torso);
  p.box(H.brown, 0.2, 0.05, 0.11, 0.28, 0.63, 0.08, torso);
  // La bàn xương đồng trước ngực: vành đồng, mặt xương, kim cam.
  const ring = p.cyl(H.mustard, 0.08, 0.08, 0.03, 0, 0.8, 0.205, 10, torso);
  ring.rotation.x = Math.PI / 2;
  const face = p.cyl(H.boneLight, 0.058, 0.058, 0.03, 0, 0.8, 0.222, 10, torso);
  face.rotation.x = Math.PI / 2;
  p.box(H.rust, 0.014, 0.075, 0.01, 0, 0.8, 0.24, torso).rotation.z = 0.6;
  p.mergeUnits([torso, legL, legR, armL, armR]); // ~45 khối thành 5 mesh: giữ số lượt vẽ trong ngân sách (T-110)
  return walkPose({ legL, legR, armL, armR, torso }, 0.55, 0.45, 0.025, p.body);
}

/** Nữ: khăn đỏ cam buộc sau, bím tóc lệch vai, áo kem hoa văn nâu, dải lưng dài, quần rộng, túi tròn, la bàn đeo tay. Dáng thon, cao hơn nam. */
function buildNu(p: PetParts): PetPose {
  const legs = grp(p.body, 0, 0, 0);
  const mk = (s: number): Group => {
    const leg = grp(legs, s * 0.105, 0.52, 0);
    p.cyl(H.skin, 0.1, 0.135, 0.38, 0, -0.2, 0, 8, leg); // quần rộng nâu sáng
    p.cyl(H.brown, 0.135, 0.135, 0.05, 0, -0.4, 0, 8, leg); // gấu quần
    p.box(H.brownDark, 0.15, 0.1, 0.24, 0, -0.45, 0.04, leg);
    p.box(H.brown, 0.15, 0.025, 0.24, 0, -0.5, 0.04, leg);
    return leg;
  };
  const legR = mk(-1);
  const legL = mk(1);
  const torso = grp(p.body, 0, 0, 0);
  // Áo kem ngắn dệt hoa văn nâu.
  p.cyl(H.boneLight, 0.15, 0.19, 0.44, 0, 0.78, 0, 10, torso);
  for (const [x, y] of [[-0.06, 0.9], [0.06, 0.8], [-0.05, 0.7]] as const) p.box(H.brown, 0.06, 0.06, 0.02, x, y, 0.17, torso);
  p.cyl(H.rustLight, 0.15, 0.17, 0.05, 0, 0.94, 0, 10, torso); // cổ áo đỏ cam
  // Dải lưng đỏ cam dài buông bên hông trái (+x).
  p.cyl(H.rust, 0.19, 0.19, 0.08, 0, 0.6, 0, 10, torso);
  const tail = p.box(H.rust, 0.09, 0.42, 0.035, 0.19, 0.4, 0.08, torso);
  tail.rotation.z = -0.08;
  p.box(H.rustDark, 0.09, 0.06, 0.04, 0.198, 0.2, 0.08, torso);
  // Túi tròn bên hông.
  p.ball(H.skinLight, 0.12, 0.24, 0.5, -0.06, 1, 1, 0.8, torso);
  // Tay: tay áo kem, bàn tay da; cổ tay phải (-x) đeo la bàn nhỏ và dây móc.
  const mkArm = (s: number): Group => {
    const arm = grp(torso, s * 0.23, 0.95, 0);
    p.cyl(H.boneLight, 0.055, 0.06, 0.25, 0, -0.12, 0, 8, arm);
    p.ball(H.skinLight, 0.05, 0, -0.27, 0.01, 1, 1, 1, arm);
    return arm;
  };
  const armR = mkArm(-1);
  const armL = mkArm(1);
  const wrist = p.cyl(H.mustard, 0.055, 0.055, 0.035, 0, -0.22, 0, 10, armR);
  wrist.rotation.z = Math.PI / 2;
  p.ball(H.boneLight, 0.035, -0.045, -0.22, 0, 1, 1, 1, armR);
  p.rod(H.rustDark, new Vector3(0, -0.24, 0.05), new Vector3(0.05, -0.08, 0.12), 0.025, armR); // dây móc
  // Đầu: mặt da sáng, tóc nâu, khăn đỏ cam buộc sau với hai đuôi, bím tóc lệch vai phải (-x).
  const head = grp(torso, 0, 1.25, 0);
  p.ball(H.skinLight, 0.175, 0, 0, 0.01, 1, 1, 1, head);
  p.eye(-0.068, -0.025, 0.164, 0.032, head);
  p.eye(0.068, -0.025, 0.164, 0.032, head);
  p.ball(H.brownDark, 0.18, 0, 0.0, -0.06, 1, 1, 0.9, head);
  p.dome(H.rust, 0.19, 0, 0.04, -0.01, 0.8, head).rotation.x = -0.15; // khăn trùm đỉnh đầu
  p.cyl(H.rustLight, 0.18, 0.18, 0.04, 0, 0.08, 0.0, 12, head); // nếp khăn ngang trán
  const k1 = p.cone(H.rustDark, 0.055, 0.17, 0.06, 0.04, -0.22, 5, head);
  k1.rotation.set(-1.9, 0, 0.5);
  const k2 = p.cone(H.rust, 0.055, 0.15, -0.05, 0.02, -0.23, 5, head);
  k2.rotation.set(-2.0, 0, -0.4);
  const braid = grp(head, -0.16, -0.13, -0.07);
  for (const [y, r] of [[0, 0.055], [-0.1, 0.05], [-0.19, 0.045]] as const) p.ball(H.brownDark, r, 0, y, 0, 1, 1, 1, braid);
  p.ball(H.rustLight, 0.035, 0, -0.26, 0, 1, 0.7, 1, braid); // nơ buộc đuôi bím
  p.mergeUnits([torso, legL, legR, armL, armR]);
  return walkPose({ legL, legR, armL, armR, torso }, 0.6, 0.5, 0.022, p.body);
}

export function buildHero(body: HeroBodyId, p: PetParts): PetPose {
  return body === 'nu' ? buildNu(p) : buildNam(p);
}
