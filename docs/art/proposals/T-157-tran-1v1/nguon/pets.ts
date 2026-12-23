import * as T from 'three';
import { Kit, grp } from './kit';
export interface Pet { root: T.Group; flash(k: number): void; pose(t: number, act: number): void; h: number }
const flashOf = (k: Kit) => (v: number) => { k.mat.uniforms.flash!.value = v; };
const eye = (k: Kit, p: T.Object3D, x: number, y: number, z: number, r: number, ry = 0) => {
  const g = grp(p, x, y, z); g.rotation.y = ry; const ln = k.line; k.line = null;
  k.ball(0x33203a, r, { s: [0.82, 1.1, 0.45] }, g); k.ball(0xf28a2e, r * 0.62, { p: [0, -r * 0.35, r * 0.24], s: [0.9, 0.8, 0.4] }, g); k.ball(0xffffff, r * 0.32, { p: [-r * 0.25, r * 0.42, r * 0.4], s: [1, 1, 0.4] }, g); k.line = ln; };

/** Cú La Bàn: nhìn từ sau vẫn có điểm nhấn (lớp lông, hoa gió vàng trên lưng, đuôi xòe). */
export function cu(): Pet {
  const root = new T.Group(), k = new Kit(root, { fog: 0 }); const b = grp(root);
  const LI = 0xb497ee, VI = 0x8a63c9, DK = 0x5f3a98, GO = 0xffc64a, CR = 0xfff3d2, CO = 0xff7a5c;
  k.ball(LI, 0.62, { p: [0, 0.82, 0], s: [1, 1.12, 0.92], c2: 0x9d7ce0 }, b);
  k.ball(CR, 0.5, { p: [0, 0.74, 0.26], s: [0.92, 1.08, 0.75] }, b);
  // lớp lông lưng
  for (let row = 0; row < 4; row++) { const n = 5 - (row % 2), y = 1.12 - row * 0.19; for (let i = 0; i < n; i++) { const a = Math.PI + (i - (n - 1) / 2) * 0.36, R = [0.5, 0.585, 0.6, 0.56][row]!;
    k.blade(row % 2 ? 0xa584e6 : 0xc6adf6, 0.17, 0.36, { p: [Math.sin(a) * R, y + 0.06, Math.cos(a) * R * 0.94], r: [-0.1, a, 0], c2: row % 2 ? VI : LI }, b); } }
  // hoa gió vàng sau lưng
  const emb = grp(b, 0, 0.98, -0.72); emb.rotation.set(0.1, Math.PI, 0);
  k.add(new T.TorusGeometry(0.17, 0.026, 8, 32), GO, {}, emb); k.star(GO, 0.27, 0.07, 4, 0.04, {}, emb); k.star(CO, 0.14, 0.05, 4, 0.06, { r: [0, 0, Math.PI / 4] }, emb);
  // đầu
  const head = grp(b, 0, 1.5, 0.05);
  k.ball(LI, 0.52, { s: [1.14, 0.9, 1], c2: 0xa584e6 }, head);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.blade(CR, 0.15, 0.36, { p: [Math.sin(a) * 0.4, -0.2, Math.cos(a) * 0.36], r: [-0.55, a, 0], c2: 0xf6d9a4 }, head); }
  k.ball(CR, 0.42, { p: [0, -0.05, 0.22], s: [1.12, 0.9, 0.78] }, head);
  for (const s of [-1, 1]) { eye(k, head, s * 0.24, 0.02, 0.51, 0.125, s * 0.3);
    const e = grp(head, s * 0.36, 0.26, -0.02); e.rotation.set(-0.35, 0, -s * 0.5 + Math.PI); k.blade(DK, 0.13, 0.62, { c2: 0x7d4fbd }, e); k.blade(GO, 0.07, 0.36, { p: [0, -0.1, 0.05] }, e); k.blade(VI, 0.08, 0.44, { r: [0, 0, s * 0.4], p: [0, 0.02, -0.03] }, e); }
  k.blade(DK, 0.12, 0.42, { p: [0, 0.42, 0.18], r: [-2.2, Math.PI, 0] }, head);
  k.cone(0xff9a3c, 0.075, 0.2, { p: [0, -0.1, 0.6], r: [2.0, 0, 0] }, head);
  k.line && k.ball(0x7f57c6, 0.5, { p: [0, 0.09, -0.05], s: [1.13, 0.82, 1.0], c2: 0x9a78dc }, head);
  // la bàn ngực
  k.cyl(GO, 0.17, 0.17, 0.07, { p: [0, 0.82, 0.66], r: [1.5, 0, 0] }, b); k.cyl(0xfffaf0, 0.125, 0.125, 0.08, { p: [0, 0.82, 0.67], r: [1.5, 0, 0] }, b);
  // cánh
  const wings = [-1, 1].map((s) => { const w = grp(b, s * 0.56, 1.14, -0.02); k.ball(VI, 0.2, { s: [0.8, 1, 1.1] }, w);
    for (let i = 0; i < 6; i++) k.blade(i % 2 ? VI : 0x7a50ba, 0.13 - i * 0.004, 0.62 + i * 0.09, { p: [s * 0.04, 0.04, -0.02 - i * 0.075], r: [0.1 + i * 0.13, s * 1.25, 0], c2: DK }, w);
    for (let i = 0; i < 4; i++) k.blade(LI, 0.12, 0.34, { p: [s * 0.09, 0.08, 0.02 - i * 0.1], r: [0.1 + i * 0.12, s * 1.25, 0], c2: GO }, w); return w; });
  // đuôi xòe
  const tail = grp(b, 0, 0.5, -0.5); tail.rotation.x = 0.75; for (let i = -2; i <= 2; i++) k.blade(i % 2 ? VI : DK, 0.13, 0.72 - Math.abs(i) * 0.08, { r: [0, 0, i * 0.3], p: [i * 0.05, 0, -Math.abs(i) * 0.02], c2: i % 2 ? GO : 0x8a63c9 }, tail);
  for (const s of [-1, 1]) { k.cyl(0xffa94d, 0.05, 0.05, 0.22, { p: [s * 0.24, 0.12, 0.08] }, b); for (const a of [-0.5, 0, 0.5]) k.ball(0xffa94d, 0.07, { p: [s * 0.24 + Math.sin(a) * 0.12, 0.05, 0.12 + Math.cos(a) * 0.12], s: [0.7, 0.6, 1.4] }, b); }
  return { root, h: 2.1, flash: flashOf(k), pose(t, act) {
    const br = Math.sin(t * 2.6); b.position.y = Math.max(0, br) * 0.02 + act * 0.55; b.scale.set(1 - br * 0.012, 1 + br * 0.02, 1);
    head.rotation.set(-act * 0.2, -0.85 + Math.sin(t * 1.1) * 0.12, Math.sin(t * 1.3) * 0.05); tail.rotation.x = 0.75 + br * 0.06 + act * 0.5;
    const flap = act > 0.02 ? 1.7 * act + Math.sin(t * 24) * 0.45 * act : 0; wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (0.16 + br * 0.04 + flap); }); emb.rotation.z = act * 6; } };
}

