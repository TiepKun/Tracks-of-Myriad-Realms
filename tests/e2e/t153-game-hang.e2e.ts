import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, hud, petSave, probe, readSave, SAVE_KEY, seedSave, waitNearest, walkTo } from './helpers';
import type { HangProbe, SavedPet } from './helpers';

// T-153 bước 2, phần nối game: năm phòng Hang Rễ Gai trong game chính vẽ bằng pixel 2D (src/pixel-hang.ts), luật chạy
// nguyên như cũ (đi phím thật, gợi ý E, trận, cửa, Đài, cờ gờ đá, bản lưu). Một renderer vẽ tại một thời điểm: trong
// phòng 2D thì WebGL thôi vẽ (đếm khung bằng đầu dò `hang.glFrames`), sân trận ba ô vẫn vẽ bằng 3D, ra hang về 3D.
// Ảnh: test-results/t153-game/; DCVG_T153_SHOTS=1 ghi thẳng game-<phòng>.png và khung GIF (test-results/t153-game-gif/,
// ghép bằng `python3 -B scripts/pixel/anh-nghiem-thu.py game-vao-hang`) vào docs/art/ingame/T-153/.
// Tọa độ lấy từ src/core/data/regions/{bai-da-chi-phuong,loi-re,hang-re-gai}.ts.

const SHOTS = process.env.DCVG_T153_SHOTS === '1';
const OUT = SHOTS ? 'docs/art/ingame/T-153' : 'test-results/t153-game';
const GIF_DIR = 'test-results/t153-game-gif';

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const TAMED = ['tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1'];
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', ...TAMED];
const ROOMS = ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re', 'hrg-5-long-re'];

interface Dungeon { clearedRooms: string[]; activeBrazier: string | null; litBraziers: string[]; bossDefeated: boolean }
const dungeonOf = async (page: Page): Promise<Dungeon | undefined> =>
  ((await readSave(page)) as unknown as { dungeons?: Record<string, Dungeon> }).dungeons?.['hang-re-gai'];
const hangOf = async (page: Page): Promise<HangProbe> => {
  const h = (await probe(page)).hang;
  if (!h) throw new Error('thiếu đầu dò window.__dcvgHang');
  return h;
};

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

/** Bản lưu v2 đứng ở phòng `roomId` với tiến trình hang cho sẵn; Cú La Bàn đi theo (đang hiện) trừ khi đổi. */
function caveSave(roomId: string, d: Partial<Dungeon>, o: { followerUid?: string; flags?: string[] } = {}): string {
  const v1 = JSON.parse(petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], {
    regionId: roomId, flags: [...FLAGS, 'vao-hang-re-gai', ...(o.flags ?? [])], followerUid: o.followerUid ?? CU.uid, followerVisible: true,
  })) as Record<string, unknown>;
  const dungeon: Dungeon = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false, ...d };
  return JSON.stringify({ ...v1, version: 2, checkpointId: dungeon.activeBrazier ?? 'tram-giao-gioi', dungeons: { 'hang-re-gai': dungeon } });
}

