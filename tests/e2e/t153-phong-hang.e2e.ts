import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// T-153 bước 2: bốn phòng còn lại của Hang Rễ Gai trên trang phong-mau.html?phong=<thư mục> (bản production). Mỗi phòng:
// mở đúng vùng, đi bằng phím thật, va chạm theo collider của vùng, lưới pixel ×4 khớp bản 1x, không lỗi console; cộng
// phần riêng của phòng (Đài Lửa tắt/thắp, Lõi Gai vỡ, gai cửa tan, gờ đá và bậc, kén rễ của Nhạn).
// Ảnh chụp ghi ở test-results/t153-hang/; đặt DCVG_T153_SHOTS=1 để ghi thẳng vào docs/art/ingame/T-153/ (ảnh nghiệm thu).

const OUT = process.env.DCVG_T153_SHOTS === '1' ? 'docs/art/ingame/T-153' : 'test-results/t153-hang';

interface Actor { x: number; z: number; y: number; faceRight: boolean; moving: boolean; running: boolean; animMs: number }
interface Info { k: number; w: number; h: number; order: string[]; faded: Record<string, number>; braziers: Record<string, string> }
interface State {
  room: string;
  hero: Actor;
  pet: Actor | null;
  lockedGates: string[];
  roomState: { lockedGates: string[]; clearedEncounters: string[]; litBraziers: string[]; flags: string[] };
  hint: string | null;
  info: Info | null;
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
  heroVisibility: () => { opaque: number; visible: number; order: string[]; faded: Record<string, number> };
};
// Không khai báo lại Window.__phongMau (t153-phong-mau.e2e.ts đã khai báo với kiểu riêng): ép kiểu tại chỗ.
type PM = { __phongMau?: Hook };

