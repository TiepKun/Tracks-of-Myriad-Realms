import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { expectScreen, petSave, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-156 (thử góc nhìn trận). Chụp từng khung cùng một vòng đánh ở các góc. KHÔNG chạy trong e2e thường.
// DCVG_CAPTURE_DIR=<thư mục ngoài repo> [GOC=A,B,C,C-boss] npx playwright test tests/e2e/t156-goc.e2e.ts
const DIR = process.env.DCVG_CAPTURE_DIR ?? '';
const STEP = 80;
test.skip(!DIR, 'chỉ chụp khi có DCVG_CAPTURE_DIR');
test.setTimeout(900_000);

const pet = (speciesId: string, hp: number): SavedPet => ({ uid: `pet:${speciesId}-1`, speciesId, level: 2, hp, bond: 0, isLoan: false });
const PETS = [pet('nam-o', 36), pet('cu-la-ban', 42), pet('oc-bac-thang', 44)];
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai', ...PETS.map((p) => `tamed:${p.uid.slice(4)}`)];
const MAX = Number(process.env.MAX ?? 110);

for (const name of (process.env.GOC ?? 'A,B,C').split(',')) {
  test(`góc ${name}`, async ({ page }) => {
    const BOSS = name.endsWith('-boss');
    const goc = name.charAt(0);
    mkdirSync(`${DIR}/${name}`, { recursive: true });
    const cleared = ['hrg-1-cua-re', 'hrg-2-loi-gai', ...(BOSS ? ['hrg-3-hanh-lang-gai', 'hrg-4-them-re'] : [])];
    const v1 = JSON.parse(petSave(PETS, PETS.map((p) => p.uid), { regionId: BOSS ? 'hrg-5-long-re' : 'hrg-3-hanh-lang-gai', flags: FLAGS })) as Record<string, unknown>;
    const save = JSON.stringify({ ...v1, version: 2, checkpointId: cleared.at(-1), dungeons: { 'hang-re-gai': { clearedRooms: cleared, activeBrazier: null, litBraziers: [], bossDefeated: false } } });
    await page.clock.install();
    await page.addInitScript((v) => localStorage.setItem('dcvg.save', v), save);
    await page.goto(`/?e2e=1&seed=7&goc=${goc}`);
    await expect(page.locator('.dc-hud-region')).toHaveText(BOSS ? 'Lòng Rễ' : 'Hành Lang Gai');
    const id = BOSS ? 'gap-hang-me-re' : 'gap-hang-hanh-lang';
    await walkTo(page, BOSS ? { x: 12, z: 12 } : { x: 8, z: 17 }, { stopWhenNearest: id });
    await waitNearest(page, id);
    await page.keyboard.press('KeyE');
    await expectScreen(page, 'tran');
    await page.waitForTimeout(2500);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200));
    let n = 0;
    const shoot = async (): Promise<void> => {
      await page.evaluate((ms) => {
        for (const a of document.getAnimations()) { a.pause(); a.currentTime = Number(a.currentTime ?? 0) + ms; if (a.currentTime >= Number(a.effect?.getComputedTiming().endTime ?? 0)) a.finish(); }
      }, STEP);
      await page.screenshot({ path: `${DIR}/${name}/${String(n++).padStart(3, '0')}.png` });
      await page.clock.runFor(STEP);
    };
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Digit1'); if (!BOSS) await page.keyboard.press('Enter'); }
    await expect(page.locator('.dcb-submit')).toBeEnabled();
    for (let i = 0; i < 8; i++) await shoot();
    await page.keyboard.press('Enter');
    await expect(page.locator('.dcb-round')).toContainText('2');
    await page.clock.runFor(70); // cho giao diện nhận biết sân đang diễn
    let tail = 0;
    while (n < MAX && tail < 10) {
      await shoot();
      if ((await page.locator('.dcb-submit.is-playing').count()) === 0) tail++;
    }
  });
}