/** Cảnh 2D đang vẽ và WebGL đã dừng: số khung WebGL đứng yên, số khung 2D tăng trong `ms`. */
async function expect2d(page: Page, regionId: string, ms = 600): Promise<void> {
  await expect.poll(async () => { const h = await hangOf(page); return h.active && h.ready && h.shown && h.regionId === regionId; }, { timeout: 8000 }).toBe(true);
  const a = await hangOf(page);
  await page.waitForTimeout(ms);
  const b = await hangOf(page);
  expect(b.glDrawing).toBe(false);
  expect(b.glFrames, 'WebGL vẫn vẽ trong phòng 2D').toBe(a.glFrames);
  expect(b.frames - a.frames, 'cảnh 2D không vẽ').toBeGreaterThan(5);
  expect(b.inputYaw).toBe(0);
  // Canvas 2D phủ đúng khung nhìn, đúng điểm ảnh vật lý; HUD nằm trên (#ui sau canvas trong DOM).
  const vp = page.viewportSize()!;
  expect(b.canvas.cssW).toBe(vp.width);
  expect(b.canvas.cssH).toBe(vp.height);
  expect(b.canvas.w).toBe(vp.width);
  expect(b.canvas.h).toBe(vp.height);
  const layer = await page.evaluate(() => {
    const c = document.querySelector('canvas.dc-hang2d')!;
    const ui = document.getElementById('ui')!;
    return { visible: getComputedStyle(c).display !== 'none', uiAfter: (c.compareDocumentPosition(ui) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 };
  });
  expect(layer).toEqual({ visible: true, uiAfter: true });
}

/** Cảnh 3D đang vẽ (ngoài hang, hoặc sân trận): số khung WebGL tăng, canvas 2D ẩn. */
async function expect3d(page: Page, ms = 600): Promise<void> {
  await expect.poll(async () => (await hangOf(page)).shown, { timeout: 8000 }).toBe(false);
  const a = await hangOf(page);
  await page.waitForTimeout(ms);
  const b = await hangOf(page);
  expect(b.glDrawing).toBe(true);
  expect(b.glFrames - a.glFrames, 'WebGL không vẽ').toBeGreaterThan(5);
  expect(b.frames, 'cảnh 2D vẫn vẽ').toBe(a.frames);
  expect(await page.locator('canvas.dc-hang2d').evaluate((c) => getComputedStyle(c).display)).toBe('none');
}

/** Bãi Đá (tu-loi-re 10; 20) → cổng tây → Lối Rễ (tu-bai-da 48; 2,5) → Khe Gai (57,5; 14). Như t137. */
async function walkToKheGai(page: Page): Promise<void> {
  await walkTo(page, { x: 3.5, z: 20 }, { stopWhenNearest: 'cong-loi-re-bac' });
  await waitNearest(page, 'cong-loi-re-bac');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkTo(page, { x: 48, z: 10 }, { tolerance: 0.8 });
  await walkTo(page, { x: 55, z: 14 }, { stopWhenNearest: 'khe-gai' });
  await waitNearest(page, 'khe-gai');
}

/** Giữ một phím `ms` mili giây, trả độ dời của Nhà Chinh Phục (mét). */
async function hold(page: Page, key: string, ms: number): Promise<{ dx: number; dz: number }> {
  const a = (await probe(page)).hero;
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(80);
  const b = (await probe(page)).hero;
  return { dx: b.x - a.x, dz: b.z - a.z };
}

test('không có ?e2e=1 thì không có đầu dò cảnh 2D', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => '__dcvgHang' in window)).toBe(false);
});

