import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOI_RE, SAVE_KEY, TRAM, hud, probe, waitNearest, walkClue1ToClue2, walkClue2ToEncounter, walkTo, walkToClue1 } from './helpers';

// T-059: pet đi theo. Bản lưu cấy sẵn: Nấm Ô sở hữu là follower, Bọ Đèn mượn ở đội.

interface Follower { x: number; z: number; visible: boolean }
const fol = async (page: Page): Promise<Follower | null> => ((await probe(page)) as unknown as { follower: Follower | null }).follower;
const screenOf = async (page: Page): Promise<string> => ((await probe(page)) as unknown as { screen: string }).screen;
const expectScreen = (page: Page, s: string) => expect.poll(() => screenOf(page), { timeout: 8000 }).toBe(s);

const NAM = { uid: 'pet:nam-o-sample', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const BO = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const save = (regionId: string): string =>
  JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId, checkpointId: 'tram-giao-gioi',
    inventory: { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 },
    pets: [BO, NAM], party: [BO.uid, null, null], followerUid: NAM.uid, followerVisible: true,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: [], traces: [], pendingTaming: null,
    flags: ['nhan-bo-den'],
  });

async function seed(page: Page, regionId: string, regionName: string): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, save(regionId)]);
  await page.goto('/?e2e=1&tran=cu');
  await expect(hud(page).region).toHaveText(regionName);
  await expect.poll(() => fol(page)).not.toBeNull();
}

test('pet đi theo sau hero 1-3 m, tới đích khi hero dừng', async ({ page }) => {
  await seed(page, 'tram-giao-gioi', 'Trạm Giao Giới');
  await walkTo(page, { x: TRAM.diep.x - 4, z: TRAM.diep.z }, { tolerance: 0.5 });
  await page.waitForTimeout(150);
  const p = await probe(page);
  const f = (await fol(page))!;
  const d = Math.hypot(p.hero.x - f.x, p.hero.z - f.z);
  expect(d, `khoảng cách ${d.toFixed(2)}`).toBeGreaterThan(0.8);
  expect(d).toBeLessThan(3);
  await page.waitForTimeout(1200);
  const f2 = (await fol(page))!;
  const d2 = Math.hypot(p.hero.x - f2.x, p.hero.z - f2.z);
  expect(d2, `đứng yên ${d2.toFixed(2)}`).toBeGreaterThan(1);
  expect(d2).toBeLessThan(2.2);
  await page.screenshot({ path: '.playwright-mcp/t059-pet-di-theo.png' });
});

test('ẩn khi vào trận và thuần hóa, hiện lại sau', async ({ page }) => {
  await seed(page, 'loi-re', 'Lối Rễ');
  expect((await fol(page))!.visible).toBe(true);
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await expect.poll(async () => (await fol(page))?.visible).toBe(false);
  for (let r = 0; r < 20 && !(await page.locator('.dcb-result').isVisible()); r++) {
    const label = await page.locator('.dcb-round').textContent();
    await page.keyboard.press((await page.locator('.dcb-act.is-dim').count()) ? 'Digit1' : 'Digit2');
    await expect(page.locator('.dcb-submit')).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await page.locator('.dcb-result').isVisible()) || (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 })
      .toBe(true);
  }
  await expect(page.locator('.dcb-result')).toBeVisible();
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  expect((await fol(page))!.visible).toBe(false);
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  await expect.poll(async () => (await fol(page))?.visible).toBe(true);
});

test('qua cổng 5 lần với pet đi theo: tài nguyên không tăng', async ({ page }) => {
  await seed(page, 'tram-giao-gioi', 'Trạm Giao Giới');
  const inTram: { geometries: number; textures: number; programs: number }[] = [];
  const inLoiRe: typeof inTram = [];
  for (let i = 0; i < 5; i++) {
    await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
    await waitNearest(page, 'cong-loi-re');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Lối Rễ');
    await expect.poll(() => fol(page)).not.toBeNull();
    await page.waitForTimeout(250);
    inLoiRe.push((await probe(page)).rendererInfo);
    await walkTo(page, LOI_RE.gateToTram, { stopWhenNearest: 'cong-tram' });
    await waitNearest(page, 'cong-tram');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Trạm Giao Giới');
    await expect.poll(() => fol(page)).not.toBeNull();
    await page.waitForTimeout(250);
    inTram.push((await probe(page)).rendererInfo);
  }
  for (const [name, arr] of [['Lối Rễ', inLoiRe], ['Trạm', inTram]] as const) {
    expect(arr[4]!.geometries, `${name}: ${JSON.stringify(arr)}`).toBeLessThanOrEqual(arr[0]!.geometries);
    expect(arr[4]!.textures, `${name}: ${JSON.stringify(arr)}`).toBeLessThanOrEqual(arr[0]!.textures);
    expect(arr[4]!.programs).toBeLessThanOrEqual(arr[0]!.programs);
  }
});
