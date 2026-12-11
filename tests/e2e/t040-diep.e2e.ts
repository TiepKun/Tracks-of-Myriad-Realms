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

// T-055: toast lời thoại của Diệp không chồng với chip gợi ý "E · …" (và không chồng HUD vùng/hạt).
for (const [w, h] of [[1280, 720], [1920, 1080]] as const) {
  test(`toast lời thoại Diệp không giao chip gợi ý ở ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await startGame(page);
    await talkToDiep(page);
    const toast = page.locator('.dc-toast').last();
    await expect(toast).toBeVisible();
    const box = async (sel: ReturnType<typeof page.locator>) => (await sel.boundingBox())!;
    const tb = await box(toast);
    const hint = hud(page).hint;
    await expect(hint).toBeVisible();
    const cases = [hint, hud(page).region, hud(page).seeds];
    for (const el of cases) {
      const b = await box(el);
      const overlap = tb.x < b.x + b.width && b.x < tb.x + tb.width && tb.y < b.y + b.height && b.y < tb.y + tb.height;
      expect(overlap, `toast ${JSON.stringify(tb)} giao ${JSON.stringify(b)}`).toBe(false);
    }
    await page.screenshot({ path: `.playwright-mcp/t055-toast-${w}.png` });
  });
}
