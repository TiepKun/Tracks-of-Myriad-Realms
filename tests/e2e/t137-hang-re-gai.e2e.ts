import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, hud, petSave, probe, readSave, seedSave, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-137 (M6 §1, §2, §4): Khe Gai mở sau kết demo, vào Cửa Rễ, cửa gai khóa tới khi thắng trận, thua trong hang về Đài.
// Tọa độ lấy từ src/core/data/regions/loi-re.ts, bai-da-chi-phuong.ts và hang-re-gai.ts.

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const TAMED = ['tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1'];
const BASE_FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', ...TAMED];

interface Dungeon { clearedRooms: string[]; activeBrazier: string | null; litBraziers: string[]; bossDefeated: boolean }
const dungeonOf = async (page: Page): Promise<Dungeon | undefined> =>
  ((await readSave(page)) as unknown as { dungeons?: Record<string, Dungeon> }).dungeons?.['hang-re-gai'];

/** Từ spawn Bãi Đá (tu-loi-re 10,20) qua cổng tây về Lối Rễ (tu-bai-da 48; 2,5), đi xuống tới Khe Gai (57,5; 14). */
async function walkToKheGai(page: Page): Promise<void> {
  await walkTo(page, { x: 3.5, z: 20 }, { stopWhenNearest: 'cong-loi-re-bac' });
  await waitNearest(page, 'cong-loi-re-bac');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkTo(page, { x: 48, z: 10 }, { tolerance: 0.8 });
  await walkTo(page, { x: 55, z: 14 }, { stopWhenNearest: 'khe-gai' });
  await waitNearest(page, 'khe-gai');
}

test('Khe Gai chưa có cờ kết demo: chỉ hiện lời chặn, E không vào được', async ({ page }) => {
  await seedSave(page, petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId: 'bai-da-chi-phuong', flags: BASE_FLAGS }), 'Bãi Đá Chỉ Phương');
  await walkToKheGai(page);
  await expect(hud(page).hint).toHaveText('Gai tím chặn khe. Có tiếng ai đó vọng ra…');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  await expect(hud(page).region).toHaveText('Lối Rễ');
  expect((await probe(page)).regionId).toBe('loi-re');
});

test('Khe Gai mở sau kết demo: vào Cửa Rễ, cửa gai khóa, thắng trận thì cửa mở sang Lõi Gai', async ({ page }) => {
  const flags = [...BASE_FLAGS, 'chi-cong-xong'];
  await seedSave(page, petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId: 'bai-da-chi-phuong', flags }), 'Bãi Đá Chỉ Phương');
  await walkToKheGai(page);
  await expect(hud(page).hint).toHaveText('E · Vào Hang Rễ Gai');
  await page.screenshot({ path: '.playwright-mcp/T-137-khe-gai.png' });
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Cửa Rễ');
  await expect(page.locator('.dc-toast').last()).toContainText('Nhạn');
  const entered = await readSave(page);
  expect(entered.regionId).toBe('hrg-1-cua-re');
  expect(entered.flags).toContain('vao-hang-re-gai');
  expect(await dungeonOf(page)).toEqual({ clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false });

  // Cửa đi tiếp còn gai: gợi ý nhắc phá gai, E không qua được.
  await walkTo(page, { x: 10, z: 3.5 }, { stopWhenNearest: 'cua-hrg-2' });
  await waitNearest(page, 'cua-hrg-2');
  await expect(hud(page).hint).toHaveText('Cửa gai còn đóng. Hãy phá gai trong phòng này trước.');
  await page.screenshot({ path: '.playwright-mcp/T-137-cua-gai-khoa.png' });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  await expect(hud(page).region).toHaveText('Cửa Rễ');

  // Trận hai Nấm Ô Nhiễm Gai: thắng thì gai tan, không thuần hóa, cửa mở.
  await walkTo(page, { x: 10, z: 13 }, { stopWhenNearest: 'gap-hang-cua-re' });
  await waitNearest(page, 'gap-hang-cua-re');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await fightAll(page, 20);
  await expect(page.locator('.dcb-result-text')).toContainText('Gai tan, Nấm Ô chạy về rừng.');
  await expect(page.locator('.dcb-result-text')).toContainText('Cửa gai đã mở.');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  expect((await readSave(page)).pendingTaming).toBeNull();
  expect((await dungeonOf(page))?.clearedRooms).toEqual(['hrg-1-cua-re']);
  // Trong hang HP không tự hồi sau trận.
  const hurt = (await readSave(page)).pets.some((p) => p.hp < ({ 'nam-o': 36, 'cu-la-ban': 42, 'oc-bac-thang': 44 } as Record<string, number>)[p.speciesId]!);
  expect(hurt).toBe(true);

  await walkTo(page, { x: 10, z: 3.5 }, { stopWhenNearest: 'cua-hrg-2' });
  await waitNearest(page, 'cua-hrg-2');
  await expect(hud(page).hint).toHaveText('E · Đi tới Lõi Gai');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lõi Gai');
  await page.screenshot({ path: '.playwright-mcp/T-137-loi-gai.png' });
  expect((await readSave(page)).regionId).toBe('hrg-2-loi-gai');
});

