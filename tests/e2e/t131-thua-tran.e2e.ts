import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, hud, petSave, probe, readSave, seedSave, startNamOBattle } from './helpers';
import type { SavedPet } from './helpers';

// T-131 (G4 của T-130): thua trận thì `main.ts` giữ vùng hiển thị và sân 3D tới khi màn kết quả đóng,
// để khung gục của vòng cuối chiếu hết; core đã đưa người chơi về Trạm nhưng phần hiển thị chỉ đổi khi bấm Về Trạm.

const WEAK: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 1, bond: 0, isLoan: true };

type Stage = { ours: number; down: number; downSettled: number; enemy: boolean; enemyDown: boolean; flashing: number } | null;
const stageOf = async (page: Page): Promise<Stage> => ((await probe(page)) as unknown as { stage: Stage }).stage;

test('thua trận: màn kết quả mở thì sân 3D còn và pet gục ở khung cuối; đóng màn thì về Trạm, sân gỡ sạch', async ({ page }) => {
  await seedSave(page, petSave([WEAK], [WEAK.uid]), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  expect(await stageOf(page)).toMatchObject({ ours: 1, down: 0, enemy: true });
  await fightAll(page, 30);
  await expect(page.locator('.dcb-result-text')).toContainText('Cả đội đã gục');

  // Màn kết quả đang mở: core đã về Trạm (bản lưu), nhưng cảnh vẫn là Lối Rễ cùng sân trận.
  expect((await readSave(page)).regionId).toBe('tram-giao-gioi');
  expect((await probe(page)).regionId).toBe('loi-re');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  // Vòng cuối còn xếp hàng trong sân: chờ tới khi pet gục diễn hết khung Gục (không đứng ngay lúc kết quả hiện).
  await expect.poll(async () => (await stageOf(page))?.downSettled, { timeout: 10_000 }).toBe(1);
  const open = await stageOf(page);
  expect(open).toMatchObject({ ours: 1, down: 1, downSettled: 1, enemy: true, enemyDown: false });
  await page.waitForTimeout(500);
  expect(await stageOf(page)).toMatchObject({ ours: 1, down: 1, downSettled: 1 }); // giữ nguyên khi màn kết quả còn mở
  expect((await probe(page)).regionId).toBe('loi-re');
  await page.screenshot({ path: '.playwright-mcp/T-131-thua-san-con.png' });
  const withStage = (await probe(page)).rendererInfo;

  // Đóng màn kết quả: về vùng hồi, sân gỡ, tài nguyên của sân trả hết.
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  await expectScreen(page, 'kham-pha');
  expect(await stageOf(page)).toBeNull();
  const after = await probe(page);
  expect(after.regionId).toBe('tram-giao-gioi');
  expect(after.uiBlocking).toBe(false);
  console.log(`[T-131] thua: sân còn ${JSON.stringify(withStage)}; sau đóng ${JSON.stringify(after.rendererInfo)}`);
  expect(after.rendererInfo.geometries).toBeLessThanOrEqual(withStage.geometries);
  expect(after.rendererInfo.textures).toBeLessThanOrEqual(withStage.textures);
  const s = await readSave(page);
  expect(s.regionId).toBe('tram-giao-gioi');
  expect(s.pets.every((p) => p.hp > 0)).toBe(true); // đội đã hồi phục
  await page.screenshot({ path: '.playwright-mcp/T-131-thua-ve-tram.png' });
});
