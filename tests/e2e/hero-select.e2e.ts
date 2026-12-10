import { expect, test } from '@playwright/test';
import { startGame, hud } from './helpers';
import type { Body, Calling } from './helpers';

const BODIES: Body[] = ['Nam', 'Nữ'];
const CALLINGS: Calling[] = ['Dò dấu', 'Chăm thú'];

for (const body of BODIES) {
  for (const calling of CALLINGS) {
    test(`a. chọn ${body} + ${calling} vào Trạm Giao Giới`, async ({ page }, info) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Nhà Chinh Phục' })).toBeVisible();
      await startGame(page, body, calling);
      await expect(hud(page).seeds).toHaveText('Hạt Mưa × 0');
      await page.screenshot({ path: info.outputPath(`a-${body}-${calling}.png`.replace(/ /g, '_')) });
      const saved = await page.evaluate(() => localStorage.getItem('dcvg.save'));
      expect(saved).toContain(body === 'Nam' ? 'nam' : 'nu');
      expect(errors).toEqual([]);
    });
  }
}
