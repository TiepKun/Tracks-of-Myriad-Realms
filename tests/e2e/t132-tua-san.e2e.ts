import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { petSave, probe, seedSave, startNamOBattle } from './helpers';
import type { SavedPet } from './helpers';

// T-132: nút Chốt vòng không để sân 3D diễn trễ dồn so với thẻ HUD. Sân còn diễn thì nút hiện "Đang diễn…";
// Enter khi sân đang diễn tua nhanh phần còn lại, nên độ trễ không cộng dồn qua các vòng. T-155 (review vòng 1): khi sân diễn
// vòng vừa giải, HUD còn hiện ý định của vòng đó nên nút Chốt khóa và Enter chỉ tua; Enter lần nữa (đã thấy ý định mới) mới chốt.

// Cả đội chỉ Phòng thủ (Digit3) nên trận kéo dài nhiều vòng mà địch không gục.
const TANK: SavedPet[] = [
  { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true },
  { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 32, bond: 0, isLoan: false },
  { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 32, bond: 0, isLoan: false },
];

type Stage = { ours: number; down: number; busy: boolean; enemy: boolean; enemyDown: boolean; flashing: number } | null;
const stageOf = async (page: Page): Promise<Stage> => ((await probe(page)) as unknown as { stage: Stage }).stage;

test('bấm Enter liên tục nhiều vòng: sân và thẻ khớp nhau cuối mỗi vòng, độ trễ không cộng dồn', async ({ page }) => {
  await seedSave(page, petSave(TANK, TANK.map((p) => p.uid)), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  let shot = false;
  let rounds = 0;
  const lags: number[] = [];
  for (; rounds < 6 && !(await page.locator('.dcb-result').isVisible()); rounds++) {
    const label = await page.locator('.dcb-round').textContent();
    for (let k = 0; k < 4 && !(await page.locator('.dcb-submit').isEnabled()); k++) {
      await page.keyboard.press('Digit3');
    }
    await expect(page.locator('.dcb-submit')).toBeEnabled();
    await page.keyboard.press('Enter'); // sân đã diễn xong vòng trước (chờ ở cuối vòng lặp): chốt
    await expect
      .poll(async () => (await page.locator('.dcb-result').isVisible()) || (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 })
      .toBe(true);
    const t0 = Date.now();
    if (!shot && (await stageOf(page))?.busy) {
      // Vòng vừa chốt, sân đang diễn: nút hiện "Đang diễn…".
      await expect(page.locator('.dcb-submit')).toContainText('Đang diễn…');
      await page.screenshot({ path: '.playwright-mcp/T-132-dang-dien.png' });
      shot = true;
    }
    if (await page.locator('.dcb-result').isVisible()) break;
    await expect.poll(async () => (await stageOf(page))?.busy, { timeout: 6000 }).toBe(false);
    lags.push(Date.now() - t0);
    // Cuối vòng: sân khớp thẻ (số pet gục, địch gục).
    const downCards = await page.locator('.dcb-card.is-down').count();
    const s = await stageOf(page);
    expect(s?.down).toBe(downCards);
    expect(s?.flashing).toBe(0);
    const foeHp = (await page.locator('.dcb-foe-hp').textContent()) ?? '';
    expect(s?.enemyDown).toBe(/^HP 0\//.test(foeHp));
  }
  console.log(`[T-132] ${rounds} vòng; độ trễ sân sau mỗi vòng (ms): ${lags.join(', ')}`);
  expect(rounds).toBeGreaterThanOrEqual(3);
  expect(shot).toBe(true);
  // Không cộng dồn: mỗi vòng sân diễn xong trong chừng một vòng (vòng dài nhất ~3 s; chừa dư cho máy chậm vì dt của khung bị chặn ở 0,1 s). Không tua thì vòng thứ 4 đã trễ >7 s (cộng dồn ~1,8 s/vòng).
  for (const l of lags) expect(l).toBeLessThan(7000);
});

test('sân đang diễn: Enter chỉ tua, không chốt; nút khóa tới khi sân xong và đủ lệnh', async ({ page }) => {
  await seedSave(page, petSave(TANK, TANK.map((p) => p.uid)), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit3');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await page.locator('.dcb-round').textContent()) ?? '').toContain('Vòng 2');
  expect((await stageOf(page))?.busy).toBe(true);
  await expect(page.locator('.dcb-submit')).toBeDisabled();
  await page.keyboard.press('Enter'); // chưa chọn lệnh: tua, không chốt
  await expect.poll(async () => (await stageOf(page))?.busy).toBe(false);
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  await expect(page.locator('.dcb-submit')).toContainText('Chốt vòng');
});
