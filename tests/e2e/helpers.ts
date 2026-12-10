import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

export const SAVE_KEY = 'dcvg.save';

export type Body = 'Nam' | 'Nữ';
export type Calling = 'Dò dấu' | 'Chăm thú';

export const hud = (page: Page): { region: Locator; seeds: Locator; hint: Locator } => ({
  region: page.locator('.dc-hud-region'),
  seeds: page.locator('.dc-hud-seeds'),
  hint: page.locator('.dc-hud-hint'),
});

/** Mở trang với localStorage trống (context mới) và chọn Nhà Chinh Phục. */
export async function startGame(page: Page, body: Body = 'Nam', calling: Calling = 'Dò dấu'): Promise<void> {
  await page.goto('/');
  await page.locator('.dc-card', { hasText: body }).first().click();
  await page.locator('.dc-card', { hasText: calling }).first().click();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
}

/**
 * Giữ phím cho tới khi gợi ý HUD khớp `until` (mặc định) hoặc hết `maxMs`.
 * Dùng HUD làm cảm biến vì bản production không có __dcvg.
 */
export async function holdUntilHint(page: Page, keys: string[], until: RegExp, maxMs = 8000): Promise<void> {
  const hint = hud(page).hint;
  for (const k of keys) await page.keyboard.down(k);
  const t0 = Date.now();
  try {
    while (Date.now() - t0 < maxMs) {
      if (!(await hint.isHidden()) && until.test((await hint.textContent()) ?? '')) return;
      await page.waitForTimeout(30);
    }
  } finally {
    for (const k of keys) await page.keyboard.up(k);
  }
  throw new Error(`Hết ${maxMs} ms mà gợi ý không khớp ${until}; gợi ý hiện tại: ${await hint.textContent()}`);
}

/** Giữ phím đúng `ms` mili giây (đoạn đi quanh vách, không có cảm biến). */
export async function hold(page: Page, keys: string[], ms: number): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
}

/** Từ Trạm (spawn bat-dau) đi lên cổng rồi nhấn E; vào Lối Rễ. */
export async function gotoLoiRe(page: Page): Promise<void> {
  await holdUntilHint(page, ['KeyW'], /Đi tới Lối Rễ/);
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
}

/** Từ spawn Lối Rễ tới dấu 1. */
export async function walkToClue1(page: Page): Promise<void> {
  await holdUntilHint(page, ['KeyW'], /Xem dấu/);
}

/** Từ dấu 1 (đã xem) tới dấu 2: qua khe tây, sang đông, lên qua lối đông. */
export async function walkClue1ToClue2(page: Page): Promise<void> {
  await hold(page, ['KeyA'], 2000);
  await hold(page, ['KeyW'], 2900);
  await hold(page, ['KeyD'], 3500);
  await holdUntilHint(page, ['KeyW'], /Xem dấu/);
}

/** Từ dấu 2 tới điểm gặp Nấm Ô. */
export async function walkClue2ToEncounter(page: Page): Promise<void> {
  await hold(page, ['KeyA'], 2000);
  await holdUntilHint(page, ['KeyW'], /Tiếp cận/);
}
