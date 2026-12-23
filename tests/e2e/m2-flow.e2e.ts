import { cpus, platform, release, totalmem } from 'node:os';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  LOI_RE, SAVE_KEY, TRAM, hud, probe, talkToDiep, walkClue1ToClue2, walkClue2ToEncounter, walkTo, walkToClue1,
} from './helpers';

// T-043: playtest e2e M2 trên bản production. Ca chính không cấy bản lưu; các ca còn lại cấy bản lưu
// (một lần, lần tải sau giữ bản lưu do game ghi) để dựng nhanh tình huống.

interface SavedPet { uid: string; speciesId: string; level: number; hp: number; bond: number; isLoan: boolean }
interface Saved { regionId: string; pets: SavedPet[]; party: (string | null)[]; flags: string[]; inventory: Record<string, number>; pendingTaming: unknown }

const readSave = async (page: Page): Promise<Saved> =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string) as Saved;
const screenOf = async (page: Page): Promise<string> => ((await probe(page)) as unknown as { screen: string }).screen;
const expectScreen = (page: Page, s: string) => expect.poll(() => screenOf(page), { timeout: 8000 }).toBe(s);

const BO_DEN = (hp = 32): SavedPet => ({ uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp, bond: 0, isLoan: true });
const CU: SavedPet = { uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:gap-oc', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };

function saveJson(pets: SavedPet[], seeds = 2): string {
  const party = [pets[0]?.uid ?? null, pets[1]?.uid ?? null, pets[2]?.uid ?? null];
  return JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re', checkpointId: 'tram-giao-gioi',
    inventory: { 'hat-mua': seeds, 'khau-phan': 0, 've-do-vet': 0 },
    pets, party, followerUid: null, followerVisible: false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: [], traces: [], pendingTaming: null,
    flags: ['nhan-bo-den', ...pets.filter((p) => !p.isLoan).map((p) => `tamed:${p.uid.slice(4)}`)],
  });
}

async function seed(page: Page, pets: SavedPet[]): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, saveJson(pets)]);
  await page.goto('/?e2e=1&tran=cu');
  await expect(hud(page).region).toHaveText('Lối Rễ');
}

async function walkToEncounter(page: Page): Promise<void> {
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
}
async function startBattle(page: Page): Promise<void> {
  await walkToEncounter(page);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
}

/** Đánh tới khi kết quả hiện; trả số vòng đã chốt. Ưu tiên Kỹ năng khi dùng được, không thì Đánh thường. */
async function fightToEnd(page: Page): Promise<number> {
  let rounds = 0;
  for (; rounds < 25; rounds++) {
    if (await page.locator('.dcb-result').isVisible()) break;
    const label = await page.locator('.dcb-round').textContent();
    const dim = await page.locator('.dcb-act.is-dim').count();
    await page.keyboard.press(dim ? 'Digit1' : 'Digit2');
    await expect(page.locator('.dcb-submit')).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await page.locator('.dcb-result').isVisible()) || (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 })
      .toBe(true);
  }
  await expect(page.locator('.dcb-result')).toBeVisible();
  return rounds;
}

/** Chốt một vòng chỉ đánh thường (Digit1) cho mọi pet; chờ số vòng đổi. */
async function basicRound(page: Page): Promise<void> {
  const label = await page.locator('.dcb-round').textContent();
  const alive = await page.locator('.dcb-card:not(.is-down)').count();
  for (let i = 0; i < alive; i++) await page.keyboard.press('Digit1');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 }).toBe(true);
}

