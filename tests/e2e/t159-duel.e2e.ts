import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { DuelProbe } from '../../src/game/probe';
import { SAVE_KEY, hud, probe, walkClue1ToClue2, walkClue2ToEncounter, walkToClue1 } from './helpers';

// T-159: trận 1v1 là trận mặc định của game (trận ba ô cũ chỉ còn qua `?e2e=1&tran=cu`).

const pet = (uid: string, speciesId: string, hp: number) => ({ uid, speciesId, level: 1, hp, bond: 0, isLoan: false });
const save = (pets: ReturnType<typeof pet>[]): string =>
  JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re', checkpointId: 'tram-giao-gioi',
    inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 },
    pets, party: [pets[0]!.uid, pets[1]?.uid ?? null, pets[2]?.uid ?? null], followerUid: null, followerVisible: false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: [], traces: [], pendingTaming: null, flags: ['nhan-bo-den'],
  });

const snap = async (page: Page): Promise<{ screen: string; duel: DuelProbe | null }> => (await probe(page)) as unknown as { screen: string; duel: DuelProbe | null };
const duel = async (page: Page): Promise<DuelProbe> => (await snap(page)).duel!;

async function enter(page: Page, pets: ReturnType<typeof pet>[]): Promise<void> {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k!)) localStorage.setItem(k!, v!); }, [SAVE_KEY, save(pets)]);
  await page.goto('/?e2e=1');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await snap(page)).screen).toBe('tran');
  await expect(page.locator('.dcd-screen')).toBeVisible();
}

/** Ra một lệnh rồi tua tới hết lượt. */
async function act(page: Page, keys: string[]): Promise<void> {
  const before = (await duel(page)).turn;
  for (const k of keys) await page.keyboard.press(k);
  await expect.poll(async () => (await duel(page)).busy || (await duel(page)).turn > before).toBe(true);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await duel(page)).busy).toBe(false);
}
const result = (page: Page) => page.locator('.dcd-result');

test('thắng Nấm Ô bằng phím: HP tụt đúng lúc trúng đòn, kết quả chờ diễn xong, rồi sang thuần hóa', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await enter(page, [pet('a', 'bo-den', 32), pet('b', 'cu-la-ban', 36)]);
  await expect(page.locator('.dcd-intent')).toContainText('Xòe Tán');
  await expect(page.locator('.dcd-member')).toHaveCount(2);

  // Kỹ năng khóa khi Tập trung 0: bấm chỉ hiện lý do, không mất lượt.
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Digit2');
  await expect(page.locator('.dcd-hint')).toContainText('Tập trung');
  expect((await duel(page)).turn).toBe(1);

  // Lượt đầu xem hết, không tua.
  await page.keyboard.press('Digit1');
  await expect.poll(async () => (await duel(page)).busy).toBe(true);
  await expect.poll(async () => (await duel(page)).foeHp, { timeout: 15000 }).toBe(23);
  await expect.poll(async () => (await duel(page)).busy, { timeout: 20000 }).toBe(false);

  for (let i = 0; i < 15 && !(await result(page).isVisible()); i++) {
    const ready = (await page.locator('.dcd-pips i.is-on').count()) > 0;
    await act(page, ['Digit1', ready ? 'Digit2' : 'Digit1']);
  }
  await expect(result(page)).toContainText('Nấm Ô không còn sức chống cự');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snap(page)).screen).toBe('thuan-hoa');
  await expect(page.locator('.dcd-screen')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('đổi pet mất lượt: pet mới đứng sân và ăn đòn đã báo', async ({ page }) => {
  await enter(page, [pet('a', 'bo-den', 32), pet('b', 'cu-la-ban', 36), pet('c', 'oc-bac-thang', 38)]);
  await act(page, ['Digit1', 'Digit3']); // qua lượt Xòe Tán
  await expect(page.locator('.dcd-intent')).toContainText('Hất Bào Tử');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.dcd-row')).toHaveCount(3);
  await expect(page.locator('.dcd-row').nth(1)).toContainText('mất lượt này');
  await act(page, ['Digit2']);
  expect(await duel(page)).toMatchObject({ active: 'b', ownHp: 30, foeHp: 30 });
  await expect(page.locator('.dcd-plate.is-own')).toContainText('Cú La Bàn');
});

test('pet gục thì chọn pet khác không mất lượt; cả đội gục thì về Trạm', async ({ page }) => {
  await enter(page, [pet('a', 'bo-den', 1), pet('b', 'cu-la-ban', 1)]);
  await act(page, ['Digit1', 'Digit1']);
  await act(page, ['Digit1', 'Digit1']); // Hất Bào Tử hạ Bọ Đèn
  await expect(page.locator('.dcd-hint')).toHaveText('Chọn pet vào sân');
  await page.keyboard.press('Escape');
  await expect(page.locator('.dcd-row')).toHaveCount(2); // không thoát được bước chọn
  await act(page, ['Digit2']);
  expect(await duel(page)).toMatchObject({ active: 'b', ownHp: 1 });
  for (let i = 0; i < 4 && !(await result(page).isVisible()); i++) await act(page, ['Digit1', 'Digit1']);
  await expect(result(page)).toContainText('Cả đội đã gục');
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect((await snap(page)).screen).toBe('kham-pha');
  // Cảnh 3D chạy lại: nhân vật đi được.
  const x = (await probe(page)).hero.x;
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await probe(page)).hero.x).not.toBe(x);
  await page.keyboard.up('KeyD');
});
