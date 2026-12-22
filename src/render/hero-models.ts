import { Group, Vector3 } from 'three';
import { PetParts, withUnits } from './pets/PetModel';
import type { PetPose } from './pets/PetModel';
import {
  ARM_RAD,
  BOB_M,
  HERO_IDLE_KEYS,
  HERO_KEYS,
  LEAN_RAD,
  LIFT_M,
  RISE_SH,
  RISE_SY,
  RUN_ARM_BIAS,
  RUN_TRIM,
  T_M,
  WRIST_RAD,
} from './gait-defs';
import { DEFAULT_OUTFIT } from '../core/data/outfits';
import type { OutfitId } from '../core/data/outfits';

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

/** Chiều cao (m) từ chân đến đỉnh của bộ khởi đầu, dùng để test. */
export const HERO_HEIGHT: Record<HeroBodyId, number> = { nam: 1.46, nu: 1.5 };

/** Chiều cao (m) của từng bộ (nón nhọn cao hơn mũ vành), dùng để test. */
export const OUTFIT_HEIGHT: Record<OutfitId, Record<HeroBodyId, number>> = {
  'nguoi-lang-thang': HERO_HEIGHT,
  'non-tan-rung': { nam: 1.54, nu: 1.65 },
  'trum-re-dem': { nam: 1.5, nu: 1.56 },
};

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

/**
 * Pose dùng chung theo khung T-150 B (T-152): đi 16 khung, chạy 14 khung, đứng yên 12 khung. Chỉ biến đổi nhóm có sẵn
 * (thân, bốn chi, cả `body`) nên không thêm mesh. Về đúng tư thế nghỉ khi mẫu là null hoặc amp = 0.
 */
