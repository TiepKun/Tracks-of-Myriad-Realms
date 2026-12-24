import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// T-153 bước 1: trang phòng mẫu pixel 2D (phong-mau.html) trên bản production. Đi bằng phím thật, va chạm theo vùng
// Cửa Rễ thật, Y-sort, gai chặn cửa bắc theo luật hang, lưới pixel đúng ×4, không lỗi console.
// Ảnh chụp ghi ở test-results/t153/; đặt DCVG_T153_SHOTS=1 để ghi thẳng vào docs/art/ingame/T-153/ (ảnh nghiệm thu).
// Khung GIF đi bộ luôn ghi ở test-results/t153-gif/; ghép GIF và ảnh so sánh bằng scripts/pixel/anh-nghiem-thu.py.

const OUT = process.env.DCVG_T153_SHOTS === '1' ? 'docs/art/ingame/T-153' : 'test-results/t153';
const GIF = 'test-results/t153-gif';
/** x bắt đầu của GIF (chạy trái 8,2 m ở z 4,2, ngang qua phía bắc gốc rễ tâm x 5,5; pet theo sau cũng qua hết). */
const GIF_X0 = 8.9;

interface Actor { x: number; z: number; faceRight: boolean; moving: boolean; running: boolean; animMs: number }
interface State {
  hero: Actor;
  pet: Actor | null;
  lockedGates: string[];
  hint: string | null;
  info: { k: number; w: number; h: number; camX: number; camY: number; order: string[]; faded: Record<string, number> } | null;
  frames: number;
  view: { k: number; w: number; h: number; ox: number; oy: number };
}
type Hook = {
  state: () => State;
  step: (keys: Record<string, boolean>, running: boolean, ms: number) => void;
  place: (x: number, z: number, faceRight?: boolean) => void;
  placePet: (x: number, z: number) => void;
  canvas1x: (dtMs?: number) => HTMLCanvasElement;
  canvas: () => HTMLCanvasElement;
  heroVisibility: () => Visibility;
  info1x: () => { faded: Record<string, number>; order: string[] } | null;
};
interface Visibility { opaque: number; visible: number; order: string[]; faded: Record<string, number> }
declare global {
  interface Window { __phongMau?: Hook }
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__phongMau!.state());
/** Đặt người ở (x, z) rồi đo phần người thấy được trên bản 1x (texel đổi màu khi có người / texel đục của người). */
const visibleAt = (page: Page, x: number, z: number, faceRight = true): Promise<Visibility> =>
  page.evaluate(([x, z, r]) => {
    window.__phongMau!.place(x as number, z as number, r as boolean);
    return window.__phongMau!.heroVisibility();
  }, [x, z, faceRight] as const);
const ratio = (v: Visibility): number => v.visible / v.opaque;

