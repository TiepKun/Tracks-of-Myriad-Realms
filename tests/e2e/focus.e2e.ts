import { expect, test } from '@playwright/test';
import { gotoLoiRe, startGame } from './helpers';

test('e. giữ D rồi mất focus cửa sổ: nhân vật dừng', async ({ page }, info) => {
  await startGame(page);
  await gotoLoiRe(page);
  await page.waitForTimeout(500);
  const canvas = page.locator('#game');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  // Đối chứng: đang giữ D thì cảnh đổi giữa hai ảnh.
  const m1 = await canvas.screenshot();
  await page.waitForTimeout(300);
  const m2 = await canvas.screenshot();
  expect(m1.equals(m2), 'đang giữ D mà cảnh không đổi (đối chứng)').toBe(false);

  // Mất focus: phát sự kiện blur lên window (headless không có focus thật).
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(1000); // chờ camera bám xong
  const s1 = await canvas.screenshot();
  await page.waitForTimeout(500);
  const s2 = await canvas.screenshot();
  await page.screenshot({ path: info.outputPath('e-sau-blur.png') });
  await page.keyboard.up('KeyD');
  expect(s1.equals(s2), 'sau blur cảnh vẫn đổi: nhân vật còn chạy').toBe(true);
});
