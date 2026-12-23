import { cpus, platform, release, totalmem } from 'node:os';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  LOI_RE, TRAM, expectScreen, fightAll, followerOf, hud, petSave, probe, readSave, screenOf, seedSave, startNamOBattle,
  talkToDiep, waitNearest, walkClue1ToClue2, walkClue2ToEncounter, walkTo, walkToClue1, walkToRim, withFollowerSamples,
} from './helpers';
import type { SavedPet } from './helpers';

// T-061: playtest e2e M3 trên bản production. Ca 1 không cấy bản lưu; các ca còn lại cấy bản lưu.

const NAM = 'pet:gap-nam-o';
const BENCH = { x: 8, z: 22 };
const pet = (uid: string, speciesId: string, hp: number, isLoan: boolean, level = 1): SavedPet => ({ uid, speciesId, level, hp, bond: 0, isLoan });
const BO1 = pet('loan:bo-den-1', 'bo-den', 32, true);
const BO2 = pet('loan:bo-den-2', 'bo-den', 32, true);
const OC = pet('pet:gap-oc', 'oc-bac-thang', 38, false);
const btn = (page: Page, name: string) => page.locator('.dc-party button', { hasText: name }).first();

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

async function talkDiep(page: Page): Promise<void> {
  await walkTo(page, TRAM.diep, { stopWhenNearest: 'diep' });
  await waitNearest(page, 'diep');
  const n = await page.locator('.dc-toast').count();
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast')).toHaveCount(n + 1);
}

function expectFollowing(dists: number[], label: string): void {
  expect(dists.length, `${label}: có mẫu follower`).toBeGreaterThan(5);
  const max = Math.max(...dists);
  const min = Math.min(...dists);
  console.log(`[T-061] ${label}: ${dists.length} mẫu, khoảng cách hero-pet min ${min.toFixed(2)} max ${max.toFixed(2)}`);
  expect(max, `${label}: pet bám sau hero (max ${max.toFixed(2)})`).toBeLessThan(4);
}

