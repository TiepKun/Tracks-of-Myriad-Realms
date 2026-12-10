import { expect, test } from '@playwright/test';
import { LOI_RE, SAVE_KEY, gotoLoiRe, hud, startGame, probe, waitNearest, walkClue1ToClue2, walkClue2ToEncounter, walkTo, walkToClue1 } from './helpers';

test('b. đi trọn tuyến M1 bằng phím, tải lại giữ trạng thái', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await startGame(page, 'Nữ', 'Chăm thú');
  const h = hud(page);
  await page.screenshot({ path: info.outputPath('b1-tram.png') });

  await gotoLoiRe(page);
  await expect(h.seeds).toHaveText('Hạt Mưa × 0');
  // Gợi ý cổng không hiện ở spawn.
  await page.waitForTimeout(300);
  await expect(h.hint).toBeHidden();
  await page.screenshot({ path: info.outputPath('b2-loi-re-spawn.png') });

  await walkToClue1(page);
  await expect(h.hint).toHaveText('E · Xem dấu');
  await page.keyboard.press('KeyE');
  await expect(h.seeds).toHaveText('Hạt Mưa × 1');
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(40);
  }
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(400); // giữ phím: lặp, phải bị bỏ qua
  await page.keyboard.up('KeyE');
  await expect(h.seeds).toHaveText('Hạt Mưa × 1');
  await expect(h.hint).toHaveText('E · Xem lại dấu');
  await page.screenshot({ path: info.outputPath('b3-dau1.png') });

  await walkClue1ToClue2(page);
  await page.keyboard.press('KeyE');
  await expect(h.seeds).toHaveText('Hạt Mưa × 2');
  for (let i = 0; i < 5; i++) await page.keyboard.press('KeyE');
  await expect(h.seeds).toHaveText('Hạt Mưa × 2');
  await page.screenshot({ path: info.outputPath('b4-dau2.png') });

  await walkClue2ToEncounter(page);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'Gặp Nấm Ô' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('b5-tran-tam.png') });
  const before = await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Gặp Nấm Ô' })).toHaveCount(0);
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(before);
  await expect(h.seeds).toHaveText('Hạt Mưa × 2');

  await page.reload();
  await expect(h.region).toHaveText('Lối Rễ');
  await expect(h.seeds).toHaveText('Hạt Mưa × 2');
  await expect(page.locator('.dc-screen')).toHaveCount(0); // không hỏi chọn hero lại

  // Sau tải lại: về spawn Lối Rễ, đi xuống cổng về Trạm.
  await walkTo(page, LOI_RE.gateToTram, { stopWhenNearest: 'cong-tram' });
  await waitNearest(page, 'cong-tram');
  await expect(h.hint).toHaveText(/Đi tới Trạm Giao Giới/);
  await page.keyboard.press('KeyE');
  await expect(h.region).toHaveText('Trạm Giao Giới');
  await expect(h.seeds).toHaveText('Hạt Mưa × 2');
  await page.screenshot({ path: info.outputPath('b6-ve-tram.png') });
  expect((await probe(page)).regionId).toBe('tram-giao-gioi');
  expect(errors).toEqual([]);
});