function walkPose(L: Limbs, legLen: number, who: HeroBodyId, body: Group): PetPose {
  const legY = L.legL.position.y;
  const limbs = [L.legL, L.legR, L.armL, L.armR];
  const pose: PetPose = (s) => {
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
    L.torso.position.y = 0;
    L.torso.rotation.x = 0;
    for (const g of limbs) g.rotation.set(0, 0, 0);
    L.legL.position.y = legY;
    L.legR.position.y = legY;
    if (!s || s.amp === 0) return;
    const a = s.amp;
    if (s.gait === 'idle') {
      const k = HERO_IDLE_KEYS[s.frame];
      if (!k) return;
      body.scale.set(1 + k.rise * RISE_SH, 1 - k.rise * RISE_SY, 1 + k.rise * RISE_SH);
      L.armR.rotation.x = L.armL.rotation.x = -k.wrist * WRIST_RAD;
      return;
    }
    const run = s.gait === 'chay';
    const k = HERO_KEYS[run ? 'chay' : 'di'][s.frame];
    if (!k) return;
    const tr = run ? RUN_TRIM[who] : { stride: 1, lean: 1 };
    const bias = run ? RUN_ARM_BIAS : 0;
    L.torso.position.y = -k.bob * BOB_M * a;
    L.torso.rotation.x = k.lean * tr.lean * LEAN_RAD * a;
    L.armR.rotation.x = (-k.swing * ARM_RAD + bias) * a;
    L.armL.rotation.x = (k.swing * ARM_RAD + bias) * a;
    L.legR.rotation.x = -Math.atan2(k.nearDx * tr.stride * T_M, legLen) * a;
    L.legR.position.y = legY + k.nearLift * tr.stride * LIFT_M * a;
    L.legL.rotation.x = -Math.atan2(k.farDx * tr.stride * T_M, legLen) * a;
    L.legL.position.y = legY + k.farLift * tr.stride * LIFT_M * a;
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
  return walkPose({ legL, legR, armL, armR, torso }, 0.4, 'nam', p.body);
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
  return walkPose({ legL, legR, armL, armR, torso }, 0.52, 'nu', p.body);
}

// T-125. Hai bộ đổi dáng (T-105 C) cho cả nam và nữ. Cùng khung (chân, tay, đầu, nhóm hoạt ảnh) như bộ khởi đầu, chỉ đổi phần che thân và đầu:
// mọi bộ đều theo đúng đơn vị hoạt ảnh (torso, legL, legR, armL, armR) nên khung chuyển động T-124 áp như cũ và số lượt vẽ không đổi.
const L = {
  // Nón Tán Rừng (dải xanh lá của sheet)
  leafPale: 0xd8ef91,
  leaf: 0xa5d671,
  leafMid: 0x65ac70,
  leafDeep: 0x416b59,
  // Trùm Rễ Đêm (dải tím đen)
  lilac: 0xb79aea,
  violet: 0x886aa5,
  violetDark: 0x764397,
  night: 0x48384f,
  gold: 0xffe465,
} as const;

interface Frame {
  legs: [Group, Group];
  arms: [Group, Group];
  torso: Group;
  head: Group;
}

interface Dims {
  legX: number;
  legY: number;
  headY: number;
  headR: number;
  faceZ: number;
  eye: { x: number; y: number; z: number; r: number };
  armX: number;
  armY: number;
  /** Phần che thân: đỉnh vai, gấu, bán kính ở vai và ở gấu. */
  capeTopY: number;
  capeHemY: number;
  capeTopR: number;
  capeHemR: number;
}

const DIMS: Record<HeroBodyId, Dims> = {
  nam: {
    legX: 0.1, legY: 0.4, headY: 1.14, headR: 0.19, faceZ: 0.01,
    eye: { x: 0.075, y: -0.03, z: 0.178, r: 0.035 }, armX: 0.27, armY: 0.9, capeTopY: 0.97, capeHemY: 0.38, capeTopR: 0.17, capeHemR: 0.33,
  },
  nu: {
    legX: 0.105, legY: 0.52, headY: 1.25, headR: 0.175, faceZ: 0.01,
    eye: { x: 0.068, y: -0.025, z: 0.164, r: 0.032 }, armX: 0.23, armY: 0.95, capeTopY: 1.0, capeHemY: 0.5, capeTopR: 0.15, capeHemR: 0.27,
  },
};

/** Khung chung: chân, tay, đầu có mặt và tóc. `pants`/`boots`/`sleeve` là màu của bộ; áo trong (tunic) do bộ vẽ thêm. */
function frame(p: PetParts, body: HeroBodyId, c: { pants: number; boots: number; sole: number; sleeve: number }): Frame {
  const d = DIMS[body];
  const legs = grp(p.body, 0, 0, 0);
  const mk = (s: number): Group => {
    const leg = grp(legs, s * d.legX, d.legY, 0);
    if (body === 'nam') {
      p.cyl(c.pants, 0.075, 0.085, 0.3, 0, -0.14, 0, 8, leg);
      p.box(c.boots, 0.16, 0.13, 0.26, 0, -0.3, 0.04, leg);
      p.box(c.sole, 0.16, 0.03, 0.26, 0, -0.37, 0.04, leg);
    } else {
      p.cyl(c.pants, 0.085, 0.11, 0.38, 0, -0.2, 0, 8, leg);
      p.box(c.boots, 0.15, 0.1, 0.24, 0, -0.45, 0.04, leg);
      p.box(c.sole, 0.15, 0.025, 0.24, 0, -0.5, 0.04, leg);
    }
    return leg;
  };
  const legR = mk(-1);
  const legL = mk(1);
  const torso = grp(p.body, 0, 0, 0);
  const mkArm = (s: number): Group => {
    const arm = grp(torso, s * d.armX, d.armY, 0);
    p.cyl(c.sleeve, 0.055, body === 'nam' ? 0.065 : 0.06, 0.26, 0, -0.12, 0, 8, arm);
    p.ball(H.skinLight, body === 'nam' ? 0.055 : 0.05, 0, body === 'nam' ? -0.28 : -0.27, 0.01, 1, 1, 1, arm);
    return arm;
  };
  const armR = mkArm(-1);
  const armL = mkArm(1);
  const head = grp(torso, 0, d.headY, 0);
  p.ball(H.skinLight, d.headR, 0, 0, d.faceZ, 1, 1, 1, head);
  p.eye(-d.eye.x, d.eye.y, d.eye.z, d.eye.r, head);
  p.eye(d.eye.x, d.eye.y, d.eye.z, d.eye.r, head);
  p.ball(H.brownDark, d.headR + 0.005, 0, body === 'nam' ? 0.04 : 0, -0.06, 1, 1, 0.9, head); // tóc sau
  return { legs: [legL, legR], arms: [armL, armR], torso, head };
}

/** Áo choàng hình chuông nhiều tầng từ vai tới gối: mỗi tầng một màu, gấu xẻ răng (lá hoặc gai). */
function tiers(p: PetParts, torso: Group, body: HeroBodyId, cols: [number, number, number], teeth: [number, number], toothH: number): void {
  const d = DIMS[body];
  const h = d.capeTopY - d.capeHemY;
  const r = (t: number): number => d.capeTopR + (d.capeHemR - d.capeTopR) * t; // t: 0 ở vai, 1 ở gấu
  const cuts = [0, 0.38, 0.7, 1];
  for (let i = 0; i < 3; i++) {
    const a = cuts[i] as number;
    const b = cuts[i + 1] as number;
    const th = (b - a) * h;
    const overlap = i < 2 ? 0.012 : 0; // tầng trên chồng nhẹ xuống tầng dưới: thấy mép từng tầng
    p.cyl(cols[i] as number, r(a) + 0.005, r(b) + (i < 2 ? 0.012 : 0), th + overlap, 0, d.capeTopY - (a + b) * 0.5 * h - overlap / 2, 0, 12, torso);
  }
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = d.capeHemR + 0.005;
    const t = p.cone(teeth[i % 2] as number, 0.058, toothH, Math.sin(a) * rr, d.capeHemY + 0.01 - toothH / 2, Math.cos(a) * rr, 4, torso);
    t.rotation.set(Math.PI, a, 0); // mũi chĩa xuống
  }
}

