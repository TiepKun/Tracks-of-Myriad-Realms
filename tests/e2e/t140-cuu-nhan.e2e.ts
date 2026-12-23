import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, hud, petSave, probe, readSave, seedSave, waitNearest, walkPath, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-140 (M6 §5): cứu Nhạn. Không chơi qua giao diện trận (màn trận sắp thay bằng 1v1): dựng trạng thái đã thắng boss
// bằng bản lưu cũ (bossDefeated = true mà thiếu cờ nhan-duoc-cuu, như bản lưu từ bản build T-137). Tải thì móc sau boss
// chạy bù: cờ + lời cứu. Ra hang qua Đài Lửa Tinh, về Trạm gặp Nhạn, tải lại vẫn giữ.
// Tọa độ lấy từ src/core/data/regions/{hang-re-gai,loi-re,tram-giao-gioi}.ts.

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const FLAGS = [
  'nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai',
  'tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1',
];
const ROOMS = ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re', 'hrg-5-long-re'];
const WON = { clearedRooms: ROOMS, activeBrazier: 'hrg-4-them-re', litBraziers: ['hrg-2-loi-gai', 'hrg-4-them-re'], bossDefeated: true };

// Lời trong src/core/data/npcs.ts.
const RESCUE = 'Mẹ Rễ Ngược gục xuống. Rễ trói rút dần vào vách, Nhạn được thả ra. Nhạn: “Em lần theo dấu khắc của chị tới tận đây sao?';
const NHAN_FIRST = 'Đoàn sơ tán vẫn chờ ở Biển Treo. Cổng bên đó mở lại là chị dẫn em sang gặp họ.';
const NHAN_REPEAT = 'Chị đang chép đường qua Biển Treo vào sổ. Cổng mở là mình đi.';
const DIEP_AFTER = 'Nhạn về rồi, cháu thấy chưa?';

/** Lối Rễ: từ tu-khe-gai (52; 14) lên lối sau vách mưa, sang tây, rồi xuống theo đường chính tới cổng về Trạm. */
const KHE_GAI_TO_TRAM = [
  { x: 46, z: 3 }, { x: 24, z: 3 }, { x: 19, z: 12 }, { x: 19, z: 25 }, { x: 29, z: 25 }, { x: 29, z: 38 },
  { x: 10, z: 38 }, { x: 10, z: 47 }, { x: 20, z: 52 },
];
const NHAN_SPOT = { x: 12, z: 18.5 };

interface Dungeon { clearedRooms: string[]; activeBrazier: string | null; litBraziers: string[]; bossDefeated: boolean }
const dungeonOf = async (page: Page): Promise<Dungeon | undefined> =>
  ((await readSave(page)) as unknown as { dungeons?: Record<string, Dungeon> }).dungeons?.['hang-re-gai'];

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

function oldWonSave(regionId: string, flags = FLAGS): string {
  const v1 = JSON.parse(petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId, flags })) as Record<string, unknown>;
  return JSON.stringify({ ...v1, version: 2, checkpointId: regionId, dungeons: { 'hang-re-gai': WON } });
}

