import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { hud, petSave, probe, seedSave, TRAM, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-160: (1) toast xếp dọc trong một hộp, không chồng nhau; (2) ô đất của NPC có cờ chỉ có khi NPC hiện.

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const FLAGS = [
  'nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai',
  'tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1',
];
const ROOMS = ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re', 'hrg-5-long-re'];

function save(regionId: string, flags: string[], bossDefeated: boolean): string {
  const v1 = JSON.parse(petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId, flags })) as Record<string, unknown>;
  return JSON.stringify({
    ...v1, version: 2, checkpointId: regionId,
    dungeons: { 'hang-re-gai': { clearedRooms: ROOMS, activeBrazier: 'hrg-4-them-re', litBraziers: ['hrg-2-loi-gai', 'hrg-4-them-re'], bossDefeated } },
  });
}

async function boxes(page: Page, sel: string): Promise<Array<{ x: number; y: number; w: number; h: number }>> {
  return page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
}
const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('hai toast cùng lúc (sửa lỗi + lời cứu): xếp dọc, hộp không giao nhau, không đè HUD cố định', async ({ page }) => {
  await seedSave(page, save('hrg-5-long-re', FLAGS, false), 'Lòng Rễ');
  const toasts = page.locator('.dc-toast');
  await expect(toasts).toHaveCount(2);
  await expect(page.locator('.dc-toasts')).toHaveCount(1);
  await expect(toasts.nth(0)).toContainText('lỗi nhỏ');
  await expect(toasts.nth(1)).toContainText('Rễ trói rút');
  const [a, b] = await boxes(page, '.dc-toast');
  expect(overlap(a!, b!)).toBe(false);
  expect(b!.y).toBeGreaterThanOrEqual(a!.y + a!.h); // cái mới nằm dưới cái cũ
  const fixed = await boxes(page, '.dc-hud-region, .dc-hud-seeds, .dc-hud-kit, .dc-hud-keys');
  expect(fixed.length).toBeGreaterThan(0);
  for (const f of fixed) for (const t of [a!, b!]) expect(overlap(f, t)).toBe(false);
  expect(await page.locator('.dc-toasts').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  await page.screenshot({ path: '.playwright-mcp/T-160-hai-toast.png' });
  // Cái hết hạn (4 s) gỡ thì cái còn lại dồn lên vị trí đầu.
  await expect(toasts).toHaveCount(1, { timeout: 8000 });
  const [rest] = await boxes(page, '.dc-toast');
  expect(rest!.y).toBeCloseTo(a!.y, 0);
});

test('viewport hẹp 960x540: toast dài không đè túi đồ, gợi ý phím', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await seedSave(page, save('tram-giao-gioi', FLAGS, true), 'Trạm Giao Giới'); // thắng boss, chưa cứu Nhạn: toast lời cứu dài
  await expect(page.locator('.dc-toast').first()).toBeVisible();
  await walkTo(page, TRAM.diep);
  await expect(hud(page).hint).toBeVisible();
  const toasts = await boxes(page, '.dc-toast');
  expect(toasts.length).toBeGreaterThan(0);
  const fixed = await boxes(page, '.dc-hud-region, .dc-hud-seeds, .dc-hud-kit, .dc-hud-keys, .dc-hud-hint');
  expect(fixed.length).toBeGreaterThan(3);
  for (const f of fixed) for (const t of toasts) expect(overlap(f, t)).toBe(false);
});

test('viewport 960x540, hai toast cùng lúc (ca T-154): không giao nhau, không đè HUD, toast mới nhất nằm trọn trong viewport', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await seedSave(page, save('hrg-5-long-re', FLAGS, false), 'Lòng Rễ');
  await expect(page.locator('.dc-toast').first()).toBeVisible();
  await expect(page.locator('.dc-toast')).toHaveCount(2);
  const toasts = await boxes(page, '.dc-toast');
  expect(toasts.length).toBeGreaterThan(0);
  for (let i = 0; i < toasts.length; i++) for (let j = i + 1; j < toasts.length; j++) expect(overlap(toasts[i]!, toasts[j]!)).toBe(false);
  const fixed = await boxes(page, '.dc-hud-region, .dc-hud-seeds, .dc-hud-kit, .dc-hud-keys');
  expect(fixed.length).toBeGreaterThan(0);
  for (const f of fixed) for (const t of toasts) expect(overlap(f, t)).toBe(false);
  const last = toasts[toasts.length - 1]!;
  expect(last.y).toBeGreaterThanOrEqual(0);
  expect(last.y + last.h).toBeLessThanOrEqual(540);
  expect(last.x).toBeGreaterThanOrEqual(0);
  expect(last.x + last.w).toBeLessThanOrEqual(960);
});

test('ô đất của Nhạn chỉ có khi Nhạn hiện: chưa cứu thì là nền thường, đã cứu thì như Diệp', async ({ page, browser }) => {
  await seedSave(page, petSave([NAM, CU, OC], [CU.uid, NAM.uid, OC.uid], { regionId: 'tram-giao-gioi', flags: FLAGS }), 'Trạm Giao Giới'); // chưa vào hang: chưa cứu Nhạn
  await expect.poll(async () => (await probe(page)).npcs).toEqual(['diep']);
  const before = (await probe(page)).npcGround;
  await page.screenshot({ path: '.playwright-mcp/T-160-tram-chua-cuu.png' });

  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } }); // bản lưu riêng, không dùng chung localStorage
  const page2 = await ctx2.newPage();
  await seedSave(page2, save('tram-giao-gioi', [...FLAGS, 'nhan-duoc-cuu'], true), 'Trạm Giao Giới');
  await expect.poll(async () => (await probe(page2)).npcs).toEqual(['diep', 'nhan']);
  const after = (await probe(page2)).npcGround;
  await page2.screenshot({ path: '.playwright-mcp/T-160-tram-da-cuu.png' });
  expect(after.diep).toBe(before.diep); // Diệp luôn có ô đất
  expect(after.nhan).not.toBe(before.nhan);
  await ctx2.close();
});