test('Lối Rễ → Khe Gai → Cửa Rễ 2D (WebGL dừng), trận vẽ 3D, cửa mở, Lõi Gai thắp Đài, về cửa hang trở lại 3D', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await seedSave(page, petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: CU.uid, followerVisible: true }), 'Bãi Đá Chỉ Phương');
  await expect3d(page);
  expect((await hangOf(page)).inputYaw).toBeNull();
  await walkToKheGai(page);
  await expect3d(page);
  await expect(hud(page).hint).toHaveText('E · Vào Hang Rễ Gai');

  // Vào hang: cảnh 2D, WebGL thôi vẽ, HUD và toast DOM vẫn hiện trên canvas 2D.
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Cửa Rễ');
  await expect2d(page, 'hrg-1-cua-re');
  await expect(page.locator('.dc-toast').last()).toContainText('Nhạn');
  await expect(page.locator('.dc-toast').last()).toBeVisible();
  await expect(hud(page).region).toBeVisible();
  expect((await readSave(page)).regionId).toBe('hrg-1-cua-re');
  let h = await hangOf(page);
  expect(h.room!.lockedGates).toEqual(['cua-hrg-2']);
  expect(h.info!.order).toContain('gate:cua-hrg-2');
  expect(h.info!.heroSheet).toBe('nguoi');
  await expect.poll(async () => (await hangOf(page)).info!.petSheet).toBe('cu-la-ban'); // Cú đi theo có hình 2D

  // Phím theo màn hình 2D (camera không xoay): W đi thẳng bắc (−z), D đi thẳng đông (+x).
  const up = await hold(page, 'KeyW', 400);
  expect(up.dz).toBeLessThan(-1);
  expect(Math.abs(up.dx)).toBeLessThan(0.05);
  const right = await hold(page, 'KeyD', 300);
  expect(right.dx).toBeGreaterThan(0.8);
  expect(Math.abs(right.dz)).toBeLessThan(0.05);

  // Cửa còn gai: gợi ý nhắc phá gai, E không qua được (luật như cũ).
  await walkTo(page, { x: 10, z: 3.5 }, { stopWhenNearest: 'cua-hrg-2' });
  await waitNearest(page, 'cua-hrg-2');
  await expect(hud(page).hint).toHaveText('Cửa gai còn đóng. Hãy phá gai trong phòng này trước.');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  await expect(hud(page).region).toHaveText('Cửa Rễ');

  // Trận phòng: sân ba ô vẽ bằng 3D trên vùng hiện tại (canvas 2D ẩn), xong trận về 2D, gai tan.
  await walkTo(page, { x: 10, z: 13 }, { stopWhenNearest: 'gap-hang-cua-re' });
  await waitNearest(page, 'gap-hang-cua-re');
  await expect(hud(page).hint).toHaveText('E · Tiếp cận');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await expect3d(page);
  await fightAll(page, 20);
  await expect(page.locator('.dcb-result-text')).toContainText('Cửa gai đã mở.');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  await expect2d(page, 'hrg-1-cua-re');
  h = await hangOf(page);
  expect(h.room!.lockedGates).toEqual([]);
  expect(h.room!.clearedEncounters).toEqual(['gap-hang-cua-re']);
  expect(h.info!.order).not.toContain('gate:cua-hrg-2');
  expect((await dungeonOf(page))?.clearedRooms).toEqual(['hrg-1-cua-re']);

  // Sang Lõi Gai: ảnh phòng kế đã nạp sẵn nên vẽ ngay; Đài còn tắt.
  await walkTo(page, { x: 10, z: 3.5 }, { stopWhenNearest: 'cua-hrg-2' });
  await waitNearest(page, 'cua-hrg-2');
  await expect(hud(page).hint).toHaveText('E · Đi tới Lõi Gai');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lõi Gai');
  await expect2d(page, 'hrg-2-loi-gai');
  expect((await hangOf(page)).info!.braziers).toEqual({ 'dai-lua-tinh-1': 'tat' });

  // Thắp Đài qua menu DOM (lệnh UseBrazier thật, lưu): lửa diễn kích rồi cháy.
  await walkTo(page, { x: 6.5, z: 19 }, { stopWhenNearest: 'dai-lua-tinh-1' });
  await waitNearest(page, 'dai-lua-tinh-1');
  await expect(hud(page).hint).toHaveText('E · Thắp Đài Lửa Tinh');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'dai-lua');
  await expect(page.locator('.dct-lua')).toBeVisible();
  await page.getByRole('button', { name: 'Thắp Đài (hồi đầy, lưu)' }).click();
  await expect(page.locator('.dct-lua .dct-ket-gate')).toHaveText('Đài đã thắp. Cả đội hồi đầy, đã lưu.');
  await expect.poll(async () => (await hangOf(page)).info!.braziers['dai-lua-tinh-1'], { intervals: [20] }).toBe('kich');
  await expect.poll(async () => (await hangOf(page)).info!.braziers['dai-lua-tinh-1'], { timeout: 4000 }).toBe('chay');
  expect((await hangOf(page)).room!.litBraziers).toEqual(['dai-lua-tinh-1']);
  expect((await dungeonOf(page))?.litBraziers).toEqual(['hrg-2-loi-gai']);
  // Menu đang mở thì vẫn ở cảnh 2D (menu DOM nằm trên).
  expect((await hangOf(page)).shown).toBe(true);

  // Về cửa hang: Lối Rễ cạnh Khe Gai, cảnh 3D vẽ lại, phím theo camera 3D.
  await page.getByRole('button', { name: 'Về cửa hang' }).click();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await expectScreen(page, 'kham-pha');
  await expect3d(page);
  const back = await hangOf(page);
  expect(back.active).toBe(false);
  expect(back.inputYaw).toBeNull();
  const p = await probe(page);
  expect(Math.hypot(p.hero.x - 52, p.hero.z - 14)).toBeLessThan(0.5); // tu-khe-gai
  const moved = await walkTo(page, { x: 49, z: 14 }, { tolerance: 0.6, timeoutMs: 8000 });
  expect(moved.hero.x).toBeLessThan(50);

  // Vào lại hang (ảnh atlas đã bỏ khi ra, nạp lại): Cửa Rễ 2D, phòng đã xong nên cửa không còn gai.
  await walkTo(page, { x: 55, z: 14 }, { stopWhenNearest: 'khe-gai' });
  await waitNearest(page, 'khe-gai');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Cửa Rễ');
  await expect2d(page, 'hrg-1-cua-re');
  expect((await hangOf(page)).room!.lockedGates).toEqual([]);
  expect(errors).toEqual([]);
});

