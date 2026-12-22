import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  GaitClock,
  HERO_GAIT_MS,
  HERO_IDLE_KEYS,
  HERO_KEYS,
  PET_GAIT_MS,
  PET_KEYS,
  RUN_TRIM,
  gaitTotalMs,
  loopFrameAt,
} from '../../src/render/gait-defs';

// T-152. Bảng thời lượng/khóa của nhịp di chuyển T-151 C, đối chiếu các JSON của T-150.
const DIR = 'docs/art/proposals/T-150-hoat-anh-di-chuyen/';
const json = (f: string): Record<string, unknown> => JSON.parse(readFileSync(DIR + f, 'utf8')) as Record<string, unknown>;

interface Strip {
  frames: number;
  ms: number[];
  totalMs: number;
}

describe('T-152 bảng thời lượng', () => {
  const b = json('b-khung-nguoi.json') as Record<string, Strip>;
  const a = json('a-khung-pet.json') as { characters: Record<string, { actions: Record<string, Strip> }> };

  it('người khớp b-khung-nguoi.json (nam, nữ, cả -lt)', () => {
    for (const who of ['nam', 'nu']) {
      for (const sfx of ['', '-lt']) {
        for (const g of ['idle', 'di', 'chay'] as const) {
          const s = b[`b-${who}-${g}${sfx}`]!;
          expect(HERO_GAIT_MS[g]).toEqual(s.ms);
          expect(s.frames).toBe(HERO_GAIT_MS[g].length);
        }
      }
    }
    expect(gaitTotalMs(HERO_GAIT_MS.idle)).toBe(1020);
    expect(HERO_GAIT_MS.idle).toHaveLength(12);
    expect(gaitTotalMs(HERO_GAIT_MS.di)).toBe(480);
    expect(HERO_GAIT_MS.di).toHaveLength(16);
    expect(gaitTotalMs(HERO_GAIT_MS.chay)).toBe(360);
    expect(HERO_GAIT_MS.chay).toHaveLength(14);
  });

  it('pet khớp a-khung-pet.json', () => {
    for (const c of ['nam-o', 'oc', 'bo-den', 'cu-la-ban']) {
      for (const sfx of ['', '-lt']) {
        for (const g of ['idle', 'di'] as const) {
          expect(PET_GAIT_MS[g]).toEqual(a.characters[c]!.actions[g + sfx]!.ms);
        }
      }
    }
    expect(gaitTotalMs(PET_GAIT_MS.idle)).toBe(1020);
    expect(PET_GAIT_MS.idle).toHaveLength(12);
    expect(gaitTotalMs(PET_GAIT_MS.di)).toBe(600);
    expect(PET_GAIT_MS.di).toHaveLength(16);
  });

  it('loopFrameAt ở ranh giới khung', () => {
    const di = HERO_GAIT_MS.di;
    expect([0, 29, 30, 479, 480].map((t) => loopFrameAt(di, t))).toEqual([0, 0, 1, 15, 0]);
    const chay = HERO_GAIT_MS.chay;
    expect([90, 109, 110, 150, 359, 360].map((t) => loopFrameAt(chay, t))).toEqual([3, 3, 4, 6, 13, 0]);
    const pet = PET_GAIT_MS.di;
    expect([119, 120, 150, 599, 600].map((t) => loopFrameAt(pet, t))).toEqual([2, 3, 4, 15, 0]);
    expect([1019, 1020].map((t) => loopFrameAt(HERO_GAIT_MS.idle, t))).toEqual([11, 0]);
    expect(loopFrameAt(di, -5)).toBe(0);
  });
});

