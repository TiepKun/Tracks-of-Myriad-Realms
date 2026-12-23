import { expect, test } from '@playwright/test';
import { hud } from './helpers';

// T-033: đầu dò chỉ đọc, chỉ có khi ?e2e=1.
const probeOf = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { __dcvgProbe?: () => unknown }).__dcvgProbe?.());

test('không có ?e2e=1 thì không có đầu dò', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => '__dcvgProbe' in window)).toBe(false);
});

test('?e2e=1: đầu dò trả vùng, vị trí, vật gần nhất, khóa UI, renderer.info', async ({ page }) => {
  await page.goto('/?e2e=1&tran=cu');
  const before = (await probeOf(page)) as { uiBlocking: boolean; regionId: string | null };
  expect(before.uiBlocking).toBe(true);
  expect(before.regionId).toBeNull();
  await page.locator('.dc-card', { hasText: 'Nam' }).first().click();
  await page.locator('.dc-card', { hasText: 'Dò dấu' }).first().click();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  const p = (await probeOf(page)) as {
    regionId: string;
    hero: { x: number; z: number };
    uiBlocking: boolean;
    rendererInfo: { geometries: number; textures: number; programs: number };
  };
  expect(p.regionId).toBe('tram-giao-gioi');
  expect(p.uiBlocking).toBe(false);
  expect(p.hero.x).toBeCloseTo(15, 0);
  expect(p.hero.z).toBeCloseTo(24, 0);
  expect(p.rendererInfo.geometries).toBeGreaterThan(0);
});