test('Thềm Rễ 2D: Ốc đi theo dựng bậc (cờ gờ), lên mặt gờ cao 0,9 m bằng phím thật, nhặt Hạt Mưa; tải lại vẫn ở 2D', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  const cleared = ROOMS.slice(0, 3);
  await seedSave(page, caveSave('hrg-4-them-re', { clearedRooms: cleared, activeBrazier: 'hrg-2-loi-gai', litBraziers: ['hrg-2-loi-gai'] }, { followerUid: OC.uid }), 'Thềm Rễ');
  await expect2d(page, 'hrg-4-them-re');
  let h = await hangOf(page);
  expect(h.info!.order).toContain('flag:da-vun-go-them-re');
  expect(h.info!.order).not.toContain('flag:bac-go-them-re');
  expect(h.info!.petSheet).toBeNull(); // Ốc chưa có hình 2D (chờ T-162): luật đi theo vẫn chạy
  expect((await probe(page) as unknown as { follower: { visible: boolean } | null }).follower?.visible).toBe(true);

  await walkTo(page, { x: 19, z: 14.2 }, { stopWhenNearest: 'go-them-re' });
  await waitNearest(page, 'go-them-re');
  await expect(hud(page).hint).toHaveText('E · Dựng Bậc');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await readSave(page)).flags.includes('bac:hrg-them-re')).toBe(true);
  await expect.poll(async () => (await hangOf(page)).info!.order.includes('flag:bac-go-them-re')).toBe(true);
  h = await hangOf(page);
  expect(h.info!.order).not.toContain('flag:da-vun-go-them-re');
  expect(h.info!.order).toContain('flag:hat-them-re');

  // Lên bậc rồi mặt gờ (x 16..22, z 7..11): độ cao hiển thị lên 0,9 m, gợi ý nhặt Hạt Mưa chỉ có trên mặt gờ.
  await walkTo(page, { x: 19, z: 12.6 }, { tolerance: 0.3 });
  await walkTo(page, { x: 19, z: 9.4 }, { stopWhenNearest: 'hat-them-re', tolerance: 0.3 });
  await waitNearest(page, 'hat-them-re');
  await expect.poll(async () => ((await probe(page)) as unknown as { heroY: number }).heroY).toBeGreaterThan(0.85);
  await expect(hud(page).hint).toHaveText('E · Nhặt Hạt Mưa');
  const seeds = (await readSave(page)).inventory['hat-mua'] ?? 0;
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toContainText('Hạt Mưa');
  await expect.poll(async () => (await readSave(page)).inventory['hat-mua']).toBe(seeds + 1);
  // Đã nhặt thì hình Hạt Mưa trên gờ ẩn (manh mối đã nhận phần thưởng), bậc vẫn còn.
  await expect.poll(async () => (await hangOf(page)).info!.order.includes('flag:hat-them-re')).toBe(false);
  expect((await hangOf(page)).info!.order).toContain('flag:bac-go-them-re');

  // Tải lại giữa hang: vào thẳng cảnh 2D, cờ bậc giữ.
  await page.reload();
  await expect(hud(page).region).toHaveText('Thềm Rễ');
  await expect2d(page, 'hrg-4-them-re');
  expect((await hangOf(page)).info!.order).toContain('flag:bac-go-them-re');
  expect((await hangOf(page)).info!.order).not.toContain('flag:hat-them-re');
  expect(errors).toEqual([]);
});

