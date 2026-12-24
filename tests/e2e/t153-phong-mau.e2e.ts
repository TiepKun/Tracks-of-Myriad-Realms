import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// T-153 bước 1: trang phòng mẫu pixel 2D (phong-mau.html) trên bản production. Đi bằng phím thật, va chạm theo vùng
// Cửa Rễ thật, Y-sort, gai chặn cửa bắc theo luật hang, lưới pixel đúng ×4, không lỗi console.
// Ảnh chụp ghi ở test-results/t153/; đặt DCVG_T153_SHOTS=1 để ghi thẳng vào docs/art/ingame/T-153/ (ảnh nghiệm thu).
// Khung GIF đi bộ luôn ghi ở test-results/t153-gif/ (ghép bằng scripts/pixel/gif-phong-mau.py).

const OUT = process.env.DCVG_T153_SHOTS === '1' ? 'docs/art/ingame/T-153' : 'test-results/t153';
const GIF = 'test-results/t153-gif';

interface Actor { x: number; z: number; faceRight: boolean; moving: boolean; running: boolean; animMs: number }
interface State {
  hero: Actor;
  pet: Actor | null;
  lockedGates: string[];
  hint: string | null;
  info: { k: number; w: number; h: number; camX: number; camY: number; order: string[] } | null;
  frames: number;
  view: { k: number; w: number; h: number; ox: number; oy: number };
}
type Hook = {
  state: () => State;
  step: (keys: Record<string, boolean>, running: boolean, ms: number) => void;
  place: (x: number, z: number, faceRight?: boolean) => void;
  placePet: (x: number, z: number) => void;
  canvas1x: () => HTMLCanvasElement;
  canvas: () => HTMLCanvasElement;
};
declare global {
  interface Window { __phongMau?: Hook }
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__phongMau!.state());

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

test('Y-sort: đứng phía bắc gốc rễ thì bị gốc rễ che, phía nam thì che gốc rễ', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1');
  await page.evaluate(() => {
    window.__phongMau!.place(5.6, 4.2, true);
    window.__phongMau!.placePet(3.9, 4.0);
  });
  const behind = await state(page);
  expect(behind.info!.order.indexOf('hero')).toBeLessThan(behind.info!.order.indexOf('goc-re'));
  save('phong-mau-sau-vat.png', await shotBig(page));
  await page.evaluate(() => {
    window.__phongMau!.place(5.6, 8.1, true);
    window.__phongMau!.placePet(7.4, 8.4);
  });
  const front = await state(page);
  expect(front.info!.order.indexOf('hero')).toBeGreaterThan(front.info!.order.indexOf('goc-re'));
  save('phong-mau-truoc-vat.png', await shotBig(page));
  expect(errors).toEqual([]);
});

test('cửa bắc: gai chặn khi phòng chưa xong, ?xong=1 thì gai tan; gợi ý theo luật game', async ({ page }) => {
  const errors = await open(page, '&luoi=1&dung=1');
  await page.evaluate(() => window.__phongMau!.place(10.6, 2.8, false));
  const locked = await state(page);
  expect(locked.info!.order).toContain('gate:cua-hrg-2');
  expect(locked.hint).toBe('Cửa gai còn đóng. Hãy phá gai trong phòng này trước.');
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

  // GIF: 20 khung, mỗi khung 60 ms, đi sang trái phía bắc gốc rễ (đi khuất sau gốc rễ rồi ló ra).
  mkdirSync(GIF, { recursive: true });
  await page.evaluate(() => {
    window.__phongMau!.place(12.4, 4.2, false);
    window.__phongMau!.step({}, false, 900); // pet về sau lưng
  });
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => window.__phongMau!.step({ left: true }, false, 60));
    const url = await shot1x(page);
    writeFileSync(join(GIF, `khung-${String(i).padStart(2, '0')}.png`), Buffer.from(url.replace(/^data:image\/png;base64,/, ''), 'base64'));
  }
  const end = await state(page);
  expect(end.hero.x).toBeLessThan(7.5);
  expect(errors).toEqual([]);
});
