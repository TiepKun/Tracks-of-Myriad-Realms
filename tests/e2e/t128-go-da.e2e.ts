import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { hud, petSave, probe, readSave, seedSave, walkPath, waitNearest } from './helpers';
import type { SavedPet } from './helpers';

// T-128: Gờ Đá ở Bãi Đá Chỉ Phương trên bản production, đi đường chơi thật (Ốc đi theo, tới gờ, Dựng Bậc, lên gờ, nhặt Hạt Mưa, tải lại).
// Ảnh chụp để PM xem nằm ở .playwright-mcp/T-128-*.png (không commit).

const OC: SavedPet = { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'tamed:oc-1'];
const REGION = 'Bãi Đá Chỉ Phương';
// Từ cổng tây (10, 20) vòng phía tây rồi xuống chân bậc phía nam của gờ (24, 36).
const TO_FOOT = [{ x: 12, z: 26 }, { x: 18, z: 27 }, { x: 19.5, z: 34 }, { x: 22, z: 37 }, { x: 24, z: 36.4 }];
const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const FOLLOWING = { followerUid: OC.uid, followerVisible: true };

const heroY = async (page: Page): Promise<number> => ((await probe(page)) as unknown as { heroY: number }).heroY;
const save = (): string =>
  petSave([OC], [OC.uid, null, null], { regionId: 'bai-da-chi-phuong', flags: FLAGS, inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 }, ...FOLLOWING });

test('gờ chưa có bậc: chưa có Ốc thì chỉ nhắc, không lên được', async ({ page }) => {
  const noOc = petSave([NAM], [NAM.uid, null, null], { regionId: 'bai-da-chi-phuong', flags: ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'tamed:nam-o-1'], followerUid: NAM.uid, followerVisible: true });
  await seedSave(page, noOc, REGION);
  await walkPath(page, TO_FOOT);
  await waitNearest(page, 'go-da');
  await expect(hud(page).hint).toHaveText('Gờ đá cao. Ốc Bậc Thang có thể dựng bậc.');
  await page.screenshot({ path: '.playwright-mcp/T-128-go-da-chua-bac.png' });
  await page.keyboard.press('KeyE'); // không Ốc đi theo: không có lệnh, không đổi gì
  await page.waitForTimeout(300);
  expect((await readSave(page)).flags).not.toContain('bac:bai-da-go');
  // Đi thẳng lên gờ: bị chặn, vẫn đứng dưới đất.
  await walkPath(page, [{ x: 24, z: 31 }], { timeoutMs: 2500 }).catch(() => undefined);
  const p = await probe(page);
  expect(p.hero.z).toBeGreaterThan(33.2);
  expect(await heroY(page)).toBe(0);
});

test('Ốc đi theo: Dựng Bậc, lên gờ, nhặt Hạt Mưa một lần, tải lại vẫn còn bậc', async ({ page }) => {
  await seedSave(page, save(), REGION);
  await walkPath(page, TO_FOOT);
  await waitNearest(page, 'go-da');
  await expect(hud(page).hint).toHaveText('E · Dựng Bậc');
  await page.screenshot({ path: '.playwright-mcp/T-128-san-sang-dung-bac.png' });
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await readSave(page)).flags, { timeout: 4000 }).toContain('bac:bai-da-go');
  await expect.poll(async () => ((await probe(page)) as unknown as { vfx: { played: string[] } }).vfx.played, { timeout: 2000 }).toContain('dung-bac-oc');
  await page.waitForTimeout(450);
  await page.screenshot({ path: '.playwright-mcp/T-128-bac-vua-dung.png' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: '.playwright-mcp/T-128-bac-da-dung.png' });

  // Lên gờ qua bậc: độ cao 0,9, vật trên gờ hiện gợi ý.
  await walkPath(page, [{ x: 24, z: 34 }, { x: 24, z: 31.5 }]);
  await expect.poll(() => heroY(page), { timeout: 3000 }).toBeCloseTo(0.9, 1);
  await waitNearest(page, 'hat-tren-go');
  await expect(hud(page).hint).toHaveText('E · Nhặt Hạt Mưa');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '.playwright-mcp/T-128-tren-go.png' });
  await page.keyboard.press('KeyE');
  await expect(hud(page).seeds).toContainText('1');
  expect((await readSave(page)).inventory['hat-mua']).toBe(1);

  // Tải lại: bậc còn, nhân vật về chỗ đã lưu của vùng; lên lại được, không nhặt lại.
  await page.reload();
  await expect(hud(page).region).toHaveText(REGION);
  expect((await readSave(page)).flags).toContain('bac:bai-da-go');
  await page.waitForTimeout(600);
  await page.screenshot({ path: '.playwright-mcp/T-128-sau-tai-lai.png' });
  await walkPath(page, [{ x: 12, z: 26 }, { x: 18, z: 27 }, { x: 19.5, z: 34 }, { x: 22, z: 37 }, { x: 24, z: 35 }, { x: 24, z: 31.5 }]);
  await expect.poll(() => heroY(page), { timeout: 3000 }).toBeCloseTo(0.9, 1);
  await waitNearest(page, 'hat-tren-go');
  await expect(hud(page).hint).toHaveText('E · Xem lại dấu');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  expect((await readSave(page)).inventory['hat-mua']).toBe(1);

  // Xuống lại: từ bên cạnh gờ vẫn bị chặn.
  await walkPath(page, [{ x: 24, z: 36.4 }]);
  await expect.poll(() => heroY(page), { timeout: 3000 }).toBe(0);
});