test('bản lưu cũ đã thắng boss: tải thì bù cờ và hiện lời cứu, không đánh lại boss; ra hang về Trạm gặp Nhạn; tải lại giữ', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await seedSave(page, oldWonSave('hrg-5-long-re'), 'Lòng Rễ');
  // Lời cứu (móc sau boss chạy bù khi tải): lời dẫn, rồi Nhạn nhờ báo Diệp và chỉ Biển Treo.
  const rescue = page.locator('.dc-toast', { hasText: 'Rễ trói rút' });
  await expect(rescue).toHaveCount(1);
  await expect(rescue).toContainText(RESCUE);
  await expect(rescue).toContainText('báo Diệp');
  await expect(rescue).toContainText('Biển Treo');
  await expect(page.locator('.dc-toast', { hasText: 'lỗi nhỏ' })).toHaveCount(0); // bù cốt truyện, không phải sửa lỗi
  await page.screenshot({ path: '.playwright-mcp/T-140-loi-cuu.png' });

  // Không đánh lại boss: vật neo đã tan, đứng ngay chỗ cũng không có gợi ý, E không mở trận.
  await walkTo(page, { x: 12, z: 11.5 }, { tolerance: 0.5 });
  expect((await probe(page)).nearest).toBeNull();
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  await expectScreen(page, 'kham-pha');

  // Sang Thềm Rễ: bản lưu được ghi, cờ cứu đã nằm trên đĩa.
  await walkTo(page, { x: 12, z: 23 }, { stopWhenNearest: 'cua-ve-hrg-4' });
  await waitNearest(page, 'cua-ve-hrg-4');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Thềm Rễ');
  const s1 = await readSave(page);
  expect(s1.flags).toContain('nhan-duoc-cuu');
  expect(s1.flags.filter((f) => f === 'nhan-duoc-cuu')).toHaveLength(1);
  expect(await dungeonOf(page)).toEqual(WON);

  // Đài Lửa Tinh 2 → "Về cửa hang" → Lối Rễ cạnh Khe Gai → đi về Trạm.
  await walkTo(page, { x: 6.5, z: 15 }, { stopWhenNearest: 'dai-lua-tinh-2' });
  await waitNearest(page, 'dai-lua-tinh-2');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'dai-lua');
  await page.getByRole('button', { name: 'Về cửa hang' }).click();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await expectScreen(page, 'kham-pha');
  await walkPath(page, KHE_GAI_TO_TRAM);
  await walkTo(page, { x: 20, z: 58 }, { stopWhenNearest: 'cong-tram' });
  await waitNearest(page, 'cong-tram');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');

  // Nhạn đứng ở Trạm (mô hình hiện), lần đầu nói lời mới và đặt cờ đã gặp.
  await expect.poll(async () => (await probe(page)).npcs, { timeout: 3000 }).toEqual(['diep', 'nhan']);
  await walkTo(page, NHAN_SPOT, { stopWhenNearest: 'nhan' });
  await waitNearest(page, 'nhan');
  await expect(hud(page).hint).toHaveText('E · Nói chuyện');
  await page.screenshot({ path: '.playwright-mcp/T-140-nhan-o-tram.png' });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toContainText(NHAN_FIRST);
  await expect.poll(async () => (await readSave(page)).flags.includes('gap-nhan-o-tram')).toBe(true);

  // Báo Diệp: Diệp có lời mới sau khi cứu Nhạn.
  await walkTo(page, { x: 18, z: 17 }, { stopWhenNearest: 'diep' });
  await waitNearest(page, 'diep');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toContainText(DIEP_AFTER);

  // Tải lại: không phát lại lời cứu, Nhạn vẫn ở Trạm và dùng lời lặp, tiến trình hang giữ nguyên.
  await page.reload();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  await page.waitForTimeout(800);
  await expect(page.locator('.dc-toast', { hasText: 'Rễ trói rút' })).toHaveCount(0);
  await expect.poll(async () => (await probe(page)).npcs, { timeout: 3000 }).toEqual(['diep', 'nhan']);
  await walkTo(page, NHAN_SPOT, { stopWhenNearest: 'nhan' });
  await waitNearest(page, 'nhan');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toHaveText(NHAN_REPEAT);
  const s2 = await readSave(page);
  expect(s2.regionId).toBe('tram-giao-gioi');
  expect(s2.flags).toEqual(expect.arrayContaining(['nhan-duoc-cuu', 'gap-nhan-o-tram']));
  expect(await dungeonOf(page)).toEqual(WON);
  expect(errors).toEqual([]);
});

test('chưa cứu Nhạn: Trạm không có Nhạn (không mô hình, không gợi ý ở chỗ đứng của Nhạn)', async ({ page }) => {
  const errors = trackErrors(page);
  await seedSave(page, petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId: 'tram-giao-gioi', flags: FLAGS }), 'Trạm Giao Giới');
  await expect.poll(async () => (await probe(page)).npcs, { timeout: 3000 }).toEqual(['diep']);
  await walkTo(page, NHAN_SPOT, { tolerance: 0.5 });
  expect((await probe(page)).nearest).toBeNull();
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await expect(page.locator('.dc-toast', { hasText: 'Biển Treo' })).toHaveCount(0);
  expect((await readSave(page)).flags).not.toContain('nhan-duoc-cuu');
  expect(errors).toEqual([]);
});