const state = (page: Page): Promise<State> => page.evaluate(() => (window as unknown as PM).__phongMau!.state());

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/phong-mau.html?e2e=1&${query}`);
  await page.waitForFunction(() => ((window as unknown as PM).__phongMau?.state().frames ?? 0) > 3);
  return errors;
}

function save(file: string, dataUrl: string): void {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, file), Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}
const shotBig = (page: Page): Promise<string> => page.evaluate(() => (window as unknown as PM).__phongMau!.canvas().toDataURL('image/png'));
const shot1x = (page: Page): Promise<string> => page.evaluate(() => (window as unknown as PM).__phongMau!.canvas1x().toDataURL('image/png'));

/** Số điểm ảnh khác nhau giữa canvas chính và bản 1x phóng ×k nearest. 0 = ảnh lớn đúng là ảnh 1x phóng nguyên. */
const gridMismatch = (page: Page): Promise<{ k: number; diff: number; total: number }> =>
  page.evaluate(() => {
    const pm = (window as unknown as PM).__phongMau!;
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

interface RoomCase {
  dir: string;
  region: string;
  name: string;
  /** Điểm xuất hiện `vao` của vùng. */
  spawn: [number, number];
  /** Va chạm: đặt người ở `from`, giữ phím `key`, dừng ở trục `axis` = `stop` (mép vật cản + bán kính 0,35). */
  wall: { from: [number, number]; key: string; axis: 'x' | 'z'; stop: number };
  /** Chỗ đứng cho ảnh nghiệm thu `<dir>.png` (thêm tham số URL nếu cần). */
  shot: { x: number; z: number; px: number; pz: number; nhin?: 'trai'; query?: string };
}

const ROOMS: RoomCase[] = [
  {
    dir: 'loi-gai', region: 'hrg-2-loi-gai', name: 'Lõi Gai', spawn: [10, 21],
    wall: { from: [6, 10], key: 'KeyA', axis: 'x', stop: 4.35 },
    shot: { x: 12.6, z: 12.2, px: 14.2, pz: 13.0, nhin: 'trai' },
  },
  {
    dir: 'hanh-lang-gai', region: 'hrg-3-hanh-lang-gai', name: 'Hành Lang Gai', spawn: [8, 27],
    wall: { from: [5.6, 22], key: 'KeyA', axis: 'x', stop: 4.65 },
    shot: { x: 8, z: 18.5, px: 6.8, pz: 19.6 },
  },
  {
    dir: 'them-re', region: 'hrg-4-them-re', name: 'Thềm Rễ', spawn: [12, 19],
    wall: { from: [5, 6], key: 'KeyA', axis: 'x', stop: 3.35 },
    shot: { x: 16.5, z: 13.6, px: 15.2, pz: 14.6, nhin: 'trai' },
  },
  {
    dir: 'long-re', region: 'hrg-5-long-re', name: 'Lòng Rễ', spawn: [12, 19],
    wall: { from: [6, 12], key: 'KeyA', axis: 'x', stop: 4.35 },
    shot: { x: 16.6, z: 11.4, px: 17.8, pz: 12.4, nhin: 'trai' },
  },
];

for (const r of ROOMS) {
  test(`${r.name}: mở đúng phòng, texel ×4 ở 1080p, đi bằng phím thật, va chạm, không lỗi console`, async ({ page }) => {
    const errors = await open(page, `phong=${r.dir}`);
    const s = await state(page);
    expect(s.room).toBe(r.region);
    expect(s.view).toEqual({ k: 4, w: 480, h: 270, ox: 0, oy: 0 });
    expect(await page.title()).toContain(r.name);
    expect(s.hero.x).toBeCloseTo(r.spawn[0], 3);
    expect(s.hero.z).toBeCloseTo(r.spawn[1], 3);
    expect(s.pet!.z).toBeGreaterThan(s.hero.z); // pet sau lưng (người nhìn lên bắc)
    expect(await page.locator('#man').evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual([1920, 1080]);

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyW');
    const up = await state(page);
    expect(up.hero.z).toBeLessThan(r.spawn[1] - 1.2);
    await page.waitForTimeout(400);
    expect((await state(page)).pet!.z).toBeLessThan(s.pet!.z); // pet đã đi theo

    await page.evaluate(([x, z]) => (window as unknown as PM).__phongMau!.place(x as number, z as number), r.wall.from);
    await page.keyboard.down(r.wall.key);
    await page.waitForTimeout(1200);
    await page.keyboard.up(r.wall.key);
    const wall = await state(page);
    expect(wall.hero[r.wall.axis]).toBeCloseTo(r.wall.stop, 2);
    expect(errors).toEqual([]);
  });

  test(`${r.name}: ảnh 1920 × 1080 đúng là bản 480 × 270 phóng ×4 nearest; ảnh nghiệm thu`, async ({ page }) => {
    const q = r.shot;
    const errors = await open(page, `phong=${r.dir}&luoi=1&dung=1&x=${q.x}&z=${q.z}&px=${q.px}&pz=${q.pz}${q.nhin ? '&nhin=trai' : ''}${q.query ?? ''}`);
    const m = await gridMismatch(page);
    expect(m.k).toBe(4);
    expect(m.diff, `${m.diff}/${m.total} điểm ảnh lệch`).toBe(0);
    save(`${r.dir}.png`, await shotBig(page));
    save(`${r.dir}-1x.png`, await shot1x(page));
    expect(errors).toEqual([]);
  });
}

test('Lõi Gai: Đài Lửa Tinh tắt, E thắp (kích rồi cháy lặp), ánh lửa; ?dai=1 cháy ngay', async ({ page }) => {
  const errors = await open(page, 'phong=loi-gai&vao=dai');
  const s = await state(page);
  expect(s.info!.braziers).toEqual({ 'dai-lua-tinh-1': 'tat' });
  expect(s.hint).toBe('E · Thắp Đài Lửa Tinh');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(120);
  const lit = await state(page);
  expect(lit.roomState.litBraziers).toEqual(['dai-lua-tinh-1']);
  expect(lit.info!.braziers['dai-lua-tinh-1']).toBe('kich');
  expect(lit.hint).toBe('E · Đài Lửa Tinh');
  await page.waitForTimeout(1300);
  expect((await state(page)).info!.braziers['dai-lua-tinh-1']).toBe('chay');

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, 'phong=loi-gai&dai=1&luoi=1&dung=1&x=6.4&z=20.2&px=7.6&pz=21&nhin=trai');
  expect((await state(page2)).info!.braziers['dai-lua-tinh-1']).toBe('chay');
  save('loi-gai-dai.png', await shotBig(page2));
  expect([...errors, ...errors2]).toEqual([]);
});

test('Lõi Gai: Lõi Gai đứng giữa phòng tới khi thắng (vỡ ra sau trận), gai cửa bắc tan theo luật hang', async ({ page }) => {
  const errors = await open(page, 'phong=loi-gai&luoi=1&dung=1&pet=0');
  // Đứng phía bắc Lõi: Lõi vẽ sau người và mờ xuống, người vẫn thấy rõ.
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(10, 9.4));
  const behind = await page.evaluate(() => (window as unknown as PM).__phongMau!.heroVisibility());
  expect(behind.order.indexOf('hero')).toBeLessThan(behind.order.indexOf('encounter:gap-hang-loi-gai:loi-gai'));
  expect(behind.faded['encounter:gap-hang-loi-gai:loi-gai']).toBeCloseTo(0.35, 5);
  expect(behind.visible / behind.opaque).toBeGreaterThan(0.9);
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(10, 13.5));
  const locked = await state(page);
  expect(locked.hint).toBe('E · Tiếp cận');
  expect(locked.lockedGates).toEqual(['cua-hrg-3']);
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(10.6, 2.8, false));
  expect((await state(page)).info!.order).toContain('gate:cua-hrg-3');
  expect((await state(page)).hint).toBe('Cửa gai còn đóng. Hãy phá gai trong phòng này trước.');

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, 'phong=loi-gai&xong=1&luoi=1&dung=1&x=11.8&z=13.4&px=13.2&pz=14.2&nhin=trai');
  const done = await state(page2);
  expect(done.lockedGates).toEqual([]);
  expect(done.info!.order).toContain('encounter:gap-hang-loi-gai:loi-gai-vo');
  expect(done.info!.order).not.toContain('encounter:gap-hang-loi-gai:loi-gai');
  expect(done.hint).toBeNull(); // điểm gặp đã thắng thì không còn gì để tiếp cận
  save('loi-gai-xong.png', await shotBig(page2));
  await page2.evaluate(() => (window as unknown as PM).__phongMau!.place(10.6, 2.8, false));
  const door = await state(page2);
  expect(door.info!.order).not.toContain('gate:cua-hrg-3');
  expect(door.hint).toBe('E · Đi tới Hành Lang Gai');
  expect([...errors, ...errors2]).toEqual([]);
});

test('Hành Lang Gai: trụ rễ che người phía bắc thì mờ; gai cửa bắc đóng tới khi thắng trận hành lang', async ({ page }) => {
  const errors = await open(page, 'phong=hanh-lang-gai&luoi=1&dung=1&pet=0');
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(3, 8.2));
  const behind = await page.evaluate(() => (window as unknown as PM).__phongMau!.heroVisibility());
  expect(behind.order.indexOf('hero')).toBeLessThan(behind.order.indexOf('tru-re-tay-bac'));
  expect(behind.faded['tru-re-tay-bac']).toBeCloseTo(0.35, 5);
  expect(behind.visible / behind.opaque).toBeGreaterThan(0.9);
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(8, 17.5));
  expect((await state(page)).hint).toBe('E · Tiếp cận');
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(8.6, 2.8, false));
  const locked = await state(page);
  expect(locked.lockedGates).toEqual(['cua-hrg-4']);
  expect(locked.info!.order).toContain('gate:cua-hrg-4');
  expect(locked.hint).toBe('Cửa gai còn đóng. Hãy phá gai trong phòng này trước.');

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, 'phong=hanh-lang-gai&xong=1&luoi=1&dung=1&x=8.6&z=2.8&nhin=trai&pet=0');
  const door = await state(page2);
  expect(door.lockedGates).toEqual([]);
  expect(door.info!.order).not.toContain('gate:cua-hrg-4');
  expect(door.hint).toBe('E · Đi tới Thềm Rễ');
  save('hanh-lang-gai-xong.png', await shotBig(page2));
  expect([...errors, ...errors2]).toEqual([]);
});

test('Thềm Rễ: Gờ Đá chưa có bậc thì chặn (đá vụn dưới mép); ?bac=1 có bậc, đi phím thật lên mặt gờ cao 0,9 m, nhặt Hạt Mưa', async ({ page }) => {
  const errors = await open(page, 'phong=them-re&luoi=1&dung=1&pet=0');
  expect((await state(page)).lockedGates).toEqual([]); // phòng nghỉ không có trận: cửa không khóa
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(19, 13.4));
  const shut = await state(page);
  expect(shut.info!.order).toContain('flag:da-vun-go-them-re');
  expect(shut.info!.order).not.toContain('flag:bac-go-them-re');
  expect(shut.info!.order).not.toContain('flag:hat-them-re');
  expect(shut.hint).not.toBeNull(); // chỗ Ốc dựng bậc
  await page.evaluate(() => (window as unknown as PM).__phongMau!.step({ KeyW: true }, false, 1500));
  const blocked = await state(page);
  expect(blocked.hero.z).toBeGreaterThan(11);
  expect(blocked.hero.y).toBe(0);
  // Đứng dưới sàn phía bắc gờ: khối gờ vẽ sau người, che chân người nên mờ xuống.
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(19, 6.3));
  const behind = await page.evaluate(() => (window as unknown as PM).__phongMau!.heroVisibility());
  expect(behind.order.indexOf('hero')).toBeLessThan(behind.order.indexOf('ledge:go-them-re'));
  expect(behind.faded['ledge:go-them-re']).toBeCloseTo(0.35, 5);

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, 'phong=them-re&bac=1&x=19&z=13.4&nhin=trai&pet=0');
  const open2 = await state(page2);
  expect(open2.roomState.flags).toContain('bac:hrg-them-re');
  expect(open2.info!.order).toContain('flag:bac-go-them-re');
  expect(open2.info!.order).toContain('flag:hat-them-re');
  expect(open2.info!.order).not.toContain('flag:da-vun-go-them-re');
  await page2.keyboard.down('KeyW');
  await page2.waitForFunction(() => ((window as unknown as PM).__phongMau!.state().hero.z) < 10.2);
  await page2.keyboard.up('KeyW');
  const up = await state(page2);
  expect(up.hero.y).toBeCloseTo(0.9, 5);
  expect(up.hint).toBe('E · Nhặt Hạt Mưa');
  // Trên mặt gờ: người vẽ sau khối gờ (không bị gờ che), Hạt Mưa vẽ trên mặt gờ.
  expect(up.info!.order.indexOf('ledge:go-them-re')).toBeLessThan(up.info!.order.indexOf('hero'));

  const page3 = await page.context().newPage();
  const errors3 = await open(page3, 'phong=them-re&bac=1&luoi=1&dung=1&x=18.2&z=9.6&px=17.2&pz=13.2&nhin=trai');
  const top = await state(page3);
  expect(top.hero.y).toBeCloseTo(0.9, 5);
  expect(top.info!.order.indexOf('ledge:go-them-re')).toBeLessThan(top.info!.order.indexOf('flag:hat-them-re'));
  save('them-re-bac.png', await shotBig(page3));
  expect([...errors, ...errors2, ...errors3]).toEqual([]);
});

test('Thềm Rễ: Đài Lửa Tinh 2 tắt, E thắp; chỗ nghỉ ánh ấm; cửa bắc mở sẵn tới Lòng Rễ', async ({ page }) => {
  const errors = await open(page, 'phong=them-re&vao=dai');
  const s = await state(page);
  expect(s.info!.braziers).toEqual({ 'dai-lua-tinh-2': 'tat' });
  expect(s.hint).toBe('E · Thắp Đài Lửa Tinh');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(120);
  expect((await state(page)).info!.braziers['dai-lua-tinh-2']).toBe('kich');
  await page.waitForTimeout(1300);
  expect((await state(page)).info!.braziers['dai-lua-tinh-2']).toBe('chay');

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, 'phong=them-re&dai=1&luoi=1&dung=1&x=6.6&z=16.2&px=7.8&pz=17&nhin=trai');
  expect((await state(page2)).info!.braziers['dai-lua-tinh-2']).toBe('chay');
  save('them-re-dai.png', await shotBig(page2));
  await page2.evaluate(() => (window as unknown as PM).__phongMau!.place(12.6, 2.8, false));
  expect((await state(page2)).hint).toBe('E · Đi tới Lòng Rễ');
  expect([...errors, ...errors2]).toEqual([]);
});

test('Lòng Rễ: ổ rễ boss ở điểm gặp, Nhạn bị rễ trói trước vách sau; ?xong=1 (thắng boss, cờ cứu) thì ổ tàn, kén tan', async ({ page }) => {
  const errors = await open(page, 'phong=long-re&luoi=1&dung=1&x=12.6&z=4.6&px=11.2&pz=5.6&nhin=trai');
  const s = await state(page);
  expect(s.lockedGates).toEqual([]); // phòng cuối: không có cửa đi tiếp
  expect(s.roomState.flags).not.toContain('nhan-duoc-cuu');
  expect(s.info!.order).toContain('flag:ken-nhan');
  expect(s.info!.order).toContain('vach-re-sau');
  // Kén vẽ sau vách rễ sau, người đứng trước kén (không bị kén che).
  expect(s.info!.order.indexOf('vach-re-sau')).toBeLessThan(s.info!.order.indexOf('flag:ken-nhan'));
  save('long-re-nhan.png', await shotBig(page));
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(12, 2.35));
  const close = await page.evaluate(() => (window as unknown as PM).__phongMau!.heroVisibility());
  expect(close.order.indexOf('flag:ken-nhan')).toBeLessThan(close.order.indexOf('hero'));
  expect(close.visible / close.opaque).toBeGreaterThan(0.95);
  await page.evaluate(() => (window as unknown as PM).__phongMau!.place(12, 13.2));
  const near = await state(page);
  expect(near.hint).toBe('E · Tiếp cận');
  expect(near.info!.order).toContain('encounter:gap-hang-me-re:o-me-re');

  const page2 = await page.context().newPage();
  const errors2 = await open(page2, 'phong=long-re&xong=1&luoi=1&dung=1&x=12.6&z=4.6&px=11.2&pz=5.6&nhin=trai');
  const done = await state(page2);
  expect(done.roomState.flags).toContain('nhan-duoc-cuu');
  expect(done.roomState.clearedEncounters).toContain('gap-hang-me-re');
  expect(done.info!.order).not.toContain('flag:ken-nhan');
  save('long-re-xong.png', await shotBig(page2));
  await page2.evaluate(() => (window as unknown as PM).__phongMau!.place(12, 13.2));
  const after = await state(page2);
  expect(after.info!.order).toContain('encounter:gap-hang-me-re:o-me-re-tan');
  expect(after.info!.order).not.toContain('encounter:gap-hang-me-re:o-me-re');
  expect(after.hint).toBeNull();
  expect([...errors, ...errors2]).toEqual([]);
});