describe('T-152 khóa tư thế', () => {
  it('độ dài khóa người', () => {
    expect(HERO_KEYS.di).toHaveLength(16);
    expect(HERO_KEYS.chay).toHaveLength(14);
    expect(HERO_IDLE_KEYS).toHaveLength(12);
  });

  it('đối xứng nửa chu kỳ: tay đảo dấu, chân hai bên lệch nửa chu kỳ', () => {
    for (const [gait, half] of [['di', 8], ['chay', 7]] as const) {
      const k = HERO_KEYS[gait];
      for (let i = 0; i < half; i++) {
        expect(k[i + half]!.swing + k[i]!.swing).toBe(0);
        expect(k[i]!.farDx).toBe(k[i + half]!.nearDx);
        expect(k[i]!.nearDx).toBe(k[i + half]!.farDx);
        expect(k[i]!.farLift).toBe(k[i + half]!.nearLift);
      }
    }
  });

  it('chạy của Nữ được thu gọn so với Nam', () => {
    expect(RUN_TRIM.nu.stride).toBeLessThan(1);
    expect(RUN_TRIM.nu.lean).toBeLessThan(1);
    expect(RUN_TRIM.nam).toEqual({ stride: 1, lean: 1 });
  });

  it('khung nghỉ: idle khung 0 là nghỉ; rise và wrist khớp nguồn T-150 B', () => {
    expect(HERO_IDLE_KEYS[0]).toEqual({ rise: 0, wrist: 0 });
    expect(HERO_IDLE_KEYS.map((k) => k.rise)).toEqual([0, 0, 0, 1, 1, 1, 0, 0, -1, -1, -1, 0]);
    expect(HERO_IDLE_KEYS.map((k) => k.wrist)).toEqual([0, 0, 1, 1, 1, 1, 1, 0, 0, -1, -1, -1]);
  });

  it('pet: mỗi kênh đủ 16 (đi) / 12 (idle) khung, idle khung 0 là nghỉ', () => {
    for (const [id, gaits] of Object.entries(PET_KEYS)) {
      for (const [g, n] of [['di', 16], ['idle', 12]] as const) {
        const ch = gaits[g];
        expect(Object.keys(ch).length, `${id}.${g}`).toBeGreaterThan(0);
        for (const [name, arr] of Object.entries(ch)) {
          expect(arr, `${id}.${g}.${name}`).toHaveLength(n);
        }
      }
      // Khung idle 0 trùng nghỉ: bù hằng số của kênh (bọ đèn lift/pulse, nấm ô bead) bằng khung đi 0 của chính kênh idle.
      for (const [name, arr] of Object.entries(gaits.idle)) {
        const base = id === 'bo-den' && name === 'lift' ? 3 : id === 'bo-den' && name === 'pulse' ? 1 : id === 'bo-den' && name === 'beat' ? 1 : name === 'bead' ? 4 : 0;
        expect(arr[0], `${id}.idle.${name}`).toBe(base);
      }
    }
  });
});

describe('T-152 GaitClock', () => {
  it('không phụ thuộc cách chia dt', () => {
    const a = new GaitClock(HERO_GAIT_MS);
    const b = new GaitClock(HERO_GAIT_MS);
    let ra = null;
    for (let i = 0; i < 48; i++) ra = a.tick(10, 'di');
    const rb = b.tick(480 - 1, 'di'); // cuối khung 15
    const rc = new GaitClock(HERO_GAIT_MS).tick(0, 'di');
    expect(ra).toEqual({ gait: 'di', frame: 0 }); // 480 ms quay về khung 0
    expect(rb).toEqual({ gait: 'di', frame: 15 });
    expect(rc).toEqual({ gait: 'di', frame: 0 });
    const x = new GaitClock(HERO_GAIT_MS);
    for (let i = 0; i < 25; i++) x.tick(10, 'di');
    expect(new GaitClock(HERO_GAIT_MS).tick(250, 'di')).toEqual(x.tick(0, 'di'));
  });

  it('đổi đi sang chạy giữ tỉ lệ pha; vào idle và ra null bắt đầu từ 0', () => {
    const c = new GaitClock(HERO_GAIT_MS);
    c.tick(240, 'di'); // khung 8/16
    expect(c.tick(0, 'chay')).toEqual({ gait: 'chay', frame: 7 }); // 180/360 -> khung 7/14
    expect(c.tick(10, null)).toBeNull();
    expect(c.tick(5, 'idle')).toEqual({ gait: 'idle', frame: 0 });
    c.tick(500, 'idle');
    expect(c.tick(0, 'di')?.frame).toBe(0);
  });

  it('pin ghim khung', () => {
    const c = new GaitClock(HERO_GAIT_MS);
    c.pin = 5;
    expect(c.tick(333, 'di')?.frame).toBe(5);
    c.pin = 99;
    expect(c.tick(10, 'chay')?.frame).toBe(13);
  });
});

// ---- View: người và pet theo nhịp T-152.
import { Box3 } from 'three';
import type { Object3D } from 'three';
import { AssetCache } from '../../src/render/AssetCache';
import { HeroView } from '../../src/render/HeroView';
import { PetView } from '../../src/render/pets/PetView';
import { setStill } from '../../src/render/still';

