import { expect, test } from '@playwright/test';
import { SAVE_KEY, TRAM, hud, probe, startGame, talkToDiep, waitNearest, walkTo } from './helpers';

// T-040: Diệp giao Bọ Đèn mượn; cổng Lối Rễ chỉ mở sau khi gặp Diệp.
test('chưa gặp Diệp: cổng bị từ chối; gặp rồi qua được; tải lại vẫn có Bọ Đèn', async ({ page }) => {
  await startGame(page);

  await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
  await waitNearest(page, 'cong-loi-re');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toHaveText('Hãy gặp Diệp trước khi vào rừng.');
  expect((await probe(page)).regionId).toBe('tram-giao-gioi');

  await talkToDiep(page);
  const saved = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string);
  expect(saved.flags).toContain('nhan-bo-den');
  expect(saved.party[0]).toBe('loan:bo-den-1');

  await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
  await waitNearest(page, 'cong-loi-re');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');

  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  const after = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string);
  expect(after.pets.map((p: { uid: string }) => p.uid)).toEqual(['loan:bo-den-1']);
  expect(after.flags).toContain('nhan-bo-den');
});