test('1. ca chính M2 không cấy bản lưu: Diệp, hai dấu, thắng Nấm Ô, thuần hóa, đánh lại bị từ chối', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?e2e=1&tran=cu');
  await page.locator('.dc-card', { hasText: 'Nữ' }).first().click();
  await page.locator('.dc-card', { hasText: 'Chăm thú' }).first().click();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');

  await talkToDiep(page);
  await page.screenshot({ path: '.playwright-mcp/t043-diep-toast.png' });
  expect((await readSave(page)).party[0]).toBe('loan:bo-den-1');

  await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');

  await walkToClue1(page);
  await page.keyboard.press('KeyE');
  await expect(hud(page).seeds).toHaveText('Hạt Mưa × 1');
  await walkClue1ToClue2(page);
  await page.keyboard.press('KeyE');
  await expect(hud(page).seeds).toHaveText('Hạt Mưa × 2');
  await walkClue2ToEncounter(page);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');

  const rounds = await fightToEnd(page);
  const afterWin = await readSave(page);
  const hpLeft = afterWin.pets.find((p) => p.uid === 'loan:bo-den-1')?.hp;
  console.log(`[T-043] thắng Nấm Ô sau ${rounds + 1} vòng chốt; HP Bọ Đèn còn ${hpLeft}/32`);
  expect(afterWin.pendingTaming).not.toBeNull();
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.keyboard.press('Digit2'); // sai
  await expect(page.locator('.dct-feedback.is-bad')).toBeVisible();
  expect(await screenOf(page)).toBe('thuan-hoa');
  await page.keyboard.press('Digit1'); // đúng
  await expect(page.locator('.dct-feedback.is-good')).toBeVisible();
  await expect(page.locator('.dct-success')).toBeVisible();
  await page.screenshot({ path: '.playwright-mcp/t043-thuan-hoa-ok.png' });
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');

  const done = await readSave(page);
  expect(done.pets.map((p) => p.uid)).toContain('pet:gap-nam-o');
  expect(done.flags).toContain('tamed:gap-nam-o');
  expect(done.pendingTaming).toBeNull();
  expect(done.inventory['hat-mua']).toBe(2);

  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toContainText('đã thuần hóa');
  expect(await screenOf(page)).toBe('kham-pha');
  expect((await readSave(page)).pets.filter((p) => p.uid === 'pet:gap-nam-o')).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('2. thua trận: thông báo, về Trạm, HP đầy, Hạt Mưa và pet giữ nguyên', async ({ page }) => {
  test.setTimeout(150_000);
  await seed(page, [BO_DEN(1)]);
  await startBattle(page);
  await fightToEnd(page);
  await expect(page.locator('.dcb-result-text')).toContainText('Cả đội đã gục');
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect((await probe(page)).regionId).toBe('tram-giao-gioi');
  expect(await screenOf(page)).toBe('kham-pha');
  const s = await readSave(page);
  expect(s.regionId).toBe('tram-giao-gioi');
  expect(s.pets).toHaveLength(1);
  expect(s.pets[0]!.hp).toBe(32);
  expect(s.inventory['hat-mua']).toBe(2);
  await expect(hud(page).seeds).toHaveText('Hạt Mưa × 2');
  expect(s.pendingTaming).toBeNull();
});

test('3. tải lại giữa trận: về khám phá, HP như trước trận, vào lại được trận', async ({ page }) => {
  test.setTimeout(150_000);
  await seed(page, [BO_DEN(32)]);
  await startBattle(page);
  await basicRound(page);
  await basicRound(page);
  const before = await readSave(page);
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  expect(await screenOf(page)).toBe('kham-pha');
  const after = await readSave(page);
  expect(after.pets[0]!.hp).toBe(before.pets[0]!.hp);
  expect(after.pets[0]!.hp).toBe(32);
  const p = await probe(page);
  console.log(`[T-043] sau tải lại giữa trận hero ở (${p.hero.x.toFixed(1)}, ${p.hero.z.toFixed(1)}); điểm gặp (${LOI_RE.encounter.x}, ${LOI_RE.encounter.z})`);
  expect(p.uiBlocking).toBe(false);
  await startBattle(page);
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 1');
});

test('4. đội ba pet: đổi chỗ bằng phím 4 + ô đích, rồi Kỹ năng; đo FPS trong trận', async ({ page }, info) => {
  test.setTimeout(150_000);
  await seed(page, [BO_DEN(32), OC, CU]);
  await startBattle(page);
  const names = page.locator('.dcb-card-name');
  await expect(names).toHaveText(['Bọ Đèn', 'Ốc Bậc Thang', 'Cú La Bàn']);

  // Pet đang chọn là ô trái (Bọ Đèn): 4 rồi 2 = đổi chỗ với ô giữa. Hai pet kia đánh thường.
  await page.keyboard.press('Digit4');
  await expect(page.locator('.dcb-act').first()).toContainText('Ô');
  await page.keyboard.press('Digit2');
  await expect(page.locator('.dcb-card-cmd').first()).toContainText('Mất lượt · đổi với');
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Digit1');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await page.keyboard.press('KeyL'); // nhật ký thu gọn chỉ 4 dòng (T-052): mở rộng để thấy cả vòng
  await expect(page.locator('.dcb-log')).toContainText('đổi chỗ với');
  await page.keyboard.press('KeyL');
  await expect(names).toHaveText(['Ốc Bậc Thang', 'Bọ Đèn', 'Cú La Bàn']);
  await page.screenshot({ path: '.playwright-mcp/t043-tran-3-pet.png' });

  // Vòng 2: Ốc và Cú có Tập trung 1 -> dùng Kỹ năng; Bọ Đèn (mất lượt, Tập trung 0) đánh thường.
  await expect(page.locator('.dcb-card-focus').nth(0)).toContainText('Tập trung 1/2');
  await expect(page.locator('.dcb-card-focus').nth(1)).toContainText('Tập trung 0/2');
  await page.keyboard.press('Digit2');
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Digit2');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-log')).toContainText('dùng kỹ năng');

  // Đo FPS trong trận (rAF ~10 s sau khởi động 2 s).
  const stats = await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 2000));
    const ts: number[] = [];
    await new Promise<void>((done) => {
      const t0 = performance.now();
      const tick = (n: number): void => { ts.push(n); if (n - t0 < 10_000) requestAnimationFrame(tick); else done(); };
      requestAnimationFrame(tick);
    });
    const d = ts.slice(1).map((t, i) => t - ts[i]!).sort((a, b) => a - b);
    const g = document.createElement('canvas').getContext('webgl2');
    const ext = g?.getExtension('WEBGL_debug_renderer_info');
    return {
      frames: ts.length, medianMs: d[Math.floor(d.length / 2)]!, p95Ms: d[Math.floor(d.length * 0.95)]!, maxMs: d[d.length - 1]!,
      fpsMean: (ts.length - 1) / ((ts[ts.length - 1]! - ts[0]!) / 1000),
      gl: g && ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'không đọc được',
    };
  });
  const cfg = `${cpus()[0]?.model ?? '?'} x${cpus().length}, ${Math.round(totalmem() / 2 ** 30)} GB, ${platform()} ${release()}, chromium ${info.project.name} ${process.env.DCVG_GPU === '1' ? 'gpu-flags' : 'default'}`;
  console.log(`[T-043] FPS trong trận 1280x720: ${JSON.stringify(stats)} | máy: ${cfg}`);
  expect(stats.fpsMean).toBeGreaterThan(5); // mốc sàn cho SwiftShader, không phải mục tiêu
});