const snap = (v: { group: Object3D }): string => {
  const out: number[] = [];
  v.group.updateMatrixWorld(true);
  v.group.traverse((o) => out.push(...o.matrixWorld.elements));
  return out.map((n) => n.toFixed(5)).join(',');
};
const meshes = (v: { group: Object3D }): number => {
  let n = 0;
  v.group.traverse((o) => {
    if ((o as { isMesh?: boolean }).isMesh) n++;
  });
  return n;
};

describe('T-152 HeroView theo khung', () => {
  for (const body of ['nam', 'nu'] as const) {
    it(`${body}: 16 ảnh đi khác nhau, 14 ảnh chạy khác nhau, đi khác chạy, dừng về đúng nghỉ`, () => {
      const cache = new AssetCache();
      const v = new HeroView(cache, body);
      v.update(0.016, false);
      const rest = snap(v);
      const mesh0 = meshes(v);
      const shots = (gait: boolean, n: number): string[] => {
        const out: string[] = [];
        for (let f = 0; f < n; f++) {
          v.pinFrame(f);
          for (let i = 0; i < 40; i++) v.update(0.05, true, gait);
          expect(v.gait).toEqual({ g: gait ? 'chay' : 'di', f });
          out.push(snap(v));
        }
        return out;
      };
      const di = shots(false, 16);
      expect(new Set(di).size).toBe(16);
      const chay = shots(true, 14);
      expect(new Set(chay).size).toBe(14);
      expect(chay[3]).not.toBe(di[3]);
      expect(meshes(v)).toBe(mesh0);
      v.pinFrame(null);
      for (let i = 0; i < 60; i++) v.update(0.05, false);
      expect(snap(v)).toBe(rest);
      expect(v.gait).toBeNull();
      v.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    });
  }

  it('Nữ chạy không duỗi dài hơn Nam, và RUN_TRIM thật sự thu gọn (≥ 5% so với không thu gọn)', () => {
    const depth = (b: 'nam' | 'nu'): number => {
      const v = new HeroView(new AssetCache(), b);
      v.setFacing(0);
      let max = 0;
      for (let f = 0; f < 14; f++) {
        v.pinFrame(f);
        for (let i = 0; i < 40; i++) v.update(0.05, true, true);
        v.group.updateMatrixWorld(true);
        const bb = new Box3().setFromObject(v.group);
        max = Math.max(max, bb.max.z - bb.min.z);
      }
      v.dispose();
      return max;
    };
    const trimmed = depth('nu');
    expect(trimmed).toBeLessThanOrEqual(depth('nam') * 1.15);
    const saved = { ...RUN_TRIM.nu };
    (RUN_TRIM as { nu: { stride: number; lean: number } }).nu = { stride: 1, lean: 1 };
    try {
      expect(trimmed).toBeLessThan(depth('nu') * 0.95);
    } finally {
      (RUN_TRIM as { nu: { stride: number; lean: number } }).nu = saved;
    }
  });

  it('idleBob: khung 0 bằng nghỉ, khung 4 khác; cờ still luôn nghỉ', () => {
    const v = new HeroView(new AssetCache(), 'nam');
    v.update(0.016, false);
    const rest = snap(v);
    v.idleBob = true;
    v.pinFrame(0);
    v.update(0.016, false);
    expect(snap(v)).toBe(rest);
    v.pinFrame(4);
    v.update(0.016, false);
    expect(snap(v)).not.toBe(rest);
    expect(v.gait).toEqual({ g: 'idle', f: 4 });
    setStill(true);
    v.update(0.016, false);
    expect(snap(v)).toBe(rest);
    expect(v.gait).toBeNull();
    setStill(false);
    v.dispose();
  });
});

describe('T-152 PetView theo khung', () => {
  for (const id of ['nam-o', 'oc-bac-thang', 'bo-den', 'cu-la-ban']) {
    it(`${id}: hầu hết khung đi 1-15 khác nghỉ, idle khung 4 khác nghỉ, still luôn nghỉ, số mesh không đổi`, () => {
      const cache = new AssetCache();
      const v = new PetView(cache, id);
      v.update(0, 0, 0, 0.016, false);
      const rest = snap(v);
      const mesh0 = meshes(v);
      let differ = 0;
      for (let f = 1; f < 16; f++) {
        v.pinFrame(f);
        for (let i = 0; i < 40; i++) v.update(0, 0, 0, 0.05, true);
        expect(v.gait).toEqual({ g: 'di', f });
        if (snap(v) !== rest) differ++; // một số khung khóa trùng nghỉ (Cú khung 8)
      }
      expect(differ).toBeGreaterThanOrEqual(13);
      expect(meshes(v)).toBe(mesh0);
      v.pinFrame(null);
      for (let i = 0; i < 100; i++) v.update(0, 0, 0, 0.05, true);
      expect(meshes(v)).toBe(mesh0);
      for (let i = 0; i < 60; i++) v.update(0, 0, 0, 0.05, false);
      expect(snap(v)).toBe(rest);
      v.idleBob = true;
      v.pinFrame(0);
      v.update(0, 0, 0, 0.016, false);
      expect(snap(v)).toBe(rest);
      v.pinFrame(4);
      v.update(0, 0, 0, 0.016, false);
      expect(snap(v)).not.toBe(rest);
      setStill(true);
      v.update(0, 0, 0, 0.016, false);
      expect(snap(v)).toBe(rest);
      setStill(false);
      v.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    });
  }
});