/** Nón Tán Rừng: nón lá nhọn viền nhạt có sọc sáng phía trước, áo choàng lá ba tầng, khăn cam ở cổ. Thấy rõ mặt dưới vành nón. */
function buildRungMua(p: PetParts, body: HeroBodyId): PetPose {
  const d = DIMS[body];
  const f = frame(p, body, { pants: H.khaki, boots: H.brownDark, sole: H.brown, sleeve: L.leafDeep });
  const { torso, head } = f;
  p.cyl(L.leafDeep, d.capeTopR - 0.01, d.capeTopR + 0.02, d.capeTopY - d.capeHemY, 0, (d.capeTopY + d.capeHemY) / 2, 0, 10, torso); // áo trong
  tiers(p, torso, body, [L.leafMid, L.leaf, L.leafMid], [L.leafPale, L.leaf], 0.1);
  p.cyl(L.leafPale, d.capeTopR + 0.025, d.capeTopR + 0.05, 0.06, 0, d.capeTopY - 0.02, 0, 10, torso); // cổ áo lá sáng
  // Khăn cam ở cổ (nam) hoặc cổ áo kem + nơ cam (nữ), như bản vẽ.
  if (body === 'nam') {
    p.ball(H.rustLight, 0.05, 0.02, d.capeTopY - 0.06, 0.17, 1, 1, 0.8, torso); // nút khăn cam trước ngực
  } else {
    p.cyl(H.boneLight, 0.13, 0.14, 0.05, 0, d.capeTopY + 0.03, 0, 10, torso);
    p.ball(H.rust, 0.04, 0, d.capeTopY - 0.03, 0.14, 1, 1, 0.8, torso);
  }
  if (body === 'nu') {
    const braid = grp(head, -0.16, -0.13, -0.07);
    for (const [y, r] of [[0, 0.055], [-0.1, 0.05], [-0.19, 0.045]] as const) p.ball(H.brownDark, r, 0, y, 0, 1, 1, 1, braid);
    p.ball(H.rustLight, 0.035, 0, -0.26, 0, 1, 0.7, 1, braid);
  } else p.ball(H.brownDark, 0.07, 0, -0.1, -0.2, 1, 1.3, 1, head); // búi thấp
  // Nón: nón nhọn xanh lá (đủ sẫm để tách khỏi nền cỏ), mép vành nhạt, sọc sáng chạy xuống phía trước. Vành vừa phải để vẫn thấy mặt từ camera 3/4.
  const rad = body === 'nam' ? 0.33 : 0.31;
  const hh = 0.3;
  const baseY = 0.15;
  p.cyl(L.leafPale, 0.3 * rad, rad + 0.005, 0.035, 0, baseY - 0.01, 0, 14, head); // mép vành
  p.cone(L.leafMid, rad, hh, 0, baseY + hh / 2, 0, 14, head);
  p.cone(L.leafDeep, rad * 0.5, hh * 0.55, 0, baseY + hh * 0.72, -0.02, 10, head); // tầng sẫm gần đỉnh, lệch ra sau
  const slope = Math.atan2(rad, hh);
  const stripe = p.box(L.leafPale, 0.06, Math.hypot(rad, hh) * 0.9, 0.03, 0, baseY + hh / 2, rad / 2 + 0.012, head);
  stripe.rotation.x = -slope;
  p.ball(L.leafPale, 0.03, 0, baseY + hh + 0.005, 0, 1, 1, 1, head); // nụ ở đỉnh nón
  p.mergeUnits([torso, f.legs[0], f.legs[1], f.arms[0], f.arms[1]]);
  return walkPose({ legL: f.legs[0], legR: f.legs[1], armL: f.arms[0], armR: f.arms[1], torso }, d.legY, body, p.body);
}

