import { BoxGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CameraRig, PITCH_DEG, YAW_DEG, cameraBasis, snapDelta, sunHorizontal, viewHeightFor } from '../../src/render/CameraRig';
import { screenToWorldDir } from '../../src/render/Input';
import { inputToDir } from '../../src/core/world/move';
import { OcclusionFader } from '../../src/render/OcclusionFader';
import { cellCssFor, pixelLayout } from '../../src/render/PixelPass';

// Môi trường test là node: CameraRig chỉ cần một đối tượng có addEventListener.
const dom = { addEventListener() {}, removeEventListener() {} } as unknown as HTMLElement;

describe('T-101 bố cục pixel', () => {
  it('ô khoảng 4 px CSS ở 720p, 6 ở 1080p, kẹp [3, 8]', () => {
    expect(cellCssFor(720)).toBe(4);
    expect(cellCssFor(1080)).toBe(6);
    expect(cellCssFor(200)).toBe(3);
    expect(cellCssFor(4000)).toBe(8);
  });
  it('cạnh ô nguyên px thiết bị, render target dư 1 texel mỗi cạnh, tâm khớp', () => {
    for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 1], [1920, 1080, 1.5], [1280, 720, 1.25]] as const) {
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      const l = pixelLayout(bw, bh, h, dpr);
      expect(Number.isInteger(l.cell)).toBe(true);
      expect(l.rtW * l.cell).toBeGreaterThanOrEqual(bw + 2 * l.cell);
      expect(l.rtH * l.cell).toBeGreaterThanOrEqual(bh + 2 * l.cell);
      // tâm render target hiện đúng tâm màn (sai số tối đa 0,5 px do làm tròn)
      expect(Math.abs(l.baseX + (l.rtW / 2 - 1) * l.cell - bw / 2)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(l.baseY + (l.rtH / 2 - 1) * l.cell - bh / 2)).toBeLessThanOrEqual(0.5);
    }
    expect(pixelLayout(1280, 720, 720, 1)).toMatchObject({ cell: 4, rtW: 322, rtH: 182 });
    expect(pixelLayout(1920, 1080, 720, 1.5).cell).toBe(6); // DPR 1,5: 4 CSS px = 6 px thiết bị
  });
  it('snapDelta đưa về bội số của texel', () => {
    expect(snapDelta(1.04, 0.1)).toBeCloseTo(-0.04, 9);
    expect(snapDelta(1.06, 0.1)).toBeCloseTo(0.04, 9);
    expect(snapDelta(3, 0)).toBe(0);
    for (let i = 0; i < 100; i++) {
      const v = Math.sin(i) * 50;
      expect(Math.abs(snapDelta(v, 0.057))).toBeLessThanOrEqual(0.057 / 2 + 1e-12);
    }
  });
});