/** Bọ Đèn: cánh vỏ bạc hà mở, cánh màng, đèn vàng ở đuôi cong. */
export function bo(): Pet {
  const root = new T.Group(), k = new Kit(root, { fog: 0 }); const b = grp(root, 0, 0.55, 0);
  const MI = 0x7fe0b8, MD = 0x2fa57f, ML = 0xc9f7dc, CR = 0xfff3d2, DK = 0x4a2f4f, YE = 0xffd84a, CO = 0xff7a5c;
  k.ball(CR, 0.4, { s: [0.95, 0.72, 1.35], c2: 0xf0b98a }, b);
  for (let i = 0; i < 3; i++) k.add(new T.TorusGeometry(0.35 - i * 0.02, 0.03, 8, 28), 0xf2a66b, { p: [0, -0.02, 0.16 - i * 0.24], s: [1, 0.76, 1] }, b);
  const shells = [-1, 1].map((s) => { const g = grp(b, s * 0.05, 0.24, 0.3); k.ball(MI, 0.42, { p: [s * 0.2, 0.02, -0.42], s: [0.68, 0.46, 1.32], c2: MD }, g);
    for (const z of [-0.16, -0.46, -0.74]) k.ball(MD, 0.13, { p: [s * 0.24, 0.17, z], s: [1.1, 0.35, 0.55] }, g); k.ball(YE, 0.055, { p: [s * 0.24, 0.215, -0.46], s: [1, 0.4, 1] }, g); return g; });
  const wings = [-1, 1].map((s) => { const g = grp(b, s * 0.12, 0.26, 0.1); g.rotation.order = 'YXZ'; const ln = k.line; k.blade(ML, 0.26, 1.15, { r: [0, 0, s * 1.9], s: [1, 1, 0.3] }, g); k.blade(0xfff6c8, 0.18, 0.85, { r: [0.5, 0, s * 1.6], s: [1, 1, 0.3] }, g); k.line = ln; return g; });
  const head = grp(b, 0, 0.1, 0.62); k.ball(CR, 0.35, { s: [1.12, 0.98, 0.95], c2: 0xffdfae }, head);
  k.ball(MI, 0.33, { p: [0, 0.13, -0.06], s: [1.16, 0.8, 0.98] }, head); k.ball(CO, 0.06, { p: [-0.25, -0.12, 0.22], s: [1, 0.6, 0.5] }, head); k.ball(CO, 0.06, { p: [0.25, -0.12, 0.22], s: [1, 0.6, 0.5] }, head);
  for (const s of [-1, 1]) { eye(k, head, s * 0.165, 0.0, 0.29, 0.115, s * 0.35); k.tube(DK, [[s * 0.1, 0.35, 0.02], [s * 0.2, 0.62, 0.1], [s * 0.42, 0.72, 0.24], [s * 0.52, 0.6, 0.34]], 0.035, 0.022, {}, head); k.ball(YE, 0.065, { p: [s * 0.53, 0.57, 0.35] }, head); }
  for (const s of [-1, 1]) [0.28, 0, -0.28].forEach((z, i) => k.tube(DK, [[s * 0.25, -0.16, z], [s * 0.52, -0.2, z + 0.05], [s * 0.5, -0.5, z + 0.1 - i * 0.05]], 0.045, 0.03, {}, b, 14));
  k.tube(MD, [[0, 0, -0.45], [0, 0.05, -0.85], [0, 0.45, -1.02], [0, 0.85, -0.8]], 0.17, 0.07, {}, b);
  const lamp = grp(b, 0, 0.98, -0.62); k.cone(DK, 0.17, 0.14, { p: [0, 0.2, 0] }, lamp); const orb = k.ball(YE, 0.23, { c2: 0xff9d3c }, lamp); (orb.material as any) = k.mat;
  k.add(new T.TorusGeometry(0.2, 0.025, 8, 24), DK, { r: [Math.PI / 2, 0, 0] }, lamp); k.cyl(DK, 0.09, 0.05, 0.08, { p: [0, -0.24, 0] }, lamp);
  return { root, h: 1.7, flash: flashOf(k), pose(t, act) { b.position.y = 0.72 + Math.sin(t * 2.3) * 0.06; b.rotation.x = -0.08 - act * 0.25; head.rotation.z = Math.sin(t * 1.4) * 0.06; lamp.scale.setScalar(1 + Math.sin(t * 4) * 0.03 + act * 0.25);
    shells.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.set(0.35 + act * 0.2, s * 0.3, s * 0.42); }); wings.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.z = s * Math.sin(t * 26) * 0.35; g.rotation.y = s * 0.5; }); } };
}

