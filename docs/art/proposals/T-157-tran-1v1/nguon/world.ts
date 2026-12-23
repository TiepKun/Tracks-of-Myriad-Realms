import * as T from 'three';
import { Kit, U, cel, grp, rnd } from './kit';
/** Rừng Mưa Ngược: sân đá cổ, rễ khổng lồ mọc ngược, đảo treo, thác chảy lên. */
export function world(scene: T.Scene): { tick(t: number): void } {
  const R = rnd(11); const k = new Kit(scene, { ink: null });
  const sky = new T.Mesh(new T.SphereGeometry(90, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
void main(){vec3 q=normalize(d);float y=q.y;vec3 c=mix(vec3(1.,.80,.58),vec3(1.,.86,.62),smoothstep(-.02,.12,y));c=mix(c,vec3(.66,.88,.82),smoothstep(.10,.34,y));c=mix(c,vec3(.50,.80,.80),smoothstep(.3,.7,y));
float s=distance(q,normalize(vec3(.12,.13,-1.)));c=mix(c,vec3(1.,.97,.82),smoothstep(.26,.0,s)*.7);
vec2 u=vec2(q.x/(-q.z+.001)*3.+t*.01,y*9.);float f=fb(u);float m=smoothstep(.50,.60,f);vec3 cl=mix(vec3(1.,.74,.66),vec3(1.,.98,.92),smoothstep(.0,.16,fb(u+vec2(-.12,.22))-f+.10));c=mix(c,cl,m*smoothstep(.02,.12,y)*.92);gl_FragColor=vec4(c,1.);}` }));
  scene.add(sky);
  // sân đá
  const tiles = grp(scene); const C = [0xd9ad7e, 0xcf9a6e, 0xe3bd8b, 0xc88f68, 0xd8a883];
  k.add(new T.BoxGeometry(26, 0.2, 19), 0x9b7a5c, { p: [1, -0.16, -2.5] });
  for (let i = -9; i <= 11; i++) for (let j = -9; j <= 6; j++) { const w = 1.16, x = i * 1.22 + (j & 1) * 0.6, z = j * 1.12 - 0.8, d = Math.hypot(x - 0.6, z + 1.5); if (d > 8.6 + R() * 1.4) continue;
    k.add(new T.BoxGeometry(w * (0.95 + R() * 0.05), 0.14, 1.05), C[(R() * 5) | 0]!, { p: [x, -0.07 + (R() - 0.5) * 0.035, z], r: [(R() - 0.5) * 0.014, (R() - 0.5) * 0.02, 0], c2: 0xa77b5a }, tiles); }
  for (const [rad, th, c] of [[5.0, 0.07, 0xff9a62], [4.7, 0.03, 0xfff0c4]] as number[][]) k.add(new T.RingGeometry(rad!, rad! + th!, 72), c!, { p: [0.6, 0.02, -1.4], r: [-Math.PI / 2, 0, 0] });
  // đồi cỏ
  k.add(new T.CylinderGeometry(60, 60, 0.4, 48), 0x86c24e, { p: [0, -0.42, -20], c2: 0x6fb14b });
  const hill = (x: number, z: number, r: number, h: number, c: number) => k.add(new T.SphereGeometry(r, 26, 14), c, { p: [x, -0.5, z], s: [1, h / r, 0.7], c2: 0x5fae5a });
  hill(-14, -15, 8, 3, 0x8fce5c); hill(15, -17, 10, 3.6, 0xa5d95f); hill(2, -27, 15, 3.4, 0xb8e070); hill(-24, -27, 14, 6, 0xa3d86b); hill(27, -30, 15, 6.5, 0xb6de74);
  const tuft = (x: number, z: number, s: number, c = 0x7cc653) => { const g = grp(scene, x, -0.12, z); g.scale.setScalar(s); g.rotation.y = R() * 6; for (let i = 0; i < 7; i++) k.blade(i % 2 ? c : 0xb7e46d, 0.09, 0.6 + R() * 0.4, { r: [Math.PI + (R() - 0.5) * 0.9, 0, (i - 3) * 0.24], c2: 0xd8f08a }, g); };
  const flower = (x: number, z: number, c: number) => { k.tube(0x5fae5a, [[x, 0, z], [x + 0.05, 0.3, z], [x, 0.5, z]], 0.025, 0.02, {}, undefined, 6); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.ball(c, 0.09, { p: [x + Math.cos(a) * 0.1, 0.52 + Math.sin(a) * 0.1, z], s: [1, 1, 0.5] }); } k.ball(0xffd84a, 0.06, { p: [x, 0.52, z + 0.05] }); };
  for (let i = 0; i < 120; i++) { const a = R() * 6.28, d = 9.2 + R() * 5; const x = 0.6 + Math.cos(a) * d * 1.15, z = -1.6 + Math.sin(a) * d; if (z > 3) continue; if (R() < 0.62) tuft(x, z, 0.7 + R() * 0.7); else flower(x, z, [0xff7a6b, 0xffb03a, 0xff9ecb, 0xfff1c9][(R() * 4) | 0]!); }
  const leafy = (x: number, y: number, z: number, r: number, pal: number[], n = 14, parent?: T.Object3D) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, e = R() * 1.3 - 0.2, q = r * (0.34 + R() * 0.2), g = new T.SphereGeometry(q, 22, 16), p = g.getAttribute('position'); const ph = R() * 9; for (let v = 0; v < p.count; v++) { const m = 1 + 0.02 * Math.sin(p.getX(v) * 9 / r + ph) * Math.sin(p.getY(v) * 8 / r + ph) * Math.sin(p.getZ(v) * 9 / r); p.setXYZ(v, p.getX(v) * m, p.getY(v) * m, p.getZ(v) * m); } g.computeVertexNormals(); k.add(g, pal[(R() * pal.length) | 0]!, { p: [x + Math.cos(a) * r * 0.62, y + Math.sin(e) * r * 0.62, z + Math.sin(a) * r * 0.45], c2: pal[0] }, parent); } };
  const tree = (x: number, z: number, h: number, r: number, pal: number[]) => { const b = (R() - 0.5) * 1.2; k.tube(0x9a5f4c, [[x, -0.3, z], [x + b * 0.4, h * 0.4, z], [x + b, h, z]], 0.42 * r / 2, 0.18 * r / 2); for (const s of [-1, 1]) k.tube(0x9a5f4c, [[x + s * 0.7 * r / 2, -0.3, z + 0.3], [x + s * 0.2, 0.5, z], [x, 1.2, z]], 0.22 * r / 2, 0.1, {}, undefined, 10); leafy(x + b, h + r * 0.4, z, r, pal, 26); };
  const PK = [0xf0676a, 0xff8f7a, 0xffb199], GR = [0x5fb765, 0x86cf62, 0xb5e36e], YL = [0xf0a238, 0xffc44d, 0xffe17a];
  tree(-7.2, -8.6, 3.4, 2.1, PK); tree(-11.5, -12, 4.6, 2.9, GR); tree(8.6, -10.8, 3.8, 2.2, YL); tree(13.5, -11.5, 4.6, 3, PK); tree(-3.6, -15.5, 3.6, 2.2, YL); tree(4.6, -19, 4.2, 2.6, GR); tree(-17, -20, 6, 4, PK); tree(19, -21, 6, 4, GR); tree(10.5, -24, 5, 3.2, PK);
  // vòm rễ cổ và rễ mọc ngược từ trời xuống
  const RT = 0xa8674f, RL = 0xc98562; const root = (pts: number[][], a: number, b: number, c = RT) => k.tube(c, pts, a, b, { c2: 0x7a4650 }, undefined, 40);
  root([[-5.6, -0.4, -11.5], [-5.4, 3.4, -11.6], [-2.4, 6.0, -11.8], [1.8, 6.2, -11.8], [4.4, 3.8, -11.6], [5.0, -0.4, -11.4]], 0.75, 0.62); root([[-6.4, -0.4, -11], [-5, 4.4, -11.2], [-1, 6.9, -11.4], [3, 6.2, -11.5], [5.8, 2.6, -11.2], [6.4, -0.4, -11]], 0.36, 0.3, RL); root([[-4.6, -0.4, -10.8], [-5.2, 2.2, -11], [-3.6, 5.4, -11.2], [0, 6.6, -11.2], [2, 7.6, -11.4]], 0.24, 0.1, 0xe0a070);
  for (const [x, y] of [[-3.8, 5.6], [-0.4, 6.8], [3.0, 5.9], [-5.6, 3.2], [5.2, 3.0]] as number[][]) leafy(x!, y!, -11, 0.95, GR, 6);
  for (const x of [-2.6, -0.8, 1.2, 2.8]) { const l = 0.9 + R(); k.tube(0x5fae5a, [[x, 6, -11], [x + 0.1, 6 - l * 0.5, -10.9], [x, 6 - l, -10.9]], 0.05, 0.03, {}, undefined, 10); k.ball(0xffe07a, 0.16, { p: [x, 5.9 - l, -10.9], c2: 0xffa63c }); }
  for (const [x, z, l, r] of [[-9.5, -9, 5.5, 0.8], [-6.2, -14, 4.2, 0.6], [9.8, -8.5, 4.6, 0.7], [14, -14, 6, 1], [-15, -16, 7, 1.2]] as number[][]) root([[x!, 13, z!], [x! + 0.6, 13 - l! * 0.5, z!], [x! - 0.2, 12.6 - l!, z! + 0.3], [x! + 0.7, 11.6 - l!, z! + 0.4]], r!, 0.05, RL);
  // đảo treo + thác chảy ngược
  const falls: T.ShaderMaterial[] = [];
  const isle = (x: number, y: number, z: number, r: number, pal: number[]) => { const g = new T.ConeGeometry(r, r * 1.5, 9, 5), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const m = 0.86 + R() * 0.26; p.setXYZ(i, p.getX(i) * m, p.getY(i), p.getZ(i) * m); } const m2 = g.toNonIndexed(); m2.computeVertexNormals(); k.add(m2, 0xd9966e, { p: [x, y - r * 0.75, z], r: [Math.PI, 0, 0], c2: 0xa56358 }); k.ball(0x9bd45e, r * 1.02, { p: [x, y - 0.05, z], s: [1, 0.24, 1], c2: 0x62b050 }); leafy(x, y + r * 0.55, z, r * 0.62, pal, 8); };
  isle(-9, 8.2, -24, 2.2, PK); isle(12.5, 9.0, -30, 2.8, GR); isle(-20, 11, -38, 3.6, YL); isle(7.6, 7.0, -40, 2, PK);
  const fall = (x: number, y0: number, y1: number, z: number, w: number) => { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float t;float h(float x){return fract(sin(x*91.7)*4375.5);}void main(){float c=floor(u.x*14.);float s=fract(u.y*(1.5+h(c))-t*(.5+h(c+3.)*.5)+h(c+7.));float l=smoothstep(.0,.5,s)*smoothstep(1.,.7,s);vec3 k=mix(vec3(.72,.93,.90),vec3(1.,1.,.96),l);float e=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);gl_FragColor=vec4(k,e*(.72+.25*l)*smoothstep(1.,.86,u.y));}` }); falls.push(m); const q = new T.Mesh(new T.PlaneGeometry(w, y1 - y0), m); q.position.set(x, (y0 + y1) / 2, z); scene.add(q); for (let i = 0; i < 6; i++) k.ball(0xfffdf0, 0.35 + R() * 0.3, { p: [x + (i - 2.5) * w * 0.22, y0 + 0.1, z + 0.3] }); };
  fall(1.0, 2.0, 11, -33, 2.4); fall(12.4, 3, 7.4, -29.6, 1.5); fall(-9, 2.4, 6.8, -23.8, 1.2);
  // cột đá cổ, đèn
  const pillar = (x: number, z: number, h: number) => { k.add(new T.BoxGeometry(1.15, 0.4, 1.15), 0xdcae84, { p: [x, 0.1, z], c2: 0xa77b5a }); k.cyl(0xf0cfa2, 0.38, 0.44, h, { p: [x, h / 2, z], c2: 0xc18f6c }, undefined, 10); k.add(new T.TorusGeometry(0.42, 0.06, 8, 20), 0xff9a62, { p: [x, h * 0.66, z], r: [Math.PI / 2, 0, 0] }); k.add(new T.BoxGeometry(1.05, 0.28, 1.05), 0xe9c79a, { p: [x, h + 0.1, z] }); k.star(0xffc64a, 0.24, 0.08, 4, 0.05, { p: [x, h * 0.4, z + 0.42] }); leafy(x, h + 0.35, z, 0.55, GR, 5); };
  pillar(-5.4, -6.6, 2.5); pillar(6.6, -7.4, 2.9); pillar(-8.3, -4.0, 1.7);
  for (const [x, z, s] of [[-6.6, -5.0, 0.8], [7.8, -6.0, 1], [-9.4, -6.6, 1.3], [9.6, -5.2, 0.7]] as number[][]) { k.cyl(0xfff3d2, 0.1 * s!, 0.15 * s!, 0.8 * s!, { p: [x!, 0.35 * s!, z!] }); k.add(new T.SphereGeometry(0.5 * s!, 24, 12, 0, 6.3, 0, 1.57), 0xff7a5c, { p: [x!, 0.7 * s!, z!], c2: 0xd64a55, s: [1, 0.8, 1] }); for (let i = 0; i < 5; i++) k.ball(0xfff3d2, 0.07 * s!, { p: [x! + Math.sin(i * 1.4) * 0.34 * s!, 0.95 * s!, z! + Math.cos(i * 1.4) * 0.32 * s!] }); }
  // mưa rơi ngược
  const N = 150, rain = new T.InstancedMesh(new T.BoxGeometry(0.018, 0.5, 0.018), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, depthWrite: false }), N); rain.frustumCulled = false; scene.add(rain);
  const D = Array.from({ length: N }, () => [(R() - 0.5) * 22, R() * 9, -9 + R() * 11, 2.4 + R() * 2] as const); const m = new T.Matrix4();
  // gộp cảnh tĩnh để vẽ nhanh
  return { tick(t) { (sky.material as T.ShaderMaterial).uniforms.t!.value = t; falls.forEach((f) => (f.uniforms.t!.value = t)); D.forEach((d, i) => { m.makeTranslation(d[0], (d[1] + d[3] * t) % 9, d[2]); rain.setMatrixAt(i, m); }); rain.instanceMatrix.needsUpdate = true; } };
}