test('1. ca liền mạch M3 không cấy bản lưu: thuần hóa, Cho đi theo, Diệp, bàn chăm, Che Mưa, qua vách', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = trackErrors(page);
  await page.goto('/?e2e=1&tran=cu');
  await page.locator('.dc-card', { hasText: 'Nữ' }).first().click();
  await page.locator('.dc-card', { hasText: 'Chăm thú' }).first().click();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');

  // Diệp -> Lối Rễ -> 2 dấu -> Nấm Ô.
  await talkToDiep(page);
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
  await fightAll(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.keyboard.press('Digit1');
  await expect(page.locator('.dct-success')).toBeVisible();

  // Cho đi theo ngay ở màn thuần hóa.
  await page.locator('.dct-follow').click();
  await expect.poll(async () => (await readSave(page)).followerUid).toBe(NAM);
  await expect(page.locator('.dct-follow')).toHaveText('Đang đi theo');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  await expect.poll(async () => (await followerOf(page))?.visible).toBe(true);
  let s = await readSave(page);
  expect(s.followerVisible).toBe(true);

  // Tải lại điểm 1: sau thuần hóa.
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  s = await readSave(page);
  expect(s.pets.map((p) => p.uid)).toContain(NAM);
  expect(s.followerUid).toBe(NAM);
  expect(s.followerVisible).toBe(true);
  await expect.poll(async () => (await followerOf(page))?.visible).toBe(true);

  // Pet bám sau hero trên đường về cổng và qua cổng; ảnh pet đi theo ở Lối Rễ.
  const back = await withFollowerSamples(page, async () => {
    await walkTo(page, { x: 24, z: 50 }, { timeoutMs: 20000 });
    await page.screenshot({ path: '.playwright-mcp/t061-pet-di-theo-loi-re.png' });
    await walkTo(page, LOI_RE.gateToTram, { stopWhenNearest: 'cong-tram' });
  });
  expectFollowing(back.dists, 'Lối Rễ về cổng');
  await waitNearest(page, 'cong-tram');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  await expect.poll(async () => (await followerOf(page))?.visible).toBe(true);

  // Diệp: trả Bọ Đèn, +1 Khẩu phần.
  await talkDiep(page);
  s = await readSave(page);
  expect(s.pets.map((p) => p.uid)).toEqual([NAM]);
  expect(s.inventory['khau-phan']).toBe(1);

  // Bàn chăm: Cho ăn -> Nâng cấp Lv. 2.
  await walkTo(page, BENCH, { stopWhenNearest: 'ban-cham-pet' });
  await waitNearest(page, 'ban-cham-pet');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'doi');
  await btn(page, 'Cho ăn').click();
  await expect(page.locator('.dcp-msg')).toContainText('Đã cho ăn');
  await expect(btn(page, 'Nâng cấp')).toBeEnabled();
  await btn(page, 'Nâng cấp').click();
  await expect(page.locator('.dc-toast').last()).toContainText('Giờ nó giữ tán vững hơn rồi');
  s = await readSave(page);
  expect(s.pets[0]).toMatchObject({ uid: NAM, level: 2, bond: 1 });
  expect(s.followerUid).toBe(NAM);
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');

  // Tải lại điểm 2: sau nâng cấp.
  await page.reload();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  s = await readSave(page);
  expect(s.pets[0]).toMatchObject({ uid: NAM, level: 2, bond: 1 });
  expect(s.inventory['khau-phan']).toBe(0);
  expect(s.followerUid).toBe(NAM);
  expect(s.followerVisible).toBe(true);

  // Diệp lần nữa: hai Bọ Đèn mượn, đội 3.
  await talkDiep(page);
  s = await readSave(page);
  expect(s.pets.filter((p) => p.isLoan && p.speciesId === 'bo-den')).toHaveLength(2);
  expect(s.party.filter((u) => u !== null)).toHaveLength(3);
  expect(s.party).toContain(NAM);

  // Qua cổng, tới rìa luồng mưa; pet bám suốt đường.
  await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
  await waitNearest(page, 'cong-loi-re');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await expect.poll(async () => (await followerOf(page))?.visible).toBe(true);
  const toRim = await withFollowerSamples(page, () => walkToRim(page));
  expectFollowing(toRim.dists, 'Lối Rễ tới rìa mưa');

  // Che Mưa (pet đã đi theo nên có thể không cần Gọi).
  await page.screenshot({ path: '.playwright-mcp/t061-dai-mua-truoc-khi-mo.png' });
  console.log(`[T-061] gợi ý tại rìa mưa: ${await hud(page).hint.textContent()}`);
  await expect(hud(page).hint).toHaveText('E · Che Mưa');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('Rìa luồng mưa');
  expect((await readSave(page)).flags).toContain('mo-luong-mua');
  await page.waitForTimeout(600);
  await page.screenshot({ path: '.playwright-mcp/t061-dai-mua-sau-khi-mo.png' });

  // Tải lại điểm 3: sau Che Mưa, vách vẫn mở.
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  expect((await readSave(page)).flags).toContain('mo-luong-mua');
  await expect.poll(async () => (await followerOf(page))?.visible).toBe(true);
  const north = await withFollowerSamples(page, async () => {
    await walkToRim(page);
    return walkTo(page, { x: 22, z: 2.5 }, { timeoutMs: 10000 });
  });
  expect(north.result.hero.z).toBeLessThan(3.5);
  expectFollowing(north.dists, 'sau tải lại, qua vách');
  await page.waitForTimeout(1200);
  const f = (await followerOf(page))!;
  const p = await probe(page);
  const d = Math.hypot(p.hero.x - f.x, p.hero.z - f.z);
  console.log(`[T-061] sau vách: hero (${p.hero.x.toFixed(1)}, ${p.hero.z.toFixed(1)}), pet (${f.x.toFixed(1)}, ${f.z.toFixed(1)}), cách ${d.toFixed(2)}`);
  expect(d).toBeLessThan(3);
  expect(await screenOf(page)).toBe('kham-pha');
  expect(errors).toEqual([]);
});

test('2. đội đầy 3 pet: thắng, thuần hóa, Xếp đội thay một ô bằng Nấm Ô; hộp xác nhận Esc', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await seedSave(page, petSave([BO1, BO2, OC], [BO1.uid, BO2.uid, OC.uid]), 'Lối Rễ');
  await startNamOBattle(page);
  await fightAll(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');

  // Hộp xác nhận Esc (T-056): hiện, Esc lần nữa ở lại.
  await page.keyboard.press('Escape');
  await expect(page.locator('.dct-confirm')).toBeVisible();
  await page.screenshot({ path: '.playwright-mcp/t061-thuan-hoa-esc.png' });
  await page.keyboard.press('Escape');
  await expect(page.locator('.dct-confirm')).toHaveCount(0);
  expect(await screenOf(page)).toBe('thuan-hoa');

  await page.keyboard.press('Digit1');
  await expect(page.locator('.dct-success')).toBeVisible();
  let s = await readSave(page);
  expect(s.pets.filter((p) => p.uid === NAM)).toHaveLength(1);
  expect(s.party).toEqual([BO1.uid, BO2.uid, OC.uid]);
  await expect(page.locator('.dct-arrange')).toBeVisible();
  await page.screenshot({ path: '.playwright-mcp/t061-thuan-hoa-doi-day.png' });

  await page.locator('.dct-arrange').click();
  await expectScreen(page, 'doi');
  await expect(page.locator('.dcp-slot')).toHaveCount(3);
  await page.screenshot({ path: '.playwright-mcp/t061-menu-doi-3-pet.png' });
  await page.locator('.dcp-row', { hasText: 'Nấm Ô' }).click();
  await btn(page, 'Vào ô Giữa').click();
  await expect.poll(async () => (await readSave(page)).party).toEqual([BO1.uid, NAM, OC.uid]);
  await expect(page.locator('.dcp-slot').nth(1)).toContainText('Nấm Ô');
  await page.keyboard.press('Escape');
  await expectScreen(page, 'thuan-hoa'); // đóng menu vẫn ở màn thuần hóa
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');

  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  s = await readSave(page);
  expect(s.party).toEqual([BO1.uid, NAM, OC.uid]);
  expect(s.pets.filter((p) => p.uid === NAM)).toHaveLength(1);
  expect(errors).toEqual([]);
});

