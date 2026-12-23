import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, petSave, probe, seedSave, startNamOBattle } from './helpers';
import type { SavedPet } from './helpers';

// T-114: sân trận 3D trên bản production. Cảnh có đủ ba pet ta và địch, vòng sáng/dấu nhắm theo state, gỡ sạch khi rời trận.

const TRIO: SavedPet[] = [
  { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true },
  { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false },
  { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 30, bond: 0, isLoan: false },
];

type Stage = { ours: number; down: number; busy: boolean; enemy: boolean; ring: number | null; mark: number | null } | null;
const stageOf = async (page: Page): Promise<Stage> => ((await probe(page)) as unknown as { stage: Stage }).stage;

// T-131: màn kết quả hiện ngay khi vòng giải xong còn sân diễn vòng cuối theo hàng đợi. Chờ sân diễn hết rồi mới rời trận,
// để hai trận so sánh tài nguyên đều đã vẽ đủ dải hiệu ứng của mình (texture nạp lên GPU lúc dải vẽ lần đầu).
const settle = (page: Page): Promise<void> => expect.poll(async () => (await stageOf(page))?.busy, { timeout: 10_000 }).toBe(false);

test('sân trận có đủ ba pet ta và địch, vòng sáng và dấu nhắm khớp thẻ, gỡ sạch khi rời trận', async ({ page }) => {
  await seedSave(page, petSave(TRIO, [TRIO[0]!.uid, TRIO[1]!.uid, TRIO[2]!.uid]), 'Lối Rễ');
  expect(await stageOf(page)).toBeNull();
  const idle = (await probe(page)).rendererInfo;
  await startNamOBattle(page);
  await page.waitForTimeout(1200);
  const s = await stageOf(page);
  expect(s).toMatchObject({ ours: 3, enemy: true, down: 0, ring: 0 });
  // Ô bị nhắm trong cảnh trùng thẻ có nhãn "Bị nhắm".
  const cards = await page.locator('.dcb-card').evaluateAll((els) => els.map((e) => e.classList.contains('is-target')));
  expect(s!.mark).toBe(cards.indexOf(true) < 0 ? null : cards.indexOf(true)); // Xòe Tán không nhắm ô: null
  // Tab đổi pet đang chọn: vòng sáng đi theo.
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await stageOf(page))?.ring).toBe(1);
  expect(await page.locator('.dcb-card.is-active').count()).toBe(1);
  await page.screenshot({ path: '.playwright-mcp/T-114-san-tran.png' });

  // Chốt một vòng, sân vẫn giữ đủ pet; rồi đánh tới hết trận.
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit1'); // Đánh thường, tự nhảy sang pet chưa có lệnh
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await page.screenshot({ path: '.playwright-mcp/T-114-giua-don.png' });
  await expect.poll(async () => (await stageOf(page))?.ours).toBe(3);
  // Ý định kế (Hạt Bão Tử) nhắm một ô: dấu đỏ trong cảnh khớp thẻ "Bị nhắm".
  await expect(page.locator('.dcb-card.is-target')).toHaveCount(1);
  const hit = await page.locator('.dcb-card').evaluateAll((els) => els.findIndex((e) => e.classList.contains('is-target')));
  expect((await stageOf(page))?.mark).toBe(hit);
  await page.screenshot({ path: '.playwright-mcp/T-114-o-bi-nham.png' });

  // Rời trận (thua hoặc thắng đều gỡ sân): đánh tới khi kết quả hiện, bấm Tiếp tục.
  for (let i = 0; i < 20 && !(await page.locator('.dcb-result').isVisible()); i++) {
    const label = await page.locator('.dcb-round').textContent();
    // T-155: sân còn diễn vòng trước thì nút Chốt khóa tới khi ý định vòng mới hiện; Enter tua cho hiện ngay (không chốt).
    if (!(await page.locator('.dcb-submit').isEnabled()) && (await page.locator('.dcb-submit.is-playing').count())) await page.keyboard.press('Enter');
    for (let k = 0; k < 4 && !(await page.locator('.dcb-submit').isEnabled()); k++) {
      await page.keyboard.press((await page.locator('.dcb-act.is-dim').count()) ? 'Digit1' : 'Digit2');
    }
    if (await page.locator('.dcb-submit').isEnabled()) await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await page.locator('.dcb-result').isVisible()) || (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 })
      .toBe(true);
  }
  await expect(page.locator('.dcb-result')).toBeVisible();
  expect((await stageOf(page))?.ours).toBe(3); // còn sân cho tới khi bấm Tiếp tục
  await settle(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  expect(await stageOf(page)).toBeNull();
  const after1 = (await probe(page)).rendererInfo;
  // Rò tài nguyên: trận 1 nạp mô hình pet và dải VFX một lần (giữ suốt phiên, không tính là rò). Trận 2 cùng cảnh phải trả
  // đúng số geometry/texture của sau trận 1 (sai số 0): mỗi lần dựng sân phải dispose hết phần của mình.
  expect(after1.geometries).toBeGreaterThanOrEqual(idle.geometries);
  await page.keyboard.press('Escape'); // rời cuộc gặp: Nấm Ô trở lại hoang dã, đánh lại được
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await page.waitForTimeout(1200);
  expect((await stageOf(page))?.ours).toBe(3);
  await fightAll(page);
  await settle(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  expect(await stageOf(page)).toBeNull();
  const after2 = (await probe(page)).rendererInfo;
  expect(after2.geometries).toBe(after1.geometries);
  expect(after2.textures).toBe(after1.textures);
});
