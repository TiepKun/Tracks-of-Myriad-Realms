import { expect, test } from '@playwright/test';
import { gotoLoiRe, hud, startGame, walkToClue1 } from './helpers';

test('c. lỗi ghi: banner Thử lại, Hạt Mưa không tăng, khôi phục rồi tăng đúng 1', async ({ page }, info) => {
  await startGame(page);
  await gotoLoiRe(page);
  await walkToClue1(page);
  await page.evaluate(() => {
    const w = window as unknown as { __orig?: typeof Storage.prototype.setItem };
    w.__orig = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await page.keyboard.press('KeyE');
  const banner = page.locator('.dc-banner');
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  await expect(hud(page).seeds).toHaveText('Hạt Mưa × 0');
  await page.screenshot({ path: info.outputPath('c1-banner.png') });

  await page.evaluate(() => {
    const w = window as unknown as { __orig: typeof Storage.prototype.setItem };
    Storage.prototype.setItem = w.__orig;
  });
  await banner.getByRole('button', { name: 'Thử lại' }).click();
  await expect(hud(page).seeds).toHaveText('Hạt Mưa × 1');
  await expect(banner).toBeHidden();
  await page.screenshot({ path: info.outputPath('c2-sau-thu-lai.png') });
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await expect(hud(page).seeds).toHaveText('Hạt Mưa × 1');
});

test('d. bản lưu hỏng: màn lỗi nạp, dcvg.save.bak giữ chuỗi gốc', async ({ page }, info) => {
  const corrupt = '{"v":1,"broken":';
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('dcvg.save', s), corrupt);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Không nạp được bản lưu' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('dcvg.save.bak'))).toBe(corrupt);
  await page.screenshot({ path: info.outputPath('d-load-error.png') });
});
