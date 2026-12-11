import { cpus, platform, release, totalmem } from 'node:os';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, hud, petSave, probe, readSave, seedSave, waitNearest, walkPath, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-082: playtest e2e M4 trên bản production (Săn hiếm: Đài Dò Vết, hai nhánh dấu, trận Cú, thuần hóa, Chỉ Cổng).
// Ép rng của lần dò vết bằng cách cố định Date.now trước khi tải trang: main.ts khởi tạo SeededRng(Date.now() >>> 0)
// và lệnh dò vết là lần gọi rng đầu tiên của phiên. Seed 1 -> 62 (dấu mờ), seed 2 -> 73 (dấu rõ). Không sửa mã game.

const SEED_MO = 1;
const SEED_RO = 2;
const NAM: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const BO1: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const BO2: SavedPet = { uid: 'loan:bo-den-2', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram', 'mo-luong-mua'];
type Tr = Array<{ quality: string; status: string; clueIds: string[]; inspectedIds: string[] }>;

const tracesOf = async (page: Page): Promise<Tr> => ((await readSave(page)) as unknown as { traces: Tr }).traces;
const ticketsOf = async (page: Page): Promise<number> => (await readSave(page)).inventory['ve-do-vet'] ?? 0;

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

async function fixSeed(page: Page, seed: number): Promise<void> {
  await page.addInitScript((s) => { Date.now = () => s; }, seed);
}

function saveAt(regionId: string, pets: SavedPet[], tickets: number, traces: unknown[], extraFlags: string[] = []): string {
  const o = JSON.parse(petSave(pets, [pets[0]?.uid ?? null, pets[1]?.uid ?? null, pets[2]?.uid ?? null], {
    regionId, flags: [...FLAGS, ...extraFlags], inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': tickets },
  })) as Record<string, unknown>;
  o.traces = traces;
  o.claimedRewardIds = ['d03-khau-phan'];
  return JSON.stringify(o);
}
const traceRo = { id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'ro', clueIds: [], inspectedIds: [], encounterId: 'gap-cu-la-ban', status: 'mo-diem-gap' };

async function openDai(page: Page): Promise<void> {
  await walkTo(page, { x: 23, z: 24 }, { stopWhenNearest: 'dai-do-vet' });
  await waitNearest(page, 'dai-do-vet');
  await expect(hud(page).hint).toHaveText('E · Dò vết');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'dai-do-vet');
}

const BAI = {
  toEnc: [{ x: 10, z: 26 }, { x: 22, z: 27 }, { x: 24, z: 25 }, { x: 24, z: 17 }],
  encToDai: [{ x: 28, z: 17 }, { x: 28, z: 10 }, { x: 31, z: 10 }],
};
async function startCuBattle(page: Page): Promise<void> {
  await walkPath(page, BAI.toEnc);
  await waitNearest(page, 'gap-cu-la-ban');
  await expect(hud(page).hint).toHaveText('E · Tiếp cận');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
}

