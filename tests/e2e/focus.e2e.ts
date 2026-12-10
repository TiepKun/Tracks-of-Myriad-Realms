import { expect, test } from '@playwright/test';
import { gotoLoiRe, probe, startGame } from './helpers';

test('e. giữ D rồi mất focus cửa sổ: nhân vật dừng, phím không kẹt', async ({ page }) => {
  await startGame(page);
  await gotoLoiRe(page);
  await page.keyboard.down('KeyD');
  try {
    // Đối chứng: đang giữ D thì x tăng.
    const a = await probe(page);
    await page.waitForTimeout(300);
    const b = await probe(page);
    expect(b.hero.x, 'đang giữ D mà x không tăng (đối chứng)').toBeGreaterThan(a.hero.x + 0.2);

    // Mất focus: phát sự kiện blur lên window (headless không có focus thật).
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(150);
    const s1 = await probe(page);
    await page.waitForTimeout(600);
    const s2 = await probe(page);
    expect(s2.hero.x, 'sau blur x vẫn đổi').toBeCloseTo(s1.hero.x, 3);
    expect(s2.hero.z, 'sau blur z vẫn đổi').toBeCloseTo(s1.hero.z, 3);
  } finally {
    await page.keyboard.up('KeyD');
  }
  // Phím không kẹt: sau khi nhả D rồi nhấn lại, nhân vật đi tiếp.
  const c1 = await probe(page);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(250);
  const c2 = await probe(page);
  await page.keyboard.up('KeyD');
  expect(c2.hero.x, 'sau blur nhấn D lại mà không đi').toBeGreaterThan(c1.hero.x + 0.1);
});
