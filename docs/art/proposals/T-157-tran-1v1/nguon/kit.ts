import * as T from 'three';
T.ColorManagement.enabled = false;
export type Style = 'A' | 'B' | 'C';
export const U = {
  light: { value: new T.Vector3(-0.45, 0.8, 0.55).normalize() },
  soft: { value: 0.03 }, rim: { value: 0.35 }, px: { value: new T.Vector2(1280, 720) }, line: { value: 1.6 }, flat: { value: 0 },
};
const V = `varying vec3 vN;varying vec3 vP;varying vec3 vC;varying float vY;attribute vec3 tint;
void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vP=w.xyz;vC=tint;vY=position.y;gl_Position=projectionMatrix*viewMatrix*w;}`;
const F = `varying vec3 vN;varying vec3 vP;varying vec3 vC;
uniform vec3 light;uniform float soft,rim,flash,fogK,glow;
void main(){vec3 n=normalize(vN);vec3 v=normalize(cameraPosition-vP);float d=dot(n,light);
float a=smoothstep(-.05-soft,-.05+soft,d),b=smoothstep(.62-soft*2.,.62+soft*2.,d);
vec3 sh=vC*vec3(.66,.52,.68)+vec3(.03,.0,.05);
vec3 c=mix(sh,vC,a);c=mix(c,min(vC*1.07+vec3(.035,.03,.01),1.),b);
float r=pow(1.-max(dot(n,v),0.),3.);c+=rim*r*vec3(1.,.85,.6)*smoothstep(-.3,.4,d);
c=mix(c,vC,glow);c=mix(c,vec3(1.,.98,.9),flash);
float f=fogK*clamp((distance(cameraPosition,vP)-13.)/46.,0.,.7);c=mix(c,vec3(1.,.86,.68),f);
gl_FragColor=vec4(c,1.);}`;
export function cel(o: { fog?: number; glow?: number } = {}) {
  return new T.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: { light: U.light, soft: U.soft, rim: U.rim, flash: { value: 0 }, fogK: { value: o.fog ?? 1 }, glow: { value: o.glow ?? 0 } } });
}
/** Viền mực: đẩy đỉnh theo pháp tuyến trong không gian màn, vẽ mặt sau. */
export function ink(color = 0x3a2a3f) {
  return new T.ShaderMaterial({ side: T.BackSide, uniforms: { px: U.px, line: U.line, c: { value: new T.Color(color) }, flash: { value: 0 } },
    vertexShader: `uniform vec2 px;uniform float line;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec2 q=normalize(n.xy+vec2(1e-5));p.xy+=q*line*2./px*p.w;gl_Position=p;}`,
    fragmentShader: `uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}` });
}
export const rnd = (seed: number) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const col = new T.Color();
export function tint(g: T.BufferGeometry, c: number, c2?: number): T.BufferGeometry {
  const n = g.getAttribute('position').count, a = new Float32Array(n * 3), p = g.getAttribute('position');
  g.computeBoundingBox(); const { min, max } = g.boundingBox!; const A = new T.Color(c), B = new T.Color(c2 ?? c);
  for (let i = 0; i < n; i++) { const k = (p.getY(i) - min.y) / Math.max(1e-6, max.y - min.y); col.copy(B).lerp(A, k); a.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('tint', new T.BufferAttribute(a, 3)); return g;
}
type O = { p?: number[]; r?: number[]; s?: number[]; c2?: number };
/** Nhóm khối: mỗi khối thêm lưới màu và (nếu là nhân vật) lưới viền. */
export class Kit {
  mat: T.ShaderMaterial; line: T.ShaderMaterial | null;
  constructor(readonly root: T.Object3D, o: { fog?: number; ink?: number | null } = {}) { this.mat = cel({ fog: o.fog ?? 1 }); this.line = o.ink === null ? null : ink(o.ink); }
  add(g: T.BufferGeometry, c: number, o: O = {}, parent: T.Object3D = this.root): T.Mesh {
    tint(g, c, o.c2); const m = new T.Mesh(g, this.mat);
    if (this.line) m.add(new T.Mesh(g, this.line));
    m.position.set(...((o.p ?? [0, 0, 0]) as [number, number, number])); m.rotation.set(...((o.r ?? [0, 0, 0]) as [number, number, number])); m.scale.set(...((o.s ?? [1, 1, 1]) as [number, number, number]));
    parent.add(m); return m;
  }
  ball(c: number, r: number, o: O = {}, parent?: T.Object3D) { return this.add(new T.SphereGeometry(r, 28, 20), c, o, parent); }
  /** Lông vũ/lá: phiến dẹt gốc ở (0,0,0), nhọn dần theo -y. */
  blade(c: number, w: number, len: number, o: O = {}, parent?: T.Object3D) {
    const g = new T.SphereGeometry(1, 16, 16), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (1 - y) / 2; const wd = Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * Math.pow(k, 0.75))) * 0.98 + 0.04; const l = Math.hypot(p.getX(i), p.getZ(i)) || 1; p.setXYZ(i, (p.getX(i) / l) * wd * w, -k * len, (p.getZ(i) / l) * wd * w * 0.28); }
    g.computeVertexNormals(); return this.add(g, c, o, parent);
  }
  tube(c: number, pts: number[][], r0: number, r1: number, o: O = {}, parent?: T.Object3D, seg = 28) {
    const cv = new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(q[0], q[1], q[2]))); const g = new T.TubeGeometry(cv, seg, 1, 9);
    const p = g.getAttribute('position'); const c0 = new T.Vector3();
    for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, c0); const r = r0 + (r1 - r0) * (i / seg); for (let j = 0; j <= 9; j++) { const n = i * 10 + j; p.setXYZ(n, c0.x + (p.getX(n) - c0.x) * r, c0.y + (p.getY(n) - c0.y) * r, c0.z + (p.getZ(n) - c0.z) * r); } }
    return this.add(g, c, o, parent);
  }
  cyl(c: number, a: number, b: number, h: number, o: O = {}, parent?: T.Object3D, seg = 24) { return this.add(new T.CylinderGeometry(a, b, h, seg), c, o, parent); }
  cone(c: number, r: number, h: number, o: O = {}, parent?: T.Object3D, seg = 16) { return this.add(new T.ConeGeometry(r, h, seg), c, o, parent); }
  star(c: number, R: number, r: number, n: number, d: number, o: O = {}, parent?: T.Object3D) {
    const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
    return this.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, o, parent);
  }
}
export const grp = (parent: T.Object3D, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