/** Mở trang, chờ vẽ xong vài khung, gom lỗi console và lỗi trang. */
async function open(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/phong-mau.html?e2e=1${query}`);
  await page.waitForFunction(() => (window.__phongMau?.state().frames ?? 0) > 3);
  return errors;
}

function save(file: string, dataUrl: string): void {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, file), Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}
const shotBig = (page: Page): Promise<string> => page.evaluate(() => window.__phongMau!.canvas().toDataURL('image/png'));
const shot1x = (page: Page): Promise<string> => page.evaluate(() => window.__phongMau!.canvas1x().toDataURL('image/png'));

/** Số điểm ảnh khác nhau giữa canvas chính và bản 1x phóng ×k nearest. 0 = ảnh lớn đúng là ảnh 1x phóng nguyên. */
const gridMismatch = (page: Page): Promise<{ k: number; diff: number; total: number }> =>
  page.evaluate(() => {
    const pm = window.__phongMau!;
    const big = pm.canvas();
    const small = pm.canvas1x();
    const k = pm.state().view.k;
    const c = document.createElement('canvas');
    c.width = big.width;
    c.height = big.height;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(small, 0, 0, small.width * k, small.height * k);
    const a = big.getContext('2d')!.getImageData(0, 0, big.width, big.height).data;
    const b = x.getImageData(0, 0, c.width, c.height).data;
    let diff = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) diff++;
    return { k, diff, total: a.length / 4 };
  });

test('phòng mẫu mở trên bản production: texel ×4 ở 1080p, đúng phòng Cửa Rễ, không lỗi console', async ({ page }) => {
  const errors = await open(page);
  const s = await state(page);
  expect(s.view).toEqual({ k: 4, w: 480, h: 270, ox: 0, oy: 0 });
  expect(s.info!.k).toBe(4);
  expect(s.lockedGates).toEqual(['cua-hrg-2']);
  expect(s.hero.x).toBeCloseTo(10, 3); // điểm xuất hiện `vao` của HRG_CUA_RE
  expect(s.hero.z).toBeCloseTo(21, 3);
  expect(s.pet!.z).toBeGreaterThan(s.hero.z);
  expect(await page.locator('#man').evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual([1920, 1080]);
  save('phong-mau-vao.png', await shotBig(page));
  expect(errors).toEqual([]);
});

test('đi bằng phím thật: W lên, Shift chạy, khối vách rễ tây chặn, pet theo sau', async ({ page }) => {
  const errors = await open(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');
  const up = await state(page);
  expect(up.hero.z).toBeLessThan(21 - 1.5);
  await page.waitForTimeout(400);
  const after = await state(page);
  expect(after.hero.moving).toBe(false);
  expect(after.pet!.z).toBeLessThan(23); // pet đã đi theo lên bắc

  await page.keyboard.down('Shift');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(300);
  const run = await state(page);
  expect(run.hero).toMatchObject({ moving: true, running: true, faceRight: false });
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('Shift');

  // Khối vách rễ tây: hộp x 1..4, z 10..20. Đứng ở x 6 rồi giữ A: dừng ở mép x 4 + bán kính 0,35.
  await page.evaluate(() => window.__phongMau!.place(6, 15));
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyA');
  const wall = await state(page);
  expect(wall.hero.x).toBeGreaterThan(4.34);
  expect(wall.hero.x).toBeLessThan(4.36);
  expect(errors).toEqual([]);
});

test('Y-sort: đứng phía bắc gốc rễ thì ở sau (gốc rễ mờ xuống), phía nam thì che gốc rễ', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1');
  await page.evaluate(() => {
    window.__phongMau!.place(5.6, 4.2, true);
    window.__phongMau!.placePet(3.9, 4.0);
  });
  const behind = await state(page);
  expect(behind.info!.order.indexOf('hero')).toBeLessThan(behind.info!.order.indexOf('goc-re'));
  expect(behind.info!.faded['goc-re']).toBeCloseTo(0.35, 5); // gốc rễ che gần hết người: mờ xuống
  save('phong-mau-sau-vat.png', await shotBig(page));
  await page.evaluate(() => {
    window.__phongMau!.place(5.6, 8.1, true);
    window.__phongMau!.placePet(7.4, 8.4);
  });
  const front = await state(page);
  expect(front.info!.order.indexOf('hero')).toBeGreaterThan(front.info!.order.indexOf('goc-re'));
  expect(front.info!.faded).toEqual({});
  save('phong-mau-truoc-vat.png', await shotBig(page));
  expect(errors).toEqual([]);
});

test('vật che làm mờ: đứng phía bắc khối vách rễ thì khối mờ xuống, người vẫn thấy rõ (review T-153 vừa 1)', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1&pet=0');
  // Phía bắc khối vách tây (x 1..4, z 10..20): khối cao hơn người, trước đây che mất hẳn người.
  const west = await visibleAt(page, 3, 9.3);
  expect(west.order.indexOf('hero')).toBeLessThan(west.order.indexOf('vach-re-tay'));
  expect(west.faded['vach-re-tay']).toBeCloseTo(0.35, 5);
  expect(ratio(west), `${west.visible}/${west.opaque} texel người thấy được`).toBeGreaterThan(0.9);
  expect((await state(page)).info!.faded['vach-re-tay']).toBeCloseTo(0.35, 5);
  save('phong-mau-sau-khoi.png', await shotBig(page));
  // Khối đông y hệt.
  const east = await visibleAt(page, 17.5, 7.6);
  expect(east.faded['vach-re-dong']).toBeCloseTo(0.35, 5);
  expect(ratio(east)).toBeGreaterThan(0.9);
  // Ra chỗ trống thì khối đục lại, không còn vật nào mờ.
  const free = await visibleAt(page, 10, 18);
  expect(free.faded).toEqual({});
  expect(ratio(free)).toBeGreaterThan(0.97);
  expect(errors).toEqual([]);
});

test('vật che mờ dần theo nhịp cảnh 3D (0,15 s) khi đi bằng phím thật vào sau khối vách tây', async ({ page }) => {
  const errors = await open(page, '&pet=0&x=3&z=6.6');
  await page.evaluate(() => {
    const w = window as unknown as { __mo: number[] };
    w.__mo = [];
    const tick = (): void => {
      w.__mo.push(window.__phongMau!.state().info!.faded['vach-re-tay'] ?? 1);
      if (w.__mo.length < 90) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyS');
  await page.waitForFunction(() => (window as unknown as { __mo: number[] }).__mo.length >= 60);
  const fades = await page.evaluate(() => (window as unknown as { __mo: number[] }).__mo);
  const s = await state(page);
  expect(s.hero.z).toBeCloseTo(10 - 0.35, 2); // dừng ở mép bắc khối
  expect(fades[0]).toBe(1);
  expect(fades.at(-1)).toBeCloseTo(0.35, 5);
  // Có ít nhất hai khung ở giữa 1 và 0,35: mờ dần, không nhảy.
  expect(fades.filter((f) => f < 0.98 && f > 0.37).length, fades.join(' ')).toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('đứng cạnh khối vách rễ: người vẽ trước khối, khối không cắt mũ và ba lô (review T-153 vừa 2)', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1&pet=0');
  for (const [x, z, right] of [[15.6, 12, true], [15.6, 12, false], [4.35, 15, true], [4.35, 15, false], [0.4, 15, true]] as const) {
    const v = await visibleAt(page, x, z, right);
    const block = x > 10 ? 'vach-re-dong' : 'vach-re-tay';
    expect(v.order.indexOf('hero'), `${x}, ${z}`).toBeGreaterThan(v.order.indexOf(block));
    expect(v.faded, `${x}, ${z}`).toEqual({});
    expect(ratio(v), `${x}, ${z}: ${v.visible}/${v.opaque}`).toBeGreaterThan(0.97);
  }
  await visibleAt(page, 15.6, 12, true);
  save('phong-mau-canh-khoi.png', await shotBig(page));
  expect(errors).toEqual([]);
});

test('cửa bắc: gai chặn khi phòng chưa xong, ?xong=1 thì gai tan; gợi ý theo luật game', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1');
  await page.evaluate(() => window.__phongMau!.place(10.6, 2.8, false));
  const locked = await state(page);
  expect(locked.info!.order).toContain('gate:cua-hrg-2');
  expect(locked.hint).toBe('Cửa gai còn đóng. Hãy phá gai trong phòng này trước.');
  // Áp sát vách bắc (z = bán kính 0,35): gai nằm trong ô cửa phía sau, không che người (review T-153 nhỏ 3).
  const wall = await visibleAt(page, 10, 0.35, false);
  expect(wall.order.indexOf('hero')).toBeGreaterThan(wall.order.indexOf('gate:cua-hrg-2'));
  expect(ratio(wall)).toBeGreaterThan(0.97);
  await page.evaluate(() => window.__phongMau!.place(10.6, 2.8, false));
  await page.evaluate(() => window.__phongMau!.place(10, 26, true));
  expect((await state(page)).hint).toBe('E · Đi tới Lối Rễ');
  save('phong-mau-khe-gai.png', await shotBig(page));

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, '&luoi=1&dung=1&xong=1&x=10.6&z=2.8&nhin=trai');
  const open2 = await state(page2);
  expect(open2.lockedGates).toEqual([]);
  expect(open2.info!.order).not.toContain('gate:cua-hrg-2');
  expect(open2.hint).toBe('E · Đi tới Lõi Gai');
  save('phong-mau-xong.png', await shotBig(page2));
  expect([...errors, ...errors2]).toEqual([]);
});

test('lưới pixel: ảnh 1920 × 1080 đúng là bản 480 × 270 phóng ×4 nearest; ảnh nghiệm thu và khung GIF', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1&x=10.6&z=2.8&nhin=trai');
  const m = await gridMismatch(page);
  expect(m.k).toBe(4);
  expect(m.diff, `${m.diff}/${m.total} điểm ảnh lệch`).toBe(0);
  save('phong-mau.png', await shotBig(page));
  save('phong-mau-1x.png', await shot1x(page));

  // Khung va chạm (khung vàng: vật cản của vùng; xanh: bán kính vật tương tác) để đối chiếu hình với dữ liệu.
  const dbg = await page.context().newPage();
  errors.push(...(await open(dbg, '&luoi=1&dung=1&va-cham=1&x=10&z=13')));
  save('phong-mau-va-cham.png', await shotBig(dbg));

  // GIF: 20 khung, mỗi khung 60 ms, giữ Shift chạy sang trái phía bắc gốc rễ: gốc rễ mờ dần khi người khuất sau nó,
  // giữ mờ khi pet đi theo qua, rồi đục lại khi cả hai đã ló ra phía tây.
  mkdirSync(GIF, { recursive: true });
  await page.evaluate((x0) => {
    window.__phongMau!.place(x0, 4.2, false);
    window.__phongMau!.step({}, false, 900); // pet về sau lưng
    window.__phongMau!.canvas1x();
  }, GIF_X0);
  const fades: number[] = [];
  for (let i = 0; i < 20; i++) {
    const [url, fade] = await page.evaluate(() => {
      const pm = window.__phongMau!;
      pm.step({ left: true }, true, 60);
      const url = pm.canvas1x(60).toDataURL('image/png');
      return [url, pm.info1x()?.faded['goc-re'] ?? 1] as const;
    });
    writeFileSync(join(GIF, `khung-${String(i).padStart(2, '0')}.png`), Buffer.from(url.replace(/^data:image\/png;base64,/, ''), 'base64'));
    fades.push(fade);
  }
  const end = await state(page);
  expect(end.hero.x).toBeLessThan(GIF_X0 - 7.5);
  expect(end.hero.running).toBe(true);
  // Đầu GIF gốc rễ đục, giữa GIF mờ hẳn (đi dần qua vài khung), cuối GIF đục lại khi người ló ra phía tây.
  expect(fades[0], fades.join(' ')).toBe(1);
  expect(Math.min(...fades), fades.join(' ')).toBeCloseTo(0.35, 5);
  expect(fades.some((f) => f > 0.4 && f < 0.95), fades.join(' ')).toBe(true);
  expect(fades.at(-1)!, fades.join(' ')).toBeGreaterThan(0.85);
  expect(errors).toEqual([]);
});