for (const [name, seedN, quality] of [['dấu mờ', SEED_MO, 'mo'], ['dấu rõ', SEED_RO, 'ro']] as const) {
  test(`1. nhánh ${name}: dò vết ép rng, ghi đúng nhánh, bản đồ đúng nhánh, tải lại giữ`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackErrors(page);
    await fixSeed(page, seedN);
    await seedSave(page, saveAt('tram-giao-gioi', [NAM], 1, []), 'Trạm Giao Giới');
    await openDai(page);
    await page.locator('.dct-dai .dct-act').click();
    await expect.poll(async () => (await tracesOf(page)).length).toBe(1);
    const t = (await tracesOf(page))[0]!;
    expect(t.quality).toBe(quality);
    if (quality === 'mo') {
      expect(t.clueIds).toEqual(['cu-manh-moi-1', 'cu-manh-moi-2']);
      expect(t.status).toBe('dang-theo');
    } else {
      expect(t.clueIds).toEqual([]);
      expect(t.status).toBe('mo-diem-gap');
    }
    expect(await ticketsOf(page)).toBe(0);
    await expect(page.locator('.dct-dai .dct-act')).toHaveText('Xem dấu vết', { timeout: 6000 });
    await page.locator('.dct-dai .dct-act').click();
    await expectScreen(page, 'ban-do');
    const map = page.locator('.dct-map');
    if (quality === 'mo') {
      await expect(map.locator('.dct-map-zone')).toHaveCount(1);
      await expect(map.locator('.dct-map-pin')).toHaveCount(0);
    } else {
      await expect(map.locator('.dct-map-pin')).toHaveCount(1);
      await expect(map.locator('.dct-map-zone')).toHaveCount(0);
    }
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(hud(page).region).toHaveText('Trạm Giao Giới');
    expect((await tracesOf(page))[0]!.quality).toBe(quality);
    expect(await ticketsOf(page)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test('2. bấm Dò vết liên tục (chuột x8 cùng lúc, Enter/E x6, bấm lại sau kết quả): chỉ trừ đúng 1 vé, một dấu vết', async ({ page }) => {
  test.setTimeout(150_000);
  await fixSeed(page, SEED_MO);
  await seedSave(page, saveAt('tram-giao-gioi', [NAM], 3, []), 'Trạm Giao Giới');
  await openDai(page);
  await page.evaluate(() => {
    const b = document.querySelector('.dct-act') as HTMLButtonElement;
    for (let i = 0; i < 8; i++) b.click();
  });
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Enter'); await page.keyboard.press('KeyE'); }
  await page.waitForTimeout(1500);
  expect((await tracesOf(page)).length).toBe(1);
  expect(await ticketsOf(page)).toBe(2);
  // Sau khi có kết quả, nút chuyển sang Xem dấu vết; bấm dò thêm khi đang theo một dấu vết bị từ chối.
  await expect(page.locator('.dct-dai .dct-act')).toHaveText('Xem dấu vết', { timeout: 6000 });
  expect(await ticketsOf(page)).toBe(2);
  expect((await tracesOf(page)).length).toBe(1);
  // Tải lại rồi mở lại Đài và bấm nữa: vẫn 1 dấu vết, 2 vé.
  await page.reload();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  await openDai(page);
  await page.evaluate(() => { const b = document.querySelector('.dct-act') as HTMLButtonElement; b.click(); });
  await page.waitForTimeout(500);
  const s = await readSave(page);
  expect((await tracesOf(page)).length).toBe(1);
  expect(s.inventory['ve-do-vet']).toBe(2);
});

test('3. thua trước Cú rồi tải lại: dấu vết còn, vé không đổi, pet không mất', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  const weak: SavedPet = { ...BO1, hp: 1 };
  await seedSave(page, saveAt('bai-da-chi-phuong', [weak], 0, [traceRo]), 'Bãi Đá Chỉ Phương');
  const before = await tracesOf(page);
  await startCuBattle(page);
  await fightAll(page);
  await expect(page.locator('.dcb-result-text')).toContainText('Cả đội đã gục');
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect(await tracesOf(page)).toEqual(before);
  let s = await readSave(page);
  expect(s.pendingTaming).toBeNull();
  expect(s.pets.map((p) => p.uid)).toEqual(['loan:bo-den-1']);
  await page.reload();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect(await tracesOf(page)).toEqual(before);
  s = await readSave(page);
  expect(s.inventory['ve-do-vet']).toBe(0);
  expect(s.flags).not.toContain('tamed:gap-cu-la-ban');
  // Dấu vết còn dùng được: Đài báo đang có dấu vết, nút Xem dấu vết.
  await openDai(page);
  await expect(page.locator('.dct-dai .dct-act')).toHaveText('Xem dấu vết');
  expect(errors).toEqual([]);
});

test('4+5. ba pet đấu Cú 72 HP, thuần hóa (dời mảnh quặng), Chỉ Cổng, bản đồ, kết demo, tải lại giữ cờ', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = trackErrors(page);
  await seedSave(page, saveAt('bai-da-chi-phuong', [NAM, BO1, BO2], 0, [traceRo]), 'Bãi Đá Chỉ Phương');
  await startCuBattle(page);
  await expect(page.locator('.dcb-card-name')).toHaveText(['Nấm Ô', 'Bọ Đèn', 'Bọ Đèn']);
  await page.screenshot({ path: '.playwright-mcp/t082-tran-cu-3-pet.png' });
  const rounds = await fightAll(page, 40);
  console.log(`[T-082] trận Cú 72 HP: kết quả sau ${rounds + 1} vòng chốt: "${await page.locator('.dcb-result-text').textContent()}"`);
  expect(await page.locator('.dcb-result-text').textContent()).not.toContain('Cả đội đã gục');
  expect((await readSave(page)).pendingTaming).not.toBeNull();
  expect((await readSave(page)).pets.map((p) => p.speciesId)).not.toContain('cu-la-ban');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');

  // Tải lại giữa lúc chờ thuần hóa: về lại màn thuần hóa.
  await page.reload();
  await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
  await expectScreen(page, 'thuan-hoa');
  await expect(page.locator('.dct-signal, .dct-taming').first()).toBeVisible();

  const labels = await page.locator('.dct-action, .dct-opt, button').allTextContents();
  console.log(`[T-082] nút màn thuần hóa Cú: ${JSON.stringify(labels.map((l) => l.trim()).filter(Boolean))}`);
  await page.getByText('Dời mảnh quặng').first().click();
  await expect(page.locator('.dct-feedback.is-good')).toBeVisible();
  await expect(page.locator('.dct-success')).toBeVisible();
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  let s = await readSave(page);
  expect(s.pets.filter((p) => p.uid === 'pet:gap-cu-la-ban')).toHaveLength(1);
  expect(s.pets.find((p) => p.uid === 'pet:gap-cu-la-ban')).toMatchObject({ level: 1, hp: 36 });
  expect(s.flags).toContain('tamed:gap-cu-la-ban');
  expect(s.pendingTaming).toBeNull();
  expect((await tracesOf(page))[0]!.status).toBe('xong');

  // Xác nhận lần hai không thêm cá thể.
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await expectScreen(page, 'kham-pha');
  expect((await readSave(page)).pets.filter((p) => p.uid === 'pet:gap-cu-la-ban')).toHaveLength(1);

  // Chỉ Cổng ở Đài Quan Sát.
  await page.reload();
  await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
  await walkPath(page, [{ x: 10, z: 18 }, ...BAI.encToDai]);
  await waitNearest(page, 'dai-quan-sat');
  await expect(hud(page).hint).toHaveText('E · Gọi Cú La Bàn');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('E · Chỉ Cổng');
  expect((await readSave(page)).flags).not.toContain('chi-cong-xong');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'ban-do');
  expect((await readSave(page)).flags).toContain('chi-cong-xong');
  // T-097: kết demo trả pet mượn, đội còn Nấm Ô, Cú vẫn đi theo.
  const afterGate = await readSave(page);
  expect(afterGate.pets.some((p) => p.uid.startsWith('loan:') || p.isLoan)).toBe(false);
  expect(afterGate.party.filter((u) => u !== null)).toEqual(['pet:gap-nam-o']);
  expect(afterGate.followerUid).toBe('pet:gap-cu-la-ban');
  await expect(page.locator('.dc-toast')).toContainText('Đã trả Bọ Đèn cho Diệp');
  const scene = page.locator('.dct-map.is-reveal');
  await expect(scene).toHaveCount(1);
  await expect(scene.locator('.dct-record-line')).toContainText('Biển Treo', { timeout: 6000 });
  await page.waitForTimeout(4500);
  await page.screenshot({ path: '.playwright-mcp/t082-ban-do-mo.png' });
  await scene.getByRole('button', { name: 'Tiếp tục' }).click();
  await expectScreen(page, 'ket-demo');
  await page.screenshot({ path: '.playwright-mcp/t082-ket-demo.png' });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({ path: '.playwright-mcp/t082-ket-demo-1080.png' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('.dct-ket').getByRole('button', { name: 'Tiếp tục khám phá' }).click();
  await expectScreen(page, 'kham-pha');

  // Tải lại: cờ còn, cảnh không phát lại.
  await page.reload();
  await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
  await expectScreen(page, 'kham-pha');
  s = await readSave(page);
  expect(s.flags).toContain('chi-cong-xong');
  expect(s.pets.some((p) => p.isLoan)).toBe(false);
  expect(s.party.filter((u) => u !== null)).toEqual(['pet:gap-nam-o']);
  await expect(page.locator('.dct-map, .dct-ket')).toHaveCount(0);
  expect((await probe(page)).uiBlocking).toBe(false);
  expect(errors).toEqual([]);
});

test('6. FPS trận Cú ba pet, 1280x720 (ghi cấu hình máy)', async ({ page }, info) => {
  test.setTimeout(180_000);
  await seedSave(page, saveAt('bai-da-chi-phuong', [NAM, BO1, BO2], 0, [traceRo]), 'Bãi Đá Chỉ Phương');
  await startCuBattle(page);
  await page.waitForTimeout(2000);
  const result = await page.evaluate(async () => {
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
  const cfg = `${cpus()[0]?.model ?? '?'} x${cpus().length}, ${Math.round(totalmem() / 2 ** 30)} GB, ${platform()} ${release()}, ${info.project.name} ${process.env.DCVG_GPU === '1' ? 'gpu-flags' : 'SwiftShader mặc định'}`;
  console.log(`[T-082] FPS trận Cú 3 pet 1280x720: ${JSON.stringify(result)} | máy: ${cfg}`);
  expect(result.fpsMean).toBeGreaterThan(5);
});