/** Nấm Ô: tán vươn hai tầng, chồi con, giọt mưa. */
export function nam(): Pet {
  const root = new T.Group(), k = new Kit(root, { fog: 0 }); const b = grp(root);
  const CO = 0xff6554, CD = 0xc93c4e, CR = 0xfff3d2, BL = 0x8fdcf0, MI = 0x74cf86;
  k.cyl(CR, 0.3, 0.42, 0.86, { p: [0, 0.45, 0], c2: 0xf3cd98 }, b); k.ball(CR, 0.42, { p: [0, 0.14, 0], s: [1, 0.42, 1], c2: 0xf3cd98 }, b);
  for (const s of [-1, 1]) { eye(k, b, s * 0.15, 0.52, 0.33, 0.1, s * 0.3); k.ball(CR, 0.12, { p: [s * 0.42, 0.44, 0.1], s: [1.2, 0.8, 0.8] }, b); k.ball(0xf3cd98, 0.13, { p: [s * 0.2, 0.05, 0.16], s: [1, 0.6, 1.3] }, b); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.blade(i % 2 ? MI : 0x9be08a, 0.13, 0.34, { p: [Math.sin(a) * 0.3, 0.78, Math.cos(a) * 0.3], r: [-0.55, a, 0], c2: 0x3f9d63 }, b); }
  const cap = grp(b, 0, 0.95, 0); const dome = (r: number, h: number, c: number, c2: number, y: number) => { const pts: T.Vector2[] = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.001, r * Math.pow(Math.cos(a), 0.8)), h * Math.sin(a))); } pts.unshift(new T.Vector2(r * 0.35, 0.05), new T.Vector2(r * 0.93, -0.05)); return k.add(new T.LatheGeometry(pts, 36), c, { p: [0, y, 0], c2 }, cap); };
  dome(0.92, 0.62, CO, CD, 0); const top = dome(0.5, 0.42, 0xff8468, CO, 0.52);
  for (const [a, h, r] of [[0.4, 0.25, 0.13], [1.5, 0.18, 0.1], [2.5, 0.3, 0.12], [3.4, 0.16, 0.14], [4.4, 0.27, 0.11], [5.4, 0.2, 0.13]] as number[][]) { const R = 0.92 * Math.pow(Math.cos(Math.asin(h! / 0.62)), 0.8); k.ball(CR, r!, { p: [Math.sin(a!) * R, h!, Math.cos(a!) * R], r: [0, a!, 0], s: [1, 0.9, 0.35] }, cap); }
  for (const a of [0.9, 2.9, 4.9]) k.ball(CR, 0.08, { p: [Math.sin(a) * 0.43, 0.68, Math.cos(a) * 0.43], r: [0, a, 0], s: [1, 0.9, 0.4] }, cap);
  const drops = [0.7, 2.2, 3.9, 5.5].map((a) => { const g = grp(cap, Math.sin(a) * 0.86, -0.12, Math.cos(a) * 0.86); k.ball(BL, 0.075, { s: [1, 1.35, 1] }, g); return g; });
  return { root, h: 2, flash: flashOf(k), pose(t, act) { const br = Math.sin(t * 2.8); b.scale.set(1 - br * 0.015, 1 + br * 0.025, 1 - br * 0.015); b.position.y = act * 0.3; cap.rotation.set(0, 0, Math.sin(t * 1.7) * 0.05); top.position.y = 0.52 + br * 0.015; drops.forEach((d, i) => (d.position.y = -0.12 + Math.sin(t * 2 + i) * 0.03)); } };
}