describe('T-152 review vòng 2', () => {
  it('pet chạy 10 m/s: nhịp nhanh gấp đôi so với 5 m/s', () => {
    const run = (speed: number): number => {
      const v = new PetView(new AssetCache(), 'nam-o');
      let steps = 0;
      let last = -1;
      for (let i = 0; i < 200; i++) {
        v.update(0, 0, 0, 0.016, true, speed);
        if (v.gait && v.gait.f === 0 && last !== 0) steps++;
        last = v.gait?.f ?? -1;
      }
      return steps;
    };
    expect(run(10)).toBeGreaterThanOrEqual(run(5) * 2 - 1);
  });
  it('đang Gục: không chạy nhịp idle', () => {
    const v = new HeroView(new AssetCache(), 'nam');
    v.update(0.016, false);
    v.play('guc');
    v.update(0.016, false);
    expect(v.gait).toBeNull();
  });
});

import { KeyInput } from '../../src/render/Input';

describe('T-152 KeyInput chạy bằng Shift', () => {
  const key = (type: string, code: string): Event => Object.assign(new Event(type, { cancelable: true }), { code });
  it('Shift bật chạy, nhả và blur tắt, Shift không bị preventDefault', () => {
    const w = new EventTarget();
    const input = new KeyInput(w as unknown as Window);
    expect(input.running()).toBe(false);
    const down = key('keydown', 'ShiftLeft');
    w.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
    expect(input.running()).toBe(true);
    w.dispatchEvent(key('keyup', 'ShiftLeft'));
    expect(input.running()).toBe(false);
    w.dispatchEvent(key('keydown', 'ShiftRight'));
    expect(input.running()).toBe(true);
    w.dispatchEvent(new Event('blur'));
    expect(input.running()).toBe(false);
    const wasd = key('keydown', 'KeyD');
    w.dispatchEvent(wasd);
    expect(wasd.defaultPrevented).toBe(true);
    expect(input.read().right).toBe(true);
    input.dispose();
  });
  const kk = (type: string, code: string, shiftKey: boolean): Event =>
    Object.assign(new Event(type, { cancelable: true }), { code, shiftKey });
  it('giữ hai Shift, nhả một: vẫn chạy, nhả nốt thì dừng', () => {
    const w = new EventTarget();
    const input = new KeyInput(w as unknown as Window);
    w.dispatchEvent(kk('keydown', 'ShiftLeft', true));
    w.dispatchEvent(kk('keydown', 'ShiftRight', true));
    w.dispatchEvent(kk('keyup', 'ShiftLeft', true));
    expect(input.running()).toBe(true);
    w.dispatchEvent(kk('keyup', 'ShiftRight', false));
    expect(input.running()).toBe(false);
    input.dispose();
  });
  it('keyup không tới (Windows): sự kiện có shiftKey=false xóa Shift kẹt', () => {
    const w = new EventTarget();
    const input = new KeyInput(w as unknown as Window);
    w.dispatchEvent(kk('keydown', 'ShiftLeft', true));
    w.dispatchEvent(kk('keydown', 'ShiftRight', true));
    w.dispatchEvent(kk('keyup', 'ShiftRight', true)); // ShiftLeft kẹt, keyup của nó không bao giờ tới
    expect(input.running()).toBe(true);
    w.dispatchEvent(kk('keyup', 'KeyW', false));
    expect(input.running()).toBe(false);
    w.dispatchEvent(kk('keydown', 'ShiftLeft', true));
    w.dispatchEvent(kk('keydown', 'KeyW', false));
    expect(input.running()).toBe(false);
    input.dispose();
  });
});
