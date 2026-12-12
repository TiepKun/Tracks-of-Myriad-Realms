import { BoxGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CameraRig, PITCH_DEG, snapDelta, viewHeightFor } from '../../src/render/CameraRig';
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
  it('vị trí hiển thị của vật tĩnh không đổi theo cách khóa, và texel lưới đứng yên khi camera trôi', () => {
    const rtW = 322;
    const rtH = 182;
    const texel = (4 * viewHeightFor(18)) / 720;
    const p = new Vector3(14.37, 0.4, 20.11);
    const pitch = (PITCH_DEG * Math.PI) / 180;
    const ref = new CameraRig(dom);
    let prevSnapped: [number, number] | null = null;
    for (let i = 0; i <= 40; i++) {
      const fx = 15 + i * 0.013;
      const fz = 24 - i * 0.021;
      const rig = new CameraRig(dom);
      rig.snapTo(fx, fz);
      const f = rig.framePixels(rtW, rtH, texel);
      expect(Math.abs(f.shiftX)).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(f.shiftY)).toBeLessThanOrEqual(0.5 + 1e-9);
      // 1. Cảnh sau khi bù khớp phép chiếu không khóa (sai số rất nhỏ).
      const [sx, sy] = screenTexel(rig, p, rtW, rtH, f);
      const expectX = (p.x - fx) / texel;
      const expectY = (p.y * Math.cos(pitch) - p.z * Math.sin(pitch) + fz * Math.sin(pitch)) / texel;
      expect(sx).toBeCloseTo(expectX, 6);
      expect(sy).toBeCloseTo(expectY, 6);
      // 2. Chưa bù: vị trí trong render target chỉ đổi theo bước nguyên texel (không nhòe/rung dưới texel).
      const [rx, ry] = screenTexel(rig, p, rtW, rtH, { shiftX: 0, shiftY: 0 });
      if (prevSnapped) {
        const dx = rx - prevSnapped[0];
        const dy = ry - prevSnapped[1];
        expect(Math.abs(dx - Math.round(dx))).toBeLessThan(1e-6);
        expect(Math.abs(dy - Math.round(dy))).toBeLessThan(1e-6);
      }
      prevSnapped = [rx, ry];
    }
    ref.dispose();
  });
  it('camera là trực giao, nhìn về -z hạ 30° (z đất co một nửa)', () => {
    const rig = new CameraRig(dom);
    rig.snapTo(10, 10);
    rig.framePixels(322, 182, 0.057);
    expect(rig.camera).toBeInstanceOf(OrthographicCamera);
    const d = rig.camera.getWorldDirection(new Vector3());
    expect(d.x).toBeCloseTo(0, 9);
    expect(d.y).toBeCloseTo(-Math.sin((30 * Math.PI) / 180), 9);
    expect(d.z).toBeCloseTo(-Math.cos((30 * Math.PI) / 180), 9);
    // đi 1 m theo z trên đất thì lên màn 0,5 m
    const a = new Vector3(10, 0, 10).project(rig.camera);
    const b = new Vector3(10, 0, 9).project(rig.camera);
    expect(((b.y - a.y) * 182 * 0.057) / 2).toBeCloseTo(0.5, 6);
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
    // Hướng về camera từ ngực (0,1,0) là (0, sin30, cos30).
    const s = Math.sin((30 * Math.PI) / 180);
    const c = Math.cos((30 * Math.PI) / 180);
    const blocker = mk(0, 1 + 4 * s, 4 * c);
    const beside = mk(3, 1 + 4 * s, 4 * c);
    const behind = mk(0, 1 - 4 * s, -4 * c); // phía sau nhân vật, xa camera hơn
    const fader = new OcclusionFader();
    fader.update(rig.camera, scene, { x: 0, y: 1, z: 0 }, 0.05);
    expect(fader.activeCount()).toBe(1);
    expect(blocker.material).not.toBe(beside.material);
    expect((blocker.material as MeshBasicMaterial).transparent).toBe(true);
    expect((beside.material as MeshBasicMaterial).transparent).toBe(false);
    expect((behind.material as MeshBasicMaterial).transparent).toBe(false);
  });
});
