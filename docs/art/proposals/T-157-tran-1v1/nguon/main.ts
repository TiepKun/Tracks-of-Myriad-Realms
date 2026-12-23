import * as T from 'three';
import { Kit, U, grp, rnd } from './kit';
import { bo, cu, nam, oc } from './pets';
import type { Pet } from './pets';
import { world } from './world';
const q = new URLSearchParams(location.search); const ST = q.get('s') ?? 'A'; // A viền mực, B tô mềm
const SS = Number(q.get('ss') ?? 2), W = 1280, H = 720;
U.px.value.set(W * SS, H * SS); U.line.value = ST === 'A' ? 2.6 * SS : 0; U.soft.value = ST === 'A' ? 0.035 : 0.42; U.rim.value = ST === 'A' ? 0.3 : 0.55;
const cv = document.getElementById('g') as HTMLCanvasElement; const gl = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.setPixelRatio(1); gl.setSize(W, H, false);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, W / H, 0.1, 200); const env = world(scene);
const OUR = new T.Vector3(-1.5, 0, 0.9), FOE = new T.Vector3(2.35, 0, -3.3);
const c = cu(), b = bo(), n = nam(); const face = Math.atan2(FOE.x - OUR.x, FOE.z - OUR.z);
for (const p of [c, n]) { p.root.position.copy(OUR); p.root.rotation.y = 2.72; scene.add(p.root); } n.root.scale.setScalar(1);
b.root.position.copy(FOE); b.root.rotation.y = face + Math.PI + 0.12; b.root.scale.setScalar(1.12); scene.add(b.root);
const shade = (p: T.Vector3, r: number) => { const m = new T.Mesh(new T.CircleGeometry(r, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){gl_FragColor=vec4(.36,.18,.26,.5*k*smoothstep(1.,.72,length(u)));}' })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.035, p.z); m.renderOrder = 1; scene.add(m); return m; };
const s1 = shade(OUR, 1.0), s2 = shade(FOE, 1.05);
// ---- hiệu ứng ----
const fx = grp(scene); const add = (col: number, o = 1) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide });
const starG = (R: number, r: number, k: number) => { const s = new T.Shape(); for (let i = 0; i < k * 2; i++) { const a = (i / (k * 2)) * Math.PI * 2 + Math.PI / 2, d = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } return new T.ShapeGeometry(s); };
const layer = (g: T.BufferGeometry, cols: [number, number][], p: T.Object3D) => cols.map(([cc, s], i) => { const m = new T.Mesh(g, add(cc)); m.scale.setScalar(s); m.renderOrder = 20 + i; m.position.z = i * 0.01; m.material.depthTest = false; p.add(m); return m; });
const needle = grp(fx); layer(starG(0.95, 0.13, 2), [[0x5a2a4a, 1.12], [0xff8a3c, 1], [0xffe27a, 0.72], [0xffffff, 0.4]], needle);
const arcs = [0, 1, 2].map((i) => { const g = grp(fx); const m = new T.Mesh(new T.RingGeometry(0.62 + i * 0.2, 0.7 + i * 0.2, 48, 1, 0, 3.6), add([0xfff1b0, 0xff9a3c, 0xc79bff][i]!, 0.95)); m.renderOrder = 19; m.material.depthTest = false; g.add(m); return g; });
const trail = Array.from({ length: 14 }, (_, i) => { const m = new T.Mesh(starG(0.2, 0.05, 2), add([0xffe27a, 0xff8a3c, 0xd0a6ff][i % 3]!)); m.renderOrder = 18; fx.add(m); return m; });
const burst = grp(fx); const bL = [...layer(starG(1.7, 0.55, 8), [[0xff7a3c, 1], [0xffd84a, 0.8], [0xffffff, 0.52]], burst)]; const wave = new T.Mesh(new T.RingGeometry(0.9, 1, 64), add(0xfff1c0)); wave.renderOrder = 22; wave.material.depthTest = false; burst.add(wave);
const R = rnd(5); const shards = Array.from({ length: 22 }, (_, i) => { const m = new T.Mesh(starG(0.16 + R() * 0.12, 0.05, i % 2 ? 2 : 4), add([0xffe27a, 0xff8a3c, 0xffffff, 0xc79bff][i % 4]!)); m.renderOrder = 23; m.material.depthTest = false; m.userData = { a: R() * 6.28, v: 1.3 + R() * 1.6 }; burst.add(m); return m; });
const orb = grp(fx); layer(new T.CircleGeometry(0.42, 40), [[0xffb03a, 1.25], [0xffe27a, 1], [0xffffff, 0.6]], orb).forEach((m, i) => (m.material.opacity = [0.35, 0.8, 1][i]!)); const ray = layer(starG(1.15, 0.12, 6), [[0xffe9a0, 1]], orb)[0]!;
const beam = [[0.3, 0xffb03a, 0.45], [0.17, 0xffe27a, 0.85], [0.08, 0xffffff, 1]].map(([r, cc, o], i) => { const m = new T.Mesh(new T.CylinderGeometry(r!, r! * 1.7, 1, 20, 1, true), add(cc!, o!)); m.renderOrder = 18 + i; fx.add(m); return m; });
const swap = grp(fx); layer(new T.CircleGeometry(0.5, 40), [[0xff9a8a, 1.3], [0xfff1c0, 1], [0xffffff, 0.62]], swap).forEach((m, i) => (m.material.opacity = [0.4, 0.9, 1][i]!));
const pops = Array.from({ length: 16 }, (_, i) => { const m = new T.Mesh(starG(0.17, 0.06, 4), add([0xfff1c0, 0xff8a7a, 0x9be08a][i % 3]!)); m.renderOrder = 24; fx.add(m); return m; });
// ---- hậu kỳ: siêu mẫu + quầng sáng ----
const rt = new T.WebGLRenderTarget(W * SS, H * SS, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
const post = new T.ShaderMaterial({ depthTest: false, uniforms: { m: { value: rt.texture }, k: { value: ST === 'A' ? 0.05 : 0.11 }, w: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D m;uniform float k,w;vec3 g(float l){vec3 s=vec3(0.);float e=exp2(l)/${(W * SS).toFixed(1)};for(int i=0;i<8;i++){float a=float(i)*.785;s+=max(textureLod(m,u+vec2(cos(a),sin(a)*1.78)*e*1.2,l).rgb-.78,0.);}return s/8.;}
void main(){vec3 c=textureLod(m,u,${(Math.log2(SS)).toFixed(2)}*.7).rgb;vec3 b=g(4.)+g(5.5)+g(7.);c+=b*k*2.2;float v=distance(u,vec2(.5,.52));c*=1.-.22*smoothstep(.42,.85,v);c=mix(c,vec3(1.,.97,.88),w);gl_FragColor=vec4(c,1.);}` });
const ps = new T.Scene(); ps.add(new T.Mesh(new T.PlaneGeometry(2, 2), post)); const pc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const draw = () => { gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null); gl.render(ps, pc); };
// ---- chân dung ----
const portrait = (p: Pet, y: number, d: number) => { const s = new T.Scene(); s.background = new T.Color(0xffe3b0); const old = p.root.parent!, pos = p.root.position.clone(), ry = p.root.rotation.y; p.root.position.set(0, 0, 0); p.root.rotation.y = 0.35; p.pose(0.3, 0); s.add(p.root); const cc = new T.PerspectiveCamera(28, 1, 0.1, 50); cc.position.set(0, y + 0.25, d); cc.lookAt(0, y, 0); const o = U.px.value.clone(), l = U.line.value; U.px.value.set(256, 256); U.line.value = l ? 4 : 0; gl.setSize(256, 256, false); gl.setRenderTarget(null); gl.render(s, cc); const u = cv.toDataURL(); gl.setSize(W, H, false); U.px.value.copy(o); U.line.value = l; old.add(p.root); p.root.position.copy(pos); p.root.rotation.y = ry; return u; };
const img = { cu: portrait(c, 1.35, 3.9), bo: portrait(b, 1.0, 4.6), nam: portrait(n, 0.95, 4.6), oc: (() => { const o = oc(); scene.add(o.root); const u = portrait(o, 0.95, 5.0); scene.remove(o.root); return u; })() };
const $ = (id: string) => document.getElementById(id)!; document.querySelectorAll<HTMLImageElement>('img[data-p]').forEach((i) => { const k = i.dataset.p as string; i.src = (img as any)[k]; });
// ---- dòng thời gian ----
const ss = (a: number, z: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (z - a))); return k * k * (3 - 2 * k); }; const win = (a: number, z: number, t: number) => t >= a && t < z; const pulse = (a: number, m: number, z: number, t: number) => ss(a, m, t) * (1 - ss(m, z, t)); const mix = (a: number, z: number, k: number) => a + (z - a) * k;
export const T0 = { hit1: 3.35, charge: 4.3, hit2: 5.15, out: 7.3, in: 7.75, charge3: 8.7, hit3: 9.5, end: 11 };
const face2 = (o: T.Object3D) => o.quaternion.copy(cam.quaternion); const v = new T.Vector3(), a3 = new T.Vector3(), b3 = new T.Vector3();
function shot(from: T.Vector3, to: T.Vector3, t: number, hit: number, k: number) { const on = win(hit - 0.16, hit + 0.42, t); const g = ss(hit - 0.16, hit - 0.02, t); beam.forEach((m) => { m.visible = on; if (!on) return; v.copy(to).sub(from); const L = v.length() * g; m.position.copy(from).addScaledVector(v.normalize(), L / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), v); const w = (1 - ss(hit + 0.12, hit + 0.42, t)) * (1 + Math.sin(t * 60) * 0.12) * k; m.scale.set(w, L, w); }); }
function seek(t: number) {
  env.tick(t); const camA = ss(2.1, 2.7, t) * (1 - ss(3.9, 4.4, t)), camB = ss(4.3, 4.8, t) * (1 - ss(5.6, 6.1, t)) + ss(8.7, 9.1, t) * (1 - ss(10, 10.5, t));
  const sh = (h: number, p: number) => (win(h, h + 0.38, t) ? Math.sin((t - h) * 70) * (1 - (t - h) / 0.38) * p : 0); const S = sh(T0.hit1, 0.07) + sh(T0.hit2, 0.07) + sh(T0.hit3, 0.03);
  cam.position.set(mix(0.15, 0.3, camA) - camB * 0.25 + Math.sin(t * 0.5) * 0.04 + S, mix(1.72, 1.6, camA) + S * 0.6, mix(6.5, 6.0, camA) + camB * 0.1); cam.lookAt(mix(0.35, 0.6, camA) - camB * 0.35 + S * 0.6, 1.42, -2.6); cam.updateMatrixWorld();
  const actC = pulse(2.35, 2.85, 3.5, t), actB = pulse(4.1, 4.9, 5.5, t) + pulse(8.5, 9.25, 9.85, t);
  const out = ss(T0.out - 0.25, T0.out + 0.1, t), inn = ss(T0.in - 0.05, T0.in + 0.12, t);
  c.pose(t, actC); b.pose(t, actB); const guard = ss(8.4, 8.7, t) * (1 - ss(10.2, 10.6, t)); n.pose(t, pulse(T0.in, T0.in + 0.16, T0.in + 0.42, t));
  c.root.visible = out < 0.98; c.root.scale.setScalar(Math.max(0.01, 1 - out)); c.root.position.set(OUR.x + sh(T0.hit2, 0.12) - pulse(T0.hit2, T0.hit2 + 0.12, T0.hit2 + 0.5, t) * 0.28, out * 0.9, OUR.z + pulse(T0.hit2, T0.hit2 + 0.12, T0.hit2 + 0.5, t) * 0.22);
  n.root.visible = inn > 0.01; const sq = 1 + Math.sin(Math.max(0, t - T0.in) * 16) * 0.16 * Math.exp(-Math.max(0, t - T0.in) * 5); n.root.scale.set(inn * (2 - sq), inn * sq, inn * (2 - sq)); n.root.position.set(OUR.x + sh(T0.hit3, 0.05), 0, OUR.z);
  const kb = pulse(T0.hit1, T0.hit1 + 0.12, T0.hit1 + 0.55, t); b.root.position.set(FOE.x + kb * 0.4 + sh(T0.hit1, 0.14), kb * 0.15, FOE.z - kb * 0.5);
  c.flash(win(T0.hit2, T0.hit2 + 0.09, t) ? 0.95 : 0); b.flash(win(T0.hit1, T0.hit1 + 0.09, t) ? 0.95 : 0); n.flash(win(T0.hit3, T0.hit3 + 0.06, t) ? 0.5 : 0); if (out > 0 && out < 1) c.flash(out);
  (s1.material as T.ShaderMaterial).uniforms.k!.value = Math.max(1 - out, inn) * (1 - actC * 0.4); s1.scale.setScalar(1 - actC * 0.25); (s2.material as T.ShaderMaterial).uniforms.k!.value = 0.8;
  // Kim Xoáy
  a3.set(OUR.x + 0.5, 2.2, OUR.z - 0.4); b3.set(FOE.x, 1.35, FOE.z + 0.3); const f = Math.min(1, Math.max(0, (t - 2.9) / (T0.hit1 - 2.9))), ch = ss(2.45, 2.85, t); needle.visible = win(2.45, T0.hit1, t); v.copy(a3).lerp(b3, f * f); v.y += Math.sin(f * Math.PI) * 0.3; needle.position.copy(v); face2(needle); needle.rotateZ(t * 26); needle.scale.setScalar(ch * mix(0.75, 1.15, f));
  arcs.forEach((g, i) => { g.visible = needle.visible; g.position.copy(v); face2(g); g.rotateZ(-t * (16 + i * 5) + i * 2); g.scale.setScalar(ch * (1.4 - ch * 0.4) * mix(0.8, 1.1, f)); });
  trail.forEach((m, i) => { const g = f - 0.05 - i * 0.045; m.visible = needle.visible && g > 0; if (!m.visible) return; m.position.copy(a3).lerp(b3, g * g); m.position.y += Math.sin(g * Math.PI) * 0.3 + Math.sin(i * 2.4) * 0.22; m.position.x += Math.cos(i * 1.9) * 0.2; face2(m); m.rotateZ(i + t * 8); m.scale.setScalar(1.5 - i * 0.08); });
  const hits: [number, T.Vector3, number][] = [[T0.hit1, b3.clone(), 1], [T0.hit2, new T.Vector3(OUR.x + 0.2, 1.25, OUR.z - 0.5), 0.72], [T0.hit3, new T.Vector3(OUR.x + 0.55, 1.35, OUR.z - 0.7), 0.42]]; const h = hits.find(([z]) => win(z, z + 0.6, t)); burst.visible = !!h;
  if (h) { const k = (t - h[0]) / 0.6; burst.position.copy(h[1]); face2(burst); burst.scale.setScalar(h[2]); bL.forEach((m, i) => { m.scale.setScalar([1, 0.8, 0.52][i]! * mix(0.55, 1.15, ss(0, 0.25, k))); m.rotation.z = 0.2 + k * 0.3; m.material.opacity = 1 - ss(0.22, 0.5, k); }); wave.scale.setScalar(0.4 + 2.0 * ss(0, 0.9, k)); wave.material.opacity = 1 - k; shards.forEach((m) => { const { a, v: vv } = m.userData as { a: number; v: number }; const d = vv * ss(-0.1, 0.9, k) * 1.25; m.position.set(Math.cos(a) * d, Math.sin(a) * d - k * k * 0.4, 0.05); m.rotation.z = a + k * 5; m.scale.setScalar(1.2 * (1 - k)); }); }
  const lampP = new T.Vector3(); b.root.updateMatrixWorld(true); lampP.set(FOE.x - 0.05, 2.15, FOE.z + 0.35); orb.position.copy(lampP); face2(orb); const cg = win(4.1, T0.hit2 + 0.2, t) ? ss(4.1, 4.9, t) * (1 - ss(T0.hit2, T0.hit2 + 0.2, t)) : win(8.5, T0.hit3 + 0.2, t) ? ss(8.5, 9.3, t) * (1 - ss(T0.hit3, T0.hit3 + 0.2, t)) : 0; orb.visible = cg > 0.01; orb.scale.setScalar(cg * (0.95 + Math.sin(t * 40) * 0.06)); ray.rotation.z = t * 3;
  beam.forEach((m) => (m.visible = false)); if (win(4.9, 5.8, t)) shot(lampP, hits[1]![1], t, T0.hit2, 1); if (win(9.2, 10.1, t)) shot(lampP, hits[2]![1], t, T0.hit3, 1);
  // đổi pet
  const sw = pulse(T0.out - 0.15, T0.out + 0.12, T0.in + 0.2, t); swap.visible = sw > 0.01; swap.position.set(OUR.x, 1.0 + Math.sin(ss(T0.out, T0.in, t) * Math.PI) * 0.4, OUR.z + 0.1); face2(swap); swap.scale.setScalar(sw * 1.5);
  pops.forEach((m, i) => { const k = (t - T0.in) / 0.7; m.visible = k > 0 && k < 1; const a = (i / 16) * 6.28; m.position.set(OUR.x + Math.cos(a) * (0.7 + k * 1.4), 0.3 + Math.sin(k * 3.1) * (0.5 + (i % 3) * 0.3), OUR.z + Math.sin(a) * (0.7 + k)); face2(m); m.scale.setScalar(1.7 * (1 - k)); });
  post.uniforms.w!.value = pulse(T0.hit1 - 0.02, T0.hit1 + 0.04, T0.hit1 + 0.16, t) * 0.22; draw(); hud(t, guard);
}
const toScreen = (x: number, y: number, z: number) => { v.set(x, y, z).project(cam); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H] as const; };
function hud(t: number, _g: number) {
  const o = (id: string, on: number, dx = 0, dy = 0) => { const e = $(id); e.style.opacity = String(on); e.style.transform = `translate(${dx}px,${dy}px)`; e.style.visibility = on < 0.01 ? 'hidden' : 'visible'; };
  const ours = t < T0.in - 0.2 ? 'cu' : 'nam'; document.body.dataset.o = ours;
  const foeHp = mix(32, 17, ss(T0.hit1, T0.hit1 + 0.4, t)), cuHp = mix(42, 32, ss(T0.hit2, T0.hit2 + 0.4, t)), namHp = mix(36, 26, ss(T0.hit3, T0.hit3 + 0.4, t));
  const bar = (id: string, hp: number, mx: number) => { $(id).style.width = `${(hp / mx) * 100}%`; $(id + 't').textContent = `${Math.round(hp)}/${mx}`; }; bar('fh', foeHp, 32); if (ours === 'cu') bar('oh', cuHp, 42); else bar('oh', namHp, 36);
  $('on').textContent = ours === 'cu' ? 'Cú La Bàn' : 'Nấm Ô'; $('oe').textContent = ours === 'cu' ? 'Dị Tinh' : 'Mầm'; $('oe').className = 'el ' + ours; ($('op') as HTMLImageElement).src = (img as any)[ours];
  const f = ours === 'cu' ? (t < 2.3 ? 1 : 0) : 0; $('of').innerHTML = [0, 1].map((i) => `<i class="${i < f ? 'on' : ''}"></i>`).join('');
  document.querySelectorAll<HTMLElement>('.mini').forEach((e) => { const id = e.dataset.m!; e.classList.toggle('cur', id === ours); const p = { cu: cuHp / 42, nam: namHp / 36, oc: 1 }[id]!; (e.querySelector('b') as HTMLElement).style.width = p * 100 + '%'; });
  const menu = (1 - ss(2.05, 2.25, t)) + ss(6.0, 6.25, t) * (1 - ss(7.0, 7.15, t)) + ss(10.35, 10.6, t); const mv = ss(1.0, 1.2, t) * (1 - ss(2.05, 2.2, t)), tm = ss(6.45, 6.65, t) * (1 - ss(7.0, 7.15, t)); o('menu', Math.min(1, menu) * (1 - Math.max(mv, tm)), (1 - Math.min(1, menu)) * 60); o('moves', mv, (1 - mv) * 40); o('team', tm, (1 - tm) * 40);
  $('bt1').classList.toggle('hot', t < 1.0 || t > 10.35); $('bt2').classList.toggle('hot', win(6.2, 6.5, t)); $('mv2').classList.toggle('hot', t >= 1.5); $('mv1').classList.toggle('hot', t < 1.5); $('tm2').classList.toggle('hot', t >= 6.8); 
  const it = t < T0.hit1 ? 'Sắp dùng <b>Tia Đèn</b> · 10' : t < 6 ? 'Đang dùng <b>Tia Đèn</b>' : t < 10.3 ? 'Sắp dùng <b>Tia Đèn</b> · 10' : 'Sắp <b>Gom Sáng</b> · nghỉ'; $('fi').innerHTML = it;
  const say = win(2.2, 3.7, t) ? 'Cú La Bàn dùng <b>Kim Xoáy</b>!' : win(4.1, 5.7, t) ? 'Bọ Đèn dùng <b>Tia Đèn</b>!' : win(7.05, 8.4, t) ? 'Đổi sang <b>Nấm Ô</b>. Mất lượt này!' : win(8.5, 10.1, t) ? 'Bọ Đèn dùng <b>Tia Đèn</b>!' : ''; $('say').innerHTML = say; o('say', say ? 1 : 0);
  const dm = (id: string, h: number, p: readonly [number, number], tx: string) => { const k = (t - h) / 0.95; const e = $(id); e.style.visibility = k > 0 && k < 1 ? 'visible' : 'hidden'; e.textContent = tx; const s = 1 + 0.7 * (1 - ss(0, 0.16, k)); e.style.left = p[0] + 'px'; e.style.top = p[1] - ss(0, 0.6, k) * 46 + 'px'; e.style.opacity = String(1 - ss(0.75, 1, k)); e.style.transform = `translate(-50%,-50%) scale(${s})`; };
  dm('d1', T0.hit1 + 0.05, toScreen(FOE.x + 0.2, 2.3, FOE.z), '15'); if (t < 7) dm('d2', T0.hit2 + 0.05, toScreen(OUR.x + 0.3, 2.2, OUR.z), '10'); else dm('d2', T0.hit3 + 0.05, toScreen(OUR.x + 0.4, 2.0, OUR.z), '10');
}
(window as any).seek = seek; (window as any).READY = true; seek(Number(q.get('t') ?? 0.4));