/** Số tệp ảnh khác nhau mà năm phòng cần (mỗi phòng: nền, lớp trước, các tấm; cộng các tấm chung/ dùng chung một lần). */
function uniqueAtlasFiles(): number {
  const root = 'src/assets/pixel';
  const files = new Set<string>();
  for (const dir of readdirSync(root)) {
    const m = JSON.parse(readFileSync(join(root, dir, 'manifest.json'), 'utf8')) as { layers?: { nen: string; truoc: string }; sheets: Record<string, { file: string }> };
    if (m.layers) for (const f of [m.layers.nen, m.layers.truoc]) files.add(`${dir}/${f}`);
    for (const s of Object.values(m.sheets)) files.add(`${dir}/${s.file}`);
  }
  return files.size;
}

test('ra vào hang ba lần: mỗi lần vào nạp đủ ảnh năm phòng đúng một lần (ảnh chung không nạp lại), ra thì bỏ hết; một canvas 2D', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  const total = uniqueAtlasFiles();
  await seedSave(page, caveSave('hrg-1-cua-re', { clearedRooms: ['hrg-1-cua-re'] }), 'Cửa Rễ');
  await expect2d(page, 'hrg-1-cua-re', 300);
  await expect.poll(async () => (await hangOf(page)).images.cached, { timeout: 8000 }).toBe(total);
  let started = (await hangOf(page)).images.started;
  expect(started).toBe(total); // lần vào đầu: mỗi tệp một lần
  for (let lap = 1; lap <= 3; lap++) {
    // Ra Lối Rễ qua cửa nam: cảnh 3D, ảnh atlas bỏ hết, không nạp thêm.
    await walkTo(page, { x: 10, z: 25.2 }, { stopWhenNearest: 'ra-loi-re' });
    await waitNearest(page, 'ra-loi-re');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Lối Rễ');
    await expect3d(page, 300);
    let h = await hangOf(page);
    expect(h.images.cached, `vòng ${lap}: ra hang vẫn giữ ảnh`).toBe(0);
    expect(h.images.started).toBe(started);
    // Vào lại qua Khe Gai: 2D, nạp lại đúng `total` ảnh.
    await walkTo(page, { x: 55, z: 14 }, { stopWhenNearest: 'khe-gai' });
    await waitNearest(page, 'khe-gai');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Cửa Rễ');
    await expect2d(page, 'hrg-1-cua-re', 300);
    await expect.poll(async () => (await hangOf(page)).images.cached, { timeout: 8000 }).toBe(total);
    h = await hangOf(page);
    expect(h.images.started - started, `vòng ${lap}: số ảnh nạp lại`).toBe(total);
    started = h.images.started;
    expect(h.error).toBeNull();
    expect(await page.locator('canvas.dc-hang2d').count()).toBe(1);
  }
  expect((await hangOf(page)).atlasErrors).toEqual([]);
  expect(errors).toEqual([]);
});