test('thua trong hang: về Đài Lửa Tinh đang kích hoạt, cả đội hồi đầy, phòng đã xong giữ nguyên', async ({ page }) => {
  const weak: SavedPet[] = [{ ...NAM, level: 1, hp: 1 }, { ...CU, level: 1, hp: 1 }];
  const v1 = JSON.parse(petSave(weak, [weak[0]!.uid, weak[1]!.uid, null], {
    regionId: 'hrg-3-hanh-lang-gai', flags: [...BASE_FLAGS, 'chi-cong-xong', 'vao-hang-re-gai'],
  })) as Record<string, unknown>;
  const cleared = ['hrg-1-cua-re', 'hrg-2-loi-gai'];
  const v2 = {
    ...v1, version: 2, checkpointId: 'hrg-2-loi-gai',
    dungeons: { 'hang-re-gai': { clearedRooms: cleared, activeBrazier: 'hrg-2-loi-gai', litBraziers: ['hrg-2-loi-gai'], bossDefeated: false } },
  };
  await seedSave(page, JSON.stringify(v2), 'Hành Lang Gai');
  await walkTo(page, { x: 8, z: 17 }, { stopWhenNearest: 'gap-hang-hanh-lang' });
  await waitNearest(page, 'gap-hang-hanh-lang');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await fightAll(page, 20);
  await expect(page.locator('.dcb-result-text')).toHaveText('Cả đội đã gục. Bạn được đưa về Đài Lửa Tinh ở Lõi Gai, đội đã hồi phục.');
  await expect(page.locator('.dcb-result button')).toHaveText('Về Đài Lửa Tinh (Enter)');
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Lõi Gai');
  await expectScreen(page, 'kham-pha');
  const p = await probe(page);
  expect(p.regionId).toBe('hrg-2-loi-gai');
  expect(Math.hypot(p.hero.x - 8, p.hero.z - 19)).toBeLessThan(0.5); // điểm xuất hiện cạnh Đài
  const s = await readSave(page);
  expect(s.regionId).toBe('hrg-2-loi-gai');
  expect(s.pets.map((x) => x.hp)).toEqual([30, 36]);
  expect((await dungeonOf(page))?.clearedRooms).toEqual(cleared);
  await page.screenshot({ path: '.playwright-mcp/T-137-thua-ve-dai.png' });

  // Đài ngay cạnh: mở menu, nghỉ (hồi, lưu), Esc đóng.
  await walkTo(page, { x: 6.5, z: 19 }, { stopWhenNearest: 'dai-lua-tinh-1' });
  await waitNearest(page, 'dai-lua-tinh-1');
  await expect(hud(page).hint).toHaveText('E · Đài Lửa Tinh');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'dai-lua');
  await expect(page.getByRole('button', { name: 'Về cửa hang' })).toBeVisible();
  await page.screenshot({ path: '.playwright-mcp/T-137-dai-lua.png' });
  await page.getByRole('button', { name: 'Nghỉ bên Đài (hồi đầy, lưu)' }).click();
  await expect(page.locator('.dct-lua .dct-ket-gate')).toHaveText('Cả đội đã hồi đầy. Đã lưu.');
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');
  expect((await probe(page)).uiBlocking).toBe(false);
});
