import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAVE_KEY, expectScreen, fightAll, hud, petSave, probe, seedSave, startNamOBattle, waitNearest, walkClue1ToClue2, walkClue2ToEncounter, walkPath, walkTo, walkToClue1 } from './helpers';
import type { SavedPet } from './helpers';

// T-112: hiệu ứng chiêu T-107 A (billboard sprite qua PixelPass) trên bản production.

type Fx = { active: number; played: string[] } | null;
const fxOf = async (page: Page): Promise<Fx> => ((await probe(page)) as unknown as { vfx: Fx }).vfx;
const waitActive = (page: Page) => expect.poll(async () => (await fxOf(page))?.active ?? 0, { timeout: 4000, intervals: [40] }).toBeGreaterThan(0);

const BO: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 30, bond: 0, isLoan: false };

test('trận 3 pet: đòn của từng pet phát dải đúng loài tại ô địch, hết thì gỡ', async ({ page }) => {
  await seedSave(page, petSave([BO, NAM, CU], [BO.uid, NAM.uid, CU.uid]), 'Lối Rễ');
  await startNamOBattle(page);
  expect((await fxOf(page))?.played).toEqual([]);
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit1'); // Đánh thường cả ba
  await page.keyboard.press('Enter');
  await waitActive(page);
  await page.waitForTimeout(120);
  await page.screenshot({ path: '.playwright-mcp/T-112-giua-don.png' });
  await expect.poll(async () => (await fxOf(page))?.played.length, { timeout: 5000 }).toBeGreaterThanOrEqual(3);
  const played = (await fxOf(page))!.played;
  expect(played).toEqual(expect.arrayContaining(['danh-thuong-bo-den', 'danh-thuong-nam-o', 'danh-thuong-cu']));
  // Hết dải thì không còn gì chạy (800 ms mỗi dải, ba beat cách nhau).
  await expect.poll(async () => (await fxOf(page))?.active, { timeout: 8000 }).toBe(0);

  // Vòng sau: Kỹ năng (Tập trung 1 sau Đánh thường) phát dải kỹ năng.
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit2');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await fxOf(page))?.played.some((i) => i.startsWith('ky-nang-')), { timeout: 5000 }).toBe(true);
});

// T-124: Ốc Bậc Thang dùng Vỏ Xoắn (dải T-120 B) trong trận.
test('Ốc Bậc Thang dùng Vỏ Xoắn phát dải vo-xoan tại ô của Ốc', async ({ page }) => {
  const OC: SavedPet = { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };
  await seedSave(page, petSave([OC, NAM, CU], [OC.uid, NAM.uid, CU.uid]), 'Lối Rễ');
  await startNamOBattle(page);
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit1'); // Đánh thường để có Tập trung
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await fxOf(page))?.active, { timeout: 8000 }).toBe(0);
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit2'); // Kỹ năng cả ba
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await fxOf(page))?.played.includes('vo-xoan'), { timeout: 5000 }).toBe(true);
  await waitActive(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: '.playwright-mcp/T-124-vo-xoan.png' });
  await expect.poll(async () => (await fxOf(page))?.active, { timeout: 8000 }).toBe(0);
});

test('Thuần hóa thành công phát dải thuan-hoa khi màn thuần hóa đóng', async ({ page }) => {
  await seedSave(page, petSave([BO], [BO.uid, null, null]), 'Lối Rễ');
  await startNamOBattle(page);
  await fightAll(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.keyboard.press('Digit1'); // Che bằng lá: đúng
  await expect(page.locator('.dct-success')).toBeVisible();
  expect((await fxOf(page))?.played).not.toContain('thuan-hoa');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  await waitActive(page);
  await page.screenshot({ path: '.playwright-mcp/T-112-thuan-hoa.png' });
  expect((await fxOf(page))?.played).toContain('thuan-hoa');
});

test('Che Mưa phát dải che-mua cạnh pet đi theo', async ({ page }) => {
  const save = JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re', checkpointId: 'loi-re',
    inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 },
    pets: [{ uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false }],
    party: ['pet:gap-nam-o', null, null], followerUid: null, followerVisible: false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: ['d03-khau-phan'], traces: [], pendingTaming: null,
    flags: ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram'],
  });
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, save]);
  await page.goto('/?e2e=1&tran=cu');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
  await walkTo(page, { x: 22, z: 8 }, { stopWhenNearest: 'ria-luong-mua' });
  await waitNearest(page, 'ria-luong-mua');
  await page.keyboard.press('KeyE'); // Gọi Nấm Ô
  await expect(hud(page).hint).toHaveText('E · Che Mưa');
  await page.waitForTimeout(800); // pet tới cạnh
  await page.keyboard.press('KeyE');
  await waitActive(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: '.playwright-mcp/T-112-che-mua.png' });
  expect((await fxOf(page))?.played).toContain('che-mua');
  await expect.poll(async () => (await fxOf(page))?.active, { timeout: 4000 }).toBe(0);
});

test('Chỉ Cổng phát dải chi-cong rồi mới mở bản đồ', async ({ page }) => {
  const nam: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
  const cu: SavedPet = { uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false };
  const o = JSON.parse(petSave([nam, cu], [nam.uid, cu.uid, null], {
    regionId: 'bai-da-chi-phuong', flags: ['nhan-bo-den', 'tamed:gap-nam-o', 'tamed:gap-cu-la-ban', 'd03-ve-tram', 'mo-luong-mua'],
    inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 },
  })) as Record<string, unknown>;
  o.traces = [{ id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'ro', clueIds: [], inspectedIds: [], encounterId: 'gap-cu-la-ban', status: 'xong' }];
  o.claimedRewardIds = ['d03-khau-phan'];
  await seedSave(page, JSON.stringify(o), 'Bãi Đá Chỉ Phương');
  await walkPath(page, [{ x: 10, z: 18 }, { x: 28, z: 17 }, { x: 28, z: 10 }, { x: 31, z: 10 }]);
  await waitNearest(page, 'dai-quan-sat');
  await page.keyboard.press('KeyE'); // Gọi Cú La Bàn
  await expect(hud(page).hint).toHaveText('E · Chỉ Cổng');
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await waitActive(page);
  expect(await page.locator('.dct-map').count()).toBe(0); // bản đồ chưa mở trong lúc dải chạy
  await page.screenshot({ path: '.playwright-mcp/T-112-chi-cong.png' });
  expect((await fxOf(page))?.played).toContain('chi-cong');
  await expectScreen(page, 'ban-do');
});