test('thua trong hang: trận vẽ 3D, về Đài ở Lõi Gai thì lại là cảnh 2D', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  const weak: SavedPet[] = [{ ...NAM, level: 1, hp: 1 }, { ...CU, level: 1, hp: 1 }];
  const v1 = JSON.parse(petSave(weak, [weak[0]!.uid, weak[1]!.uid, null], {
    regionId: 'hrg-3-hanh-lang-gai', flags: [...FLAGS, 'vao-hang-re-gai'], followerUid: CU.uid, followerVisible: true,
  })) as Record<string, unknown>;
  const dungeon: Dungeon = { clearedRooms: ['hrg-1-cua-re', 'hrg-2-loi-gai'], activeBrazier: 'hrg-2-loi-gai', litBraziers: ['hrg-2-loi-gai'], bossDefeated: false };
  await seedSave(page, JSON.stringify({ ...v1, version: 2, checkpointId: 'hrg-2-loi-gai', dungeons: { 'hang-re-gai': dungeon } }), 'Hành Lang Gai');
  await expect2d(page, 'hrg-3-hanh-lang-gai', 300);
  await walkTo(page, { x: 8, z: 17 }, { stopWhenNearest: 'gap-hang-hanh-lang' });
  await waitNearest(page, 'gap-hang-hanh-lang');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await expect3d(page, 300);
  await fightAll(page, 20);
  await expect(page.locator('.dcb-result-text')).toHaveText('Cả đội đã gục. Bạn được đưa về Đài Lửa Tinh ở Lõi Gai, đội đã hồi phục.');
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Lõi Gai');
  await expectScreen(page, 'kham-pha');
  await expect2d(page, 'hrg-2-loi-gai');
  const p = await probe(page);
  expect(Math.hypot(p.hero.x - 8, p.hero.z - 19)).toBeLessThan(0.5); // điểm xuất hiện cạnh Đài
  expect((await hangOf(page)).info!.braziers).toEqual({ 'dai-lua-tinh-1': 'chay' });
  expect((await dungeonOf(page))?.clearedRooms).toEqual(['hrg-1-cua-re', 'hrg-2-loi-gai']);
  expect(errors).toEqual([]);
});

test('trận 1v1 (mặc định của game) mở từ phòng 2D: sân hang che kín cảnh, thắng thì về đúng phòng 2D và cửa mở', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k!)) localStorage.setItem(k!, v!); }, [SAVE_KEY, caveSave('hrg-1-cua-re', {})]);
  await page.goto('/?e2e=1'); // không có tran=cu: T-159
  await expect(hud(page).region).toHaveText('Cửa Rễ');
  await expect2d(page, 'hrg-1-cua-re');
  await walkTo(page, { x: 10, z: 13 }, { stopWhenNearest: 'gap-hang-cua-re' });
  await waitNearest(page, 'gap-hang-cua-re');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await expect(page.locator('.dcd-screen')).toBeVisible();

  // Sân 1v1 phủ kín: cả cảnh 2D lẫn WebGL đều nghỉ.
  await page.waitForTimeout(200);
  const a = await hangOf(page);
  await page.waitForTimeout(500);
  const b = await hangOf(page);
  expect([b.frames, b.glFrames]).toEqual([a.frames, a.glFrames]);

  const duel = async () => (await probe(page)) as unknown as { duel: { busy: boolean } | null };
  const result = page.locator('.dcd-result');
  for (let i = 0; i < 60 && !(await result.isVisible()); i++) {
    if (await page.locator('.dcd-row').first().isVisible()) await page.keyboard.press((await page.locator('.dcd-row').nth(1).isEnabled()) ? 'Digit2' : 'Digit3'); // pet gục: chọn pet kế
    else {
      const ready = (await page.locator('.dcd-pips i.is-on').count()) > 0;
      await page.keyboard.press('Digit1');
      await page.keyboard.press(ready ? 'Digit2' : 'Digit1');
    }
    await page.keyboard.press('Enter'); // tua
    await expect.poll(async () => (await duel()).duel!.busy).toBe(false);
  }
  await expect(result).toContainText('Cửa gai đã mở.');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  await expect(page.locator('.dcd-screen')).toHaveCount(0);
  await expect2d(page, 'hrg-1-cua-re');
  expect((await hangOf(page)).room!.lockedGates).toEqual([]);
  expect((await hold(page, 'KeyD', 300)).dx).toBeGreaterThan(0.8);
  expect(errors).toEqual([]);
});