describe('T-101 khóa pixel theo camera', () => {
  // Điểm thế giới -> vị trí texel trên màn (so với tâm), tính từ camera đã khóa + phần bù.
  function screenTexel(rig: CameraRig, p: Vector3, rtW: number, rtH: number, shift: { shiftX: number; shiftY: number }): [number, number] {
    const v = p.clone().project(rig.camera);
    return [(v.x * rtW) / 2 + shift.shiftX, (v.y * rtH) / 2 + shift.shiftY];
  }
  for (const yawDeg of [0, 45, -30]) {
    it(`yaw ${yawDeg}°: vị trí hiển thị của vật tĩnh không đổi theo cách khóa, và texel lưới đứng yên khi camera trôi`, () => {
      const rtW = 322;
      const rtH = 182;
      const texel = (4 * viewHeightFor(18)) / 720;
      const p = new Vector3(14.37, 0.4, 20.11);
      const pitch = (PITCH_DEG * Math.PI) / 180;
      const { right, forward } = cameraBasis((yawDeg * Math.PI) / 180);
      let prevSnapped: [number, number] | null = null;
      for (let i = 0; i <= 40; i++) {
        const fx = 15 + i * 0.013;
        const fz = 24 - i * 0.021;
        const rig = new CameraRig(dom, yawDeg);
        rig.snapTo(fx, fz);
        const f = rig.framePixels(rtW, rtH, texel);
        expect(Math.abs(f.shiftX)).toBeLessThanOrEqual(0.5 + 1e-9);
        expect(Math.abs(f.shiftY)).toBeLessThanOrEqual(0.5 + 1e-9);
        // 1. Cảnh sau khi bù khớp phép chiếu không khóa (sai số rất nhỏ), tính theo trục của mặt phẳng camera.
        const [sx, sy] = screenTexel(rig, p, rtW, rtH, f);
        const dx = p.x - fx;
        const dz = p.z - fz;
        const expectX = (dx * right.x + dz * right.z) / texel;
        const expectY = (p.y * Math.cos(pitch) + (dx * forward.x + dz * forward.z) * Math.sin(pitch)) / texel;
        expect(sx).toBeCloseTo(expectX, 6);
        expect(sy).toBeCloseTo(expectY, 6);
        // 2. Chưa bù: vị trí trong render target chỉ đổi theo bước nguyên texel (không nhòe/rung dưới texel).
        const [rx, ry] = screenTexel(rig, p, rtW, rtH, { shiftX: 0, shiftY: 0 });
        if (prevSnapped) {
          const ddx = rx - prevSnapped[0];
          const ddy = ry - prevSnapped[1];
          expect(Math.abs(ddx - Math.round(ddx))).toBeLessThan(1e-6);
          expect(Math.abs(ddy - Math.round(ddy))).toBeLessThan(1e-6);
        }
        prevSnapped = [rx, ry];
      }
    });
  }
  it('camera là trực giao, yaw 45° hạ 30°: mặt đất ra lưới hình thoi tỉ lệ 2:1', () => {
    const rig = new CameraRig(dom);
    rig.snapTo(10, 10);
    rig.framePixels(322, 182, 0.057);
    expect(YAW_DEG).toBe(45);
    expect(rig.yaw).toBeCloseTo(Math.PI / 4, 12);
    expect(rig.camera).toBeInstanceOf(OrthographicCamera);
    const pitch = (30 * Math.PI) / 180;
    const d = rig.camera.getWorldDirection(new Vector3());
    expect(d.x).toBeCloseTo(-Math.sin(rig.yaw) * Math.cos(pitch), 9);
    expect(d.y).toBeCloseTo(-Math.sin(pitch), 9);
    expect(d.z).toBeCloseTo(-Math.cos(rig.yaw) * Math.cos(pitch), 9);
    // mét trên màn (cao 182 x 0,057 m ứng với NDC 2)
    const scr = (x: number, z: number) => {
      const v = new Vector3(x, 0, z).project(rig.camera);
      return [(v.x * 322 * 0.057) / 2, (v.y * 182 * 0.057) / 2] as const;
    };
    const o = scr(10, 10);
    const ex = scr(11, 10); // +x: xuống-phải
    const ez = scr(10, 11); // +z: xuống-trái
    const nz = scr(10, 9); // -z (bắc): lên-phải
    expect(ex[0] - o[0]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(ex[1] - o[1]).toBeCloseTo(-Math.SQRT1_2 / 2, 6);
    expect(ez[0] - o[0]).toBeCloseTo(-Math.SQRT1_2, 6);
    expect(ez[1] - o[1]).toBeCloseTo(-Math.SQRT1_2 / 2, 6);
    expect(nz[0] - o[0]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(nz[1] - o[1]).toBeCloseTo(Math.SQRT1_2 / 2, 6);
  });
  it('yaw 0: nhìn về -z như bản T-101', () => {
    const rig = new CameraRig(dom, 0);
    rig.snapTo(10, 10);
    rig.framePixels(322, 182, 0.057);
    const d = rig.camera.getWorldDirection(new Vector3());
    expect(d.x).toBeCloseTo(0, 9);
    expect(d.z).toBeCloseTo(-Math.cos((30 * Math.PI) / 180), 9);
  });
});

describe('T-109 đổi hướng phím theo màn hình sang hướng thế giới', () => {
  const combos: Array<[string, { up: boolean; down: boolean; left: boolean; right: boolean }]> = [
    ['W', { up: true, down: false, left: false, right: false }],
    ['S', { up: false, down: true, left: false, right: false }],
    ['A', { up: false, down: false, left: true, right: false }],
    ['D', { up: false, down: false, left: false, right: true }],
    ['W+D', { up: true, down: false, left: false, right: true }],
    ['W+A', { up: true, down: false, left: true, right: false }],
    ['S+D', { up: false, down: true, left: false, right: true }],
    ['S+A', { up: false, down: true, left: true, right: false }],
  ];
  const nothing = { up: false, down: false, left: false, right: false };
  it('mỗi tổ hợp phím đi đúng hướng đó trên màn hình, tốc độ chuẩn hóa như cũ (kể cả đi chéo)', () => {
    for (const yawDeg of [45, 0, 20]) {
      const rig = new CameraRig(dom, yawDeg);
      rig.snapTo(30, 30);
      rig.framePixels(322, 182, 0.057);
      const inv = rig.camera.matrixWorldInverse;
      for (const [name, keys] of combos) {
        const screen = inputToDir(keys);
        const w = screenToWorldDir(screen, rig.yaw);
        expect(Math.hypot(w.x, w.z), `${name} yaw ${yawDeg}`).toBeCloseTo(1, 12);
        // vector ngang thế giới -> trục camera: x = phải màn, y = lên màn (mặt đất co sin 30°)
        const c = new Vector3(w.x, 0, w.z).transformDirection(inv);
        expect(c.x, `${name} yaw ${yawDeg} phải màn`).toBeCloseTo(screen.x, 9);
        expect(c.y / Math.sin((30 * Math.PI) / 180), `${name} yaw ${yawDeg} lên màn`).toBeCloseTo(-screen.z, 9);
      }
    }
  });
  it('W đi lên-trái thế giới (-x, -z), D đi (+x, -z), W+D đi thẳng bắc (-z), không bấm thì đứng yên, yaw 0 giữ nguyên', () => {
    const yaw = (YAW_DEG * Math.PI) / 180;
    const W = screenToWorldDir(inputToDir(combos[0]![1]), yaw);
    const D = screenToWorldDir(inputToDir(combos[3]![1]), yaw);
    const WD = screenToWorldDir(inputToDir(combos[4]![1]), yaw);
    expect(W.x).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(W.z).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(D.x).toBeCloseTo(Math.SQRT1_2, 12);
    expect(D.z).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(WD.x).toBeCloseTo(0, 12);
    expect(WD.z).toBeCloseTo(-1, 12);
    expect(screenToWorldDir(inputToDir(nothing), yaw)).toEqual({ x: 0, z: 0 });
    for (const [, keys] of combos) expect(screenToWorldDir(inputToDir(keys), 0)).toEqual(inputToDir(keys));
  });
  it('ánh sáng từ trên-trái màn hình, ở mọi yaw', () => {
    for (const yawDeg of [0, 45, 100]) {
      const yaw = (yawDeg * Math.PI) / 180;
      const { right, forward } = cameraBasis(yaw);
      const s = sunHorizontal(yaw);
      expect(Math.hypot(s.x, s.z)).toBeCloseTo(1, 12);
      expect(s.x * right.x + s.z * right.z).toBeLessThan(-0.9); // bên trái màn
      expect(s.x * forward.x + s.z * forward.z).toBeGreaterThan(0.1); // hơi lệch về phía xa camera (trên màn)
    }
  });
});

describe('OcclusionFader với camera trực giao', () => {
  it('tia song song hướng nhìn: vật che nằm trên đường từ nhân vật ngược hướng nhìn bị làm mờ, vật bên cạnh thì không', () => {
    const rig = new CameraRig(dom);
    rig.snapTo(0, 0);
    rig.framePixels(322, 182, 0.057);
    const scene = new Scene();
    const mk = (x: number, y: number, z: number) => {
      const m = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
      m.position.set(x, y, z);
      m.userData.occluder = true;
      m.updateMatrixWorld(true);
      scene.add(m);
      return m;
    };
    // Hướng về camera từ ngực (0,1,0) là -getWorldDirection (yaw 45°: về phía +x, +z).
    const toCam = rig.camera.getWorldDirection(new Vector3()).negate();
    const side = new Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2); // ngang màn, vuông góc tia
    const blocker = mk(toCam.x * 4, 1 + toCam.y * 4, toCam.z * 4);
    const beside = mk(toCam.x * 4 + side.x * 3, 1 + toCam.y * 4, toCam.z * 4 + side.z * 3);
    const behind = mk(-toCam.x * 4, 1 - toCam.y * 4, -toCam.z * 4); // phía sau nhân vật, xa camera hơn
    const fader = new OcclusionFader();
    fader.update(rig.camera, scene, { x: 0, y: 1, z: 0 }, 0.05);
    expect(fader.activeCount()).toBe(1);
    expect(blocker.material).not.toBe(beside.material);
    expect((blocker.material as MeshBasicMaterial).transparent).toBe(true);
    expect((beside.material as MeshBasicMaterial).transparent).toBe(false);
    expect((behind.material as MeshBasicMaterial).transparent).toBe(false);
  });
});
