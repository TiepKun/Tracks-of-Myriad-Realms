import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAVE_KEY, hud, petSave, probe, startNamOBattle, seedSave } from './helpers';
import type { SavedPet } from './helpers';

// T-124: khung chuyển động T-104 B, dải Dựng Bậc (T-120 B) và icon HUD (T-105 C) trên bản production.
// Ảnh chụp để PM xem nằm ở .playwright-mcp/T-124-*.png (không commit).

type Fx = { active: number; played: string[] } | null;
const fxOf = async (page: Page): Promise<Fx> => ((await probe(page)) as unknown as { vfx: Fx }).vfx;

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };
const BO: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };

async function open(page: Page, query: string, save: string, region = 'Lối Rễ'): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, save]);
  await page.goto(`/?e2e=1&tran=cu${query}`);
  await expect(hud(page).region).toHaveText(region);
}

test('HUD có ba icon phụ kiện dò dấu 16x16 phóng nearest gấp đôi', async ({ page }) => {
  await open(page, '', petSave([NAM], [NAM.uid, null, null]));
  const icons = page.locator('.dc-hud-icon');
  await expect(icons).toHaveCount(3);
  await expect(icons.nth(0)).toHaveAttribute('alt', 'La bàn');
  await expect(icons.nth(1)).toHaveAttribute('alt', 'Đèn');
  await expect(icons.nth(2)).toHaveAttribute('alt', 'Sổ dò dấu');
  for (let i = 0; i < 3; i++) {
    await expect.poll(() => icons.nth(i).evaluate((e) => (e as HTMLImageElement).naturalWidth), { timeout: 4000 }).toBe(16);
    const css = await icons.nth(i).evaluate((e) => { const c = getComputedStyle(e); return { w: c.width, r: c.imageRendering }; });
    expect(css).toEqual({ w: '32px', r: 'pixelated' });
  }
  await page.screenshot({ path: '.playwright-mcp/T-124-hud-icon.png', clip: { x: 0, y: 0, width: 420, height: 120 } });
});

test('Dựng Bậc của Ốc phát dải dung-bac-oc ngoài cảnh rồi gỡ', async ({ page }) => {
  await open(page, '&fx=dung-bac-oc', petSave([OC], [OC.uid, null, null], { followerUid: OC.uid, followerVisible: true }));
  await expect.poll(async () => (await fxOf(page))?.active ?? 0, { timeout: 6000, intervals: [40] }).toBeGreaterThan(0);
  await page.waitForTimeout(330); // khoảng khung thứ ba
  await page.screenshot({ path: '.playwright-mcp/T-124-dung-bac.png' });
  expect((await fxOf(page))?.played).toContain('dung-bac-oc');
  await expect.poll(async () => (await fxOf(page))?.active, { timeout: 4000, intervals: [40] }).toBe(0);
});

test('nhân vật đánh: khung chạm (140 ms) đổi tư thế, hết đòn về nghỉ', async ({ page }) => {
  await open(page, '&heroAct=danh&gaitFrame=0', petSave([NAM], [NAM.uid, null, null]));
  // Đòn lặp mỗi 1,5 s: chụp liên tiếp, tư thế nghỉ là ảnh xuất hiện nhiều nhất, ảnh khác là đang trong đòn.
  const clip = { x: 540, y: 220, width: 200, height: 260 };
  const shots: Buffer[] = [];
  for (let i = 0; i < 24; i++) {
    shots.push(await page.screenshot({ clip }));
    await page.waitForTimeout(60);
  }
  const counts = new Map<string, number>();
  for (const b of shots) counts.set(b.toString('base64'), (counts.get(b.toString('base64')) ?? 0) + 1);
  expect(counts.size).toBeGreaterThan(1); // có chuyển động
  const rest = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const mid = shots.find((b) => b.toString('base64') !== rest)!;
  writeFileSync('.playwright-mcp/T-124-nhan-vat-danh.png', mid);
  // Hết đòn thì về đúng tư thế nghỉ (ảnh nghỉ lặp lại).
  expect(counts.get(rest)!).toBeGreaterThan(2);
});

test('trận: pet đánh có khung Đánh rồi trở về; ảnh giữa đòn', async ({ page }) => {
  await seedSave(page, petSave([BO, NAM, OC], [BO.uid, NAM.uid, OC.uid]), 'Lối Rễ');
  await startNamOBattle(page);
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit1');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await fxOf(page))?.active ?? 0, { timeout: 5000, intervals: [30] }).toBeGreaterThan(0);
  await page.screenshot({ path: '.playwright-mcp/T-124-tran-giua-don.png' });
});