test('ảnh atlas không nạp được: phòng đó vẽ lại bằng cảnh 3D, game chạy tiếp, lỗi ghi rõ tên tệp', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  // Chặn ảnh nền của mọi phòng (vite đặt tên `nen-<băm>.png`).
  await page.route(/\/assets\/nen-[\w-]+\.png$/, (r) => r.abort());
  await seedSave(page, caveSave('hrg-2-loi-gai', { clearedRooms: ['hrg-1-cua-re'] }), 'Lõi Gai');
  await expect.poll(async () => (await hangOf(page)).error, { timeout: 8000 }).toMatch(/^hrg-2-loi-gai: Không nạp được loi-gai\/nen\.png/);
  await expect3d(page);
  const h = await hangOf(page);
  expect(h.active).toBe(false);
  expect(h.inputYaw).toBeNull();
  // Luật chạy như cũ trên cảnh 3D: đi tới Đài, có gợi ý.
  await walkTo(page, { x: 6.5, z: 19 }, { stopWhenNearest: 'dai-lua-tinh-1' });
  await waitNearest(page, 'dai-lua-tinh-1');
  await expect(hud(page).hint).toHaveText('E · Thắp Đài Lửa Tinh');
  expect(pageErrors).toEqual([]);
});

test('?hang3d=1: phòng hang vẽ lại bằng cảnh 3D cũ, phím theo camera 3D', async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, caveSave('hrg-2-loi-gai', { clearedRooms: ['hrg-1-cua-re'] })]);
  await page.goto('/?e2e=1&hang3d=1');
  await expect(hud(page).region).toHaveText('Lõi Gai');
  await expect3d(page);
  const h = await hangOf(page);
  expect(h.active).toBe(false);
  expect(h.inputYaw).toBeNull();
  await walkTo(page, { x: 6.5, z: 19 }, { stopWhenNearest: 'dai-lua-tinh-1' });
  await waitNearest(page, 'dai-lua-tinh-1');
  expect(errors).toEqual([]);
});

// Ảnh trong game thật (1920×1080, HUD thật): mỗi phòng một ảnh ở chỗ có gợi ý E. `stop: false`: đi tới đúng chỗ đứng
// (không dừng ngay khi vừa vào tầm vật).
interface Spot {
  file: string; room: string; name: string; d: Partial<Dungeon>; at: { x: number; z: number }; near?: string; hint?: string;
  flags?: string[]; stop?: boolean;
}
const SPOTS: Spot[] = [
  { file: 'game-cua-re.png', room: 'hrg-1-cua-re', name: 'Cửa Rễ', d: {}, at: { x: 10, z: 3.5 }, near: 'cua-hrg-2', hint: 'Cửa gai còn đóng. Hãy phá gai trong phòng này trước.' },
  {
    file: 'game-loi-gai.png', room: 'hrg-2-loi-gai', name: 'Lõi Gai', d: { clearedRooms: ['hrg-1-cua-re'], activeBrazier: 'hrg-2-loi-gai', litBraziers: ['hrg-2-loi-gai'] },
    at: { x: 9.2, z: 13.2 }, near: 'gap-hang-loi-gai', hint: 'E · Tiếp cận', stop: false,
  },
  {
    file: 'game-hanh-lang-gai.png', room: 'hrg-3-hanh-lang-gai', name: 'Hành Lang Gai', d: { clearedRooms: ROOMS.slice(0, 2), activeBrazier: 'hrg-2-loi-gai', litBraziers: ['hrg-2-loi-gai'] },
    at: { x: 8, z: 18 }, near: 'gap-hang-hanh-lang', hint: 'E · Tiếp cận', stop: false,
  },
  {
    file: 'game-them-re.png', room: 'hrg-4-them-re', name: 'Thềm Rễ', d: { clearedRooms: ROOMS.slice(0, 4), activeBrazier: 'hrg-4-them-re', litBraziers: ['hrg-2-loi-gai', 'hrg-4-them-re'] },
    at: { x: 19, z: 9.4 }, near: 'hat-them-re', hint: 'E · Nhặt Hạt Mưa', flags: ['bac:hrg-them-re'], stop: false,
  },
  // Lòng Rễ: đứng chếch tây bắc ổ rễ để thấy cả ổ rễ của Mẹ Rễ Ngược và Nhạn bị trói trước vách sau (không có gợi ý E).
  {
    file: 'game-long-re.png', room: 'hrg-5-long-re', name: 'Lòng Rễ', d: { clearedRooms: ROOMS.slice(0, 4), activeBrazier: 'hrg-4-them-re', litBraziers: ['hrg-2-loi-gai', 'hrg-4-them-re'] },
    at: { x: 7.5, z: 3.4 }, stop: false,
  },
];

