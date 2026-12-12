import { expect, test } from '@playwright/test';
import { startGame, walkTo } from './helpers';

// T-101: render pixel 2.5D (camera trực giao, hậu kỳ lưới pixel, khóa pixel theo camera) trên bản production.

test('đứng yên sau khi đi: hai khung liên tiếp giống nhau, không rung', async ({ page }) => {
  await startGame(page, 'Nam', 'Dò dấu', '&still=1'); // T-115: tạm dừng hoạt ảnh nền, vật tĩnh vẫn phải giống từng byte
  await walkTo(page, { x: 18, z: 19 }, { tolerance: 0.5 });
  await page.waitForTimeout(2500); // camera bám xong rồi dừng hẳn
  const a = await page.screenshot();
  await page.waitForTimeout(300);
  const b = await page.screenshot();
  expect(a.equals(b)).toBe(true);
});

test('cuộn chuột đổi zoom của camera trực giao và vẫn không rung', async ({ page }) => {
  await startGame(page, 'Nam', 'Dò dấu', '&still=1'); // T-115: tạm dừng hoạt ảnh nền, vật tĩnh vẫn phải giống từng byte
  await page.waitForTimeout(800);
  const before = await page.screenshot();
  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, -300); // zoom vào
  await page.waitForTimeout(1500);
  const zoomed = await page.screenshot();
  expect(zoomed.equals(before)).toBe(false);
  const again = await page.screenshot();
  expect(zoomed.equals(again)).toBe(true);
});
