import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expectScreen, fightAll, petSave, probe, seedSave, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-138 (trình bày): quay video bốn cảnh trận Hang Rễ Gai từ game thật. KHÔNG chạy trong e2e thường.
// Chạy: DCVG_CAPTURE=1 DCVG_CAPTURE_DIR=<thư mục ngoài repo> DCVG_PORT=4185 npx playwright test tests/e2e/t138-gif.e2e.ts
// Ra: <DIR>/<cảnh>.webm và <DIR>/marks.json (mốc thời gian, mili giây từ lúc mở video). Dựng GIF: docs/art/ingame/T-138/README.md.
const CAPTURE = process.env.DCVG_CAPTURE === '1';
const DIR = process.env.DCVG_CAPTURE_DIR ?? '';
test.skip(!CAPTURE || !DIR, 'chỉ quay khi DCVG_CAPTURE=1 và có DCVG_CAPTURE_DIR');
test.setTimeout(240_000);

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const TAMED = ['tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1'];
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai', ...TAMED];
const PARTY = [NAM.uid, CU.uid, OC.uid];
const BASE = `http://localhost:${Number(process.env.DCVG_PORT ?? 4180)}`;

async function seedRoom(page: Page, roomId: string, regionName: string, cleared: string[]): Promise<void> {
  const v1 = JSON.parse(petSave([NAM, CU, OC], PARTY, { regionId: roomId, flags: FLAGS })) as Record<string, unknown>;
  const v2 = {
    ...v1, version: 2, checkpointId: cleared.at(-1) ?? 'tram-giao-gioi',
    dungeons: { 'hang-re-gai': { clearedRooms: cleared, activeBrazier: null, litBraziers: [], bossDefeated: false } },
  };
  await seedSave(page, JSON.stringify(v2), regionName);
}

async function enterBattle(page: Page, anchor: string, at: { x: number; z: number }): Promise<void> {
  await walkTo(page, at, { stopWhenNearest: anchor });
  await waitNearest(page, anchor);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await probe(page);
}

/** Mở context có quay video 1280x720; trả hàm now() = mili giây từ lúc bắt đầu quay. */
async function recorded(browser: import('@playwright/test').Browser, name: string) {
  mkdirSync(`${DIR}/raw-${name}`, { recursive: true });
  const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, baseURL: BASE, recordVideo: { dir: `${DIR}/raw-${name}`, size: { width: 1280, height: 720 } } });
  const page = await ctx.newPage();
  return { ctx, page, now: (): number => Date.now() - t0 };
}

const MARKS = `${DIR}/marks.json`;
const marks: Record<string, Record<string, number>> = CAPTURE && DIR && existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, 'utf8')) : {};
const saveMarks = (): void => writeFileSync(MARKS, JSON.stringify(marks, null, 1));
const room4 = ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re'];

test('cảnh a: chon-o-dich', async ({ browser }) => {
  const { ctx, page, now } = await recorded(browser, 'chon-o-dich');
  await seedRoom(page, 'hrg-3-hanh-lang-gai', 'Hành Lang Gai', ['hrg-1-cua-re', 'hrg-2-loi-gai']);
  await enterBattle(page, 'gap-hang-hanh-lang', { x: 8, z: 17 });
  await expect(page.locator('.dcb-foe')).toHaveCount(3);
  await page.waitForTimeout(1200);
  const m: Record<string, number> = { start: now() - 800 };
  await page.keyboard.press('Digit1');
  await expect(page.locator('.dc-battle.is-picking')).toBeVisible();
  await page.waitForTimeout(900);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900);
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(900);
  await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
  m.end = now();
  marks['chon-o-dich'] = m; saveMarks();
  await ctx.close();
});

test('cảnh b: dien-rong-o-gai', async ({ browser }) => {
  const { ctx, page, now } = await recorded(browser, 'dien-rong-o-gai');
  await seedRoom(page, 'hrg-3-hanh-lang-gai', 'Hành Lang Gai', ['hrg-1-cua-re', 'hrg-2-loi-gai']);
  await enterBattle(page, 'gap-hang-hanh-lang', { x: 8, z: 17 });
  await expect(page.locator('.dcb-foe')).toHaveCount(3);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Digit1'); await page.keyboard.press('Enter'); }
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.waitForTimeout(900);
  const m: Record<string, number> = { start: now() - 900 };
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-card-spike:visible').first()).toContainText('Ô Gai', { timeout: 15000 });
  m.spike = now();
  // Mốc theo nhịp sân, không theo HUD: nút chốt có lớp is-playing suốt lúc sân diễn đòn; chờ nó hết rồi thêm 0,8 giây.
  await page.locator('.dcb-submit.is-playing').first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => undefined);
  await page.locator('.dcb-submit.is-playing').first().waitFor({ state: 'detached', timeout: 30000 });
  await page.waitForTimeout(800);
  m.end = now();
  marks['dien-rong-o-gai'] = m; saveMarks();
  await ctx.close();
});

test('cảnh c và d: boss Lòng Rễ', async ({ browser }) => {
  const { ctx, page, now } = await recorded(browser, 'boss');
  await seedRoom(page, 'hrg-5-long-re', 'Lòng Rễ', room4);
  await enterBattle(page, 'gap-hang-me-re', { x: 12, z: 12 });
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
  await page.evaluate(() => {
    const w = window as unknown as { __ev: { t: number; s: string }[] };
    w.__ev = [];
    const seen = new Set<string>();
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('.dcb-foe-callout:not([hidden])')) {
        const s = el.textContent ?? '';
        if (s && !seen.has(s + '|' + Math.floor(Date.now() / 1500))) { seen.add(s + '|' + Math.floor(Date.now() / 1500)); w.__ev.push({ t: Date.now(), s }); }
      }
      for (const el of document.querySelectorAll('.dcb-foe-intent')) {
        if ((el.textContent ?? '').includes('Choáng') && !w.__ev.some((e) => e.s === 'INTENT:Choáng')) w.__ev.push({ t: Date.now(), s: 'INTENT:Choáng' });
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await page.waitForTimeout(1500);
  const m: Record<string, number> = { start: now() - 1000 };
  const wallStart = Date.now() - now();
  await page.keyboard.press('Digit1'); await page.keyboard.press('Digit3'); await page.keyboard.press('Digit3');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  m.round1 = now();
  await fightAll(page, 40, async () => {
    if ((await page.locator('.dcb-log').textContent())?.includes('giai đoạn 2')) throw new Error('stop');
    // Nhịp người chơi: chữ nổi sống 1,6 giây; nếu chốt vòng nhanh hơn, chữ mới đè lên chữ cũ đang mờ dần nên quay không thấy (ghi trong README).
    await page.waitForTimeout(1800);
  }).catch(() => undefined);
  await page.waitForTimeout(3500);
  m.end = now();
  const ev = await page.evaluate(() => (window as unknown as { __ev: { t: number; s: string }[] }).__ev);
  const evs = ev.map((e) => ({ at: e.t - wallStart, s: e.s }));
  writeFileSync(`${DIR}/boss-events.json`, JSON.stringify(evs, null, 1));
  marks['boss'] = m; saveMarks();
  await ctx.close();
});