/** Ốc Bậc Thang (T-076 C): vỏ ba bậc đá có tinh thể và dây leo. */
export function oc(): Pet {
  const root = new T.Group(), k = new Kit(root, { fog: 0 }); const b = grp(root);
  const SK = 0xffc49a, CR = 0xfff3d2, OR = 0xe8874f, TOP = 0xffe0a0, CY = 0x8fe6dc, YE = 0xffd84a, VI = 0x5fb765, DK = 0x4a2f4f;
  k.ball(SK, 0.42, { p: [0, 0.2, 0], s: [0.95, 0.5, 2.1], c2: 0xf09a78 }, b); k.tube(SK, [[0, 0.25, 0.6], [0, 0.5, 0.85], [0, 0.85, 0.92]], 0.3, 0.26, {}, b);
  const head = grp(b, 0, 0.98, 0.95); k.ball(CR, 0.36, { s: [1.08, 0.95, 1], c2: 0xffdfae }, head);
  for (const s of [-1, 1]) { eye(k, head, s * 0.17, 0.02, 0.3, 0.11, s * 0.35); k.ball(0xff8a7a, 0.06, { p: [s * 0.26, -0.13, 0.22], s: [1, 0.6, 0.5] }, head); k.tube(DK, [[s * 0.12, 0.28, 0], [s * 0.2, 0.55, 0.05], [s * 0.4, 0.72, 0.02]], 0.04, 0.03, {}, head); k.ball(CY, 0.09, { p: [s * 0.42, 0.76, 0.02] }, head); }
  [[0.98, 0.42, 0.42, OR], [0.72, 0.38, 0.84, 0xdc9a5c], [0.46, 0.34, 1.22, 0xd08a62]].forEach(([w, h, y, c], i) => { const g = grp(b, 0, y!, -0.28 - i * 0.05); g.rotation.y = 0.12 * i; k.cyl(c!, w! * 0.66, w! * 0.72, h!, { r: [0, Math.PI / 4, 0], c2: 0xb4603f }, g, 4); k.cyl(TOP, w! * 0.72, w! * 0.72, 0.08, { p: [0, h! / 2, 0], r: [0, Math.PI / 4, 0] }, g, 4); k.cone(CY, 0.08, 0.3, { p: [w! * 0.42, h! / 2 + 0.17, w! * 0.42], r: [0, 0, -0.15] }, g, 5); k.cone(YE, 0.07, 0.24, { p: [-w! * 0.42, h! / 2 + 0.14, w! * 0.4], r: [0, 0, 0.15] }, g, 5); });
  k.tube(VI, [[-0.55, 0.3, 0.2], [-0.2, 0.65, 0.3], [0.25, 0.8, 0.15], [0.3, 1.15, -0.1]], 0.05, 0.035, {}, b); for (const p of [[-0.4, 0.5, 0.3], [0.05, 0.78, 0.28], [0.32, 1.0, 0.05]]) k.ball(0x9be08a, 0.1, { p, s: [1, 0.5, 1] }, b);
  return { root, h: 1.9, flash: flashOf(k), pose() {} };
}