/**
 * Trùm Rễ Đêm: mũ trùm và áo choàng tím đen, gai nhọn ở vai. Mũ trùm che mặt và tối trên nền hang tím, nên: mép mũ viền tím nhạt (lilac),
 * mặt vẫn lộ ra (chỗ mặt chọc qua vỏ mũ thành khung mở), có dải bóng sẫm ngang trán, gấu áo xẻ gai có viền sáng, khóa vàng ở cổ.
 */
function buildHangGai(p: PetParts, body: HeroBodyId): PetPose {
  const d = DIMS[body];
  const f = frame(p, body, { pants: L.night, boots: H.khakiDark, sole: H.brownDark, sleeve: L.violetDark });
  const { torso, head } = f;
  p.cyl(L.night, d.capeTopR - 0.01, d.capeTopR + 0.02, d.capeTopY - d.capeHemY, 0, (d.capeTopY + d.capeHemY) / 2, 0, 10, torso); // áo trong tối
  tiers(p, torso, body, [L.violetDark, L.violet, L.violetDark], [L.lilac, L.night], 0.12);
  // Viền sáng chạy dọc mép áo trước và gấu (đọc được trên nền tím).
  const hemRing = p.cyl(L.lilac, d.capeHemR + 0.012, d.capeHemR + 0.012, 0.025, 0, d.capeHemY + 0.025, 0, 12, torso);
  hemRing.scale.set(1, 1, 1);
  const frontLen = Math.hypot(d.capeHemR - d.capeTopR, d.capeTopY - d.capeHemY);
  const front = p.box(L.lilac, 0.035, frontLen * 0.9, 0.02, 0, (d.capeTopY + d.capeHemY) / 2, (d.capeTopR + d.capeHemR) / 2 + 0.018, torso);
  front.rotation.x = Math.atan2(d.capeHemR - d.capeTopR, d.capeTopY - d.capeHemY);
  // Choàng vai: vòng rộng hơn ở vai, gai chĩa ra hai bên.
  p.cyl(L.violet, d.capeTopR + 0.07, d.capeTopR + 0.13, 0.1, 0, d.capeTopY - 0.03, 0, 12, torso);
  p.cyl(L.lilac, d.capeTopR + 0.135, d.capeTopR + 0.135, 0.02, 0, d.capeTopY - 0.08, 0, 12, torso); // viền choàng vai
  for (const s of [-1, 1]) {
    const thorn = p.cone(L.lilac, 0.045, 0.2, s * (d.armX - 0.02), d.capeTopY + 0.03, -0.03, 5, torso);
    thorn.rotation.z = -s * 0.65;
    const t2 = p.cone(L.violet, 0.035, 0.14, s * (d.armX - 0.08), d.capeTopY + 0.08, -0.1, 5, torso);
    t2.rotation.set(-0.5, 0, -s * 0.35);
  }
  p.ball(L.gold, 0.04, 0, d.capeTopY - 0.02, d.capeTopR + 0.07, 1, 1, 0.8, torso); // khóa vàng
  if (body === 'nu') p.ball(H.rust, 0.035, 0.06, d.capeTopY - 0.1, d.capeTopR + 0.08, 1, 1, 0.8, torso); // chút cam ở cổ như bản vẽ
  else p.ball(H.rust, 0.04, -0.05, d.capeTopY - 0.1, d.capeTopR + 0.08, 1, 1, 0.8, torso);
  // Mũ trùm: vỏ cầu lệch ra sau; mặt chọc qua phía trước tạo khung mở. Vòng viền = hộp nhỏ dọc giao tuyến hai cầu.
  const R = d.headR;
  const dz = -0.26 * R;
  const rh = 1.16 * R;
  p.ball(L.violetDark, rh, 0, 0.02, dz, 1, 1, 1, head);
  const zc = (rh * rh - R * R - dz * dz + d.faceZ * d.faceZ) / (2 * (d.faceZ - dz)); // mặt phẳng giao hai cầu
  const rho = Math.sqrt(Math.max(0.0001, R * R - (zc - d.faceZ) ** 2));
  const arc: number[] = [];
  for (let a = -35; a <= 215; a += 25) arc.push((a * Math.PI) / 180); // phía trên và hai bên, chừa cằm
  for (const a of arc) {
    const b = p.box(L.lilac, 0.065, 0.05, 0.05, Math.cos(a) * rho, Math.sin(a) * rho + 0.01, zc + 0.012, head);
    b.rotation.z = a + Math.PI / 2;
  }
  p.box(L.night, rho * 1.5, 0.05, 0.05, 0, rho * 0.5, zc + 0.04, head); // bóng sẫm ngang trán, dưới viền trên
  const tip = p.cone(L.violetDark, 0.09, 0.22, 0, 0.14, -0.14, 6, head); // chóp mũ gập ra sau
  tip.rotation.x = -1.05;
  p.ball(L.gold, 0.025, 0, 0.27, -0.25, 1, 1, 1, head); // hạt vàng ở chóp mũ
  p.mergeUnits([torso, f.legs[0], f.legs[1], f.arms[0], f.arms[1]]);
  return walkPose({ legL: f.legs[0], legR: f.legs[1], armL: f.arms[0], armR: f.arms[1], torso }, d.legY, body, p.body);
}

export function buildHero(body: HeroBodyId, p: PetParts, outfit: OutfitId = DEFAULT_OUTFIT): PetPose {
  if (outfit === 'non-tan-rung') return buildRungMua(p, body);
  if (outfit === 'trum-re-dem') return buildHangGai(p, body);
  return body === 'nu' ? buildNu(p) : buildNam(p);
}
