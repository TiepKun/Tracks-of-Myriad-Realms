import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOI_RE, SAVE_KEY, hud, probe, waitNearest, walkClue1ToClue2, walkClue2ToEncounter, walkTo, walkToClue1 } from './helpers';

// T-058: luồng mưa ngược ở Lối Rễ. Cấy bản lưu sau D03 (Nấm Ô Lv. 2, chưa đi theo), chạy trên bản production.

const saveJson = (flags: string[]): string =>
  JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re', checkpointId: 'loi-re',
    inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 },
    pets: [{ uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false }],
    party: ['pet:gap-nam-o', null, null], followerUid: null, followerVisible: false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: ['d03-khau-phan'], traces: [], pendingTaming: null,
    flags,
  });

async function seed(page: Page, flags: string[]): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, saveJson(flags)]);
  await page.goto('/?e2e=1&tran=cu');
  await expect(hud(page).region).toHaveText('Lối Rễ');
}

const D03 = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram'];

/** Từ spawn tới rìa luồng mưa (phía nam vách). */
async function walkToRim(page: Page): Promise<void> {
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
  await walkTo(page, { x: 22, z: 8 }, { stopWhenNearest: 'ria-luong-mua' });
  await waitNearest(page, 'ria-luong-mua');
}

const readFlags = async (page: Page): Promise<string[]> =>
  (JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string) as { flags: string[] }).flags;

test('Gọi Nấm Ô, Che Mưa, đi qua vách; tải lại vẫn qua được', async ({ page }) => {
  await seed(page, D03);
  await walkToRim(page);
  await expect(hud(page).hint).toHaveText('E · Gọi Nấm Ô');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('E · Che Mưa');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('Rìa luồng mưa');
  expect(await readFlags(page)).toContain('mo-luong-mua');

  const p = await walkTo(page, { x: 22, z: 2.5 }, { timeoutMs: 8000 });
  expect(p.hero.z).toBeLessThan(3.5);
  // hai chiều: quay về phía nam
  const back = await walkTo(page, { x: 22, z: 8 }, { timeoutMs: 8000 });
  expect(back.hero.z).toBeGreaterThan(7);

  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkToRim(page);
  await expect(hud(page).hint).toHaveText('Rìa luồng mưa');
  const north = await walkTo(page, { x: 22, z: 2.5 }, { timeoutMs: 8000 });
  expect(north.hero.z).toBeLessThan(3.5);
});

test('Không có cờ: đi vào vách bị chặn; chưa D03 thì không có E', async ({ page }) => {
  await seed(page, ['nhan-bo-den', 'tamed:gap-nam-o']);
  await walkToRim(page);
  await expect(hud(page).hint).toHaveText('Rìa luồng mưa');
  await page.keyboard.press('KeyE');
  await page.keyboard.down('KeyW'); // W+D: thẳng bắc (-z) trên thế giới, vào vách (T-109)
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2000);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyD');
  const p = await probe(page);
  expect(p.hero.z).toBeGreaterThan(5.5);
  expect(await readFlags(page)).not.toContain('mo-luong-mua');
});