for (const s of SPOTS) {
  test(`ảnh trong game: ${s.name} (pixel 2D, HUD thật)`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1920, height: 1080 });
    await seedSave(page, caveSave(s.room, s.d, s.flags ? { flags: s.flags } : {}), s.name);
    await expect2d(page, s.room, 300);
    if (s.room === 'hrg-4-them-re') await walkTo(page, { x: 19, z: 12.6 }, { tolerance: 0.3 }); // lên bậc trước
    await walkTo(page, s.at, { tolerance: 0.3, ...(s.stop === false || !s.near ? {} : { stopWhenNearest: s.near }) });
    await waitNearest(page, s.near ?? null);
    if (s.hint) await expect(hud(page).hint).toHaveText(s.hint);
    else await expect(hud(page).hint).toBeHidden();
    const order = (await hangOf(page)).info!.order;
    expect(order).toContain('hero');
    expect(order).toContain('pet'); // Cú đi theo có hình 2D
    await page.waitForTimeout(900); // pet đi theo bắt kịp, vật che hết mờ dở
    expect((await hangOf(page)).view!.k).toBe(4); // 1920×1080: mỗi texel 4 × 4 điểm ảnh
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, s.file) });
    expect(errors).toEqual([]);
  });
}

test('khung GIF: từ Lối Rễ qua Khe Gai vào Cửa Rễ (game thật)', async ({ page }) => {
  test.skip(!SHOTS, 'chỉ quay khung khi DCVG_T153_SHOTS=1');
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await seedSave(page, petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: CU.uid, followerVisible: true }), 'Bãi Đá Chỉ Phương');
  await walkTo(page, { x: 3.5, z: 20 }, { stopWhenNearest: 'cong-loi-re-bac' });
  await waitNearest(page, 'cong-loi-re-bac');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkTo(page, { x: 49, z: 9 }, { tolerance: 0.6 });
  mkdirSync(GIF_DIR, { recursive: true });
  for (const f of readdirSync(GIF_DIR)) rmSync(join(GIF_DIR, f)); // không trộn khung của lần chạy trước
  let n = 0;
  /** Một khung GIF; `tag` (khe-gai, vao, cuoi) cho script ghép giữ khung đó lâu hơn. */
  const frame = async (tag?: string): Promise<void> => {
    await page.screenshot({ path: join(GIF_DIR, `khung-${String(n++).padStart(2, '0')}${tag ? `-${tag}` : ''}.png`) });
  };
  /** Đi tới `to` từng đoạn ngắn, chụp một khung sau mỗi đoạn. */
  const film = async (to: { x: number; z: number }, steps: number, stop?: string): Promise<void> => {
    const from = (await probe(page)).hero;
    for (let i = 1; i <= steps; i++) {
      const t = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps };
      await walkTo(page, t, { tolerance: 0.35, ...(stop && i === steps ? { stopWhenNearest: stop } : {}) });
      await frame();
    }
  };
  await frame();
  await film({ x: 55, z: 14 }, 6, 'khe-gai');
  await waitNearest(page, 'khe-gai');
  await expect(hud(page).hint).toHaveText('E · Vào Hang Rễ Gai');
  await frame('khe-gai');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Cửa Rễ');
  await expect2d(page, 'hrg-1-cua-re', 200);
  await frame('vao');
  await film({ x: 10, z: 16.5 }, 4);
  await film({ x: 11, z: 15 }, 2);
  await waitNearest(page, 'gap-hang-cua-re');
  await expect(hud(page).hint).toHaveText('E · Tiếp cận');
  await page.waitForTimeout(500);
  await frame('cuoi');
  expect(n).toBeGreaterThanOrEqual(12);
  expect(n).toBeLessThanOrEqual(20);
});