for (const [name, party] of [
  ['[trống, Nấm Ô, trống]', [null, 'pet:nam-o-sample', null]],
  ['[trống, trống, Bọ Đèn]', [null, null, 'loan:bo-den-1']],
] as [string, (string | null)[]][]) {
  test(`3. trận với đội có ô trống ${name}: ý định địch nhắm ô có pet, đánh tới cuối`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = trackErrors(page);
    const nam = pet('pet:nam-o-sample', 'nam-o', 30, false); // không có cờ tamed:gap-nam-o nên gặp Nấm Ô vẫn đánh được
    await seedSave(page, petSave([BO1, nam], party, { flags: ['nhan-bo-den'] }), 'Lối Rễ');
    await startNamOBattle(page);
    const names = (await page.locator('.dcb-card-name').allTextContents()).map((t) => t.trim());
    console.log(`[T-061] ${name}: thẻ pet ${JSON.stringify(names)}; ý định vòng 1: ${await page.locator('.dcb-intent').textContent()}`);
    const labels = ['Trái', 'Giữa', 'Phải'];
    const intents: string[] = [];
    await page.screenshot({ path: `.playwright-mcp/t061-o-trong-${party.findIndex((u) => u !== null)}.png` });
    await fightAll(page, 30, async () => {
      const intent = (await page.locator('.dcb-intent').textContent()) ?? '';
      intents.push(intent);
      // Ý định có nêu ô thì ô đó phải có pet.
      labels.forEach((l, i) => { if (new RegExp(`ô ${l}`, 'i').test(intent)) expect(party[i], `ý định nhắm ô ${l} trống: ${intent}`).not.toBeNull(); });
    });
    await expect(page.locator('.dcb-result')).toBeVisible();
    console.log(`[T-061] ${name}: ý định các vòng ${JSON.stringify(intents)}`);
    console.log(`[T-061] ${name}: kết quả "${await page.locator('.dcb-result-text').textContent()}"`);
    expect(errors).toEqual([]);
  });
}

test('5. FPS đi bộ có pet đi theo ở Lối Rễ, 1280x720', async ({ page }, info) => {
  test.setTimeout(120_000);
  const nam = pet(NAM, 'nam-o', 30, false);
  await seedSave(page, petSave([BO1, nam], [BO1.uid, null, null], { followerUid: NAM, followerVisible: true }), 'Lối Rễ');
  await expect.poll(async () => (await followerOf(page))?.visible).toBe(true);
  await page.waitForTimeout(1500);
  const sampling = page.evaluate(async () => {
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
  // Đi qua lại trong lúc đo (≈10 s).
  const route = [{ x: 22, z: 50 }, { x: 10, z: 47 }, { x: 10, z: 38 }, { x: 29, z: 38 }, { x: 10, z: 38 }, { x: 10, z: 47 }, { x: 22, z: 55 }];
  let stats: Awaited<typeof sampling> | null = null;
  void sampling.then((r) => { stats = r; });
  for (const pt of route) {
    if (stats) break;
    try { await walkTo(page, pt, { tolerance: 0.8, timeoutMs: 8000 }); } catch { /* chỉ cần chuyển động */ }
  }
  const result = await sampling;
  const cfg = `${cpus()[0]?.model ?? '?'} x${cpus().length}, ${Math.round(totalmem() / 2 ** 30)} GB, ${platform()} ${release()}, ${info.project.name} ${process.env.DCVG_GPU === '1' ? 'gpu-flags' : 'SwiftShader mặc định'}`;
  console.log(`[T-061] FPS đi bộ có pet đi theo 1280x720: ${JSON.stringify(result)} | máy: ${cfg}`);
  expect(result.fpsMean).toBeGreaterThan(5); // mốc sàn SwiftShader, không phải mục tiêu
});
