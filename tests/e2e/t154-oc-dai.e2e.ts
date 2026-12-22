import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, hud, petSave, probe, readSave, seedSave, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-154 (duyệt T-137): (1) Ốc Bậc Thang có đường chơi thật: hốc rễ phía đông Lối Rễ, sau luồng mưa, trước Khe Gai;
// gặp, thắng, thuần hóa, đánh lại bị từ chối. (2) Đài Lửa Tinh "Về cửa hang": menu đóng ngay, không dựng lại menu rỗng.
// Tọa độ lấy từ src/core/data/regions/loi-re.ts, bai-da-chi-phuong.ts và hang-re-gai.ts.

const NAM: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const BO1: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const BO2: SavedPet = { uid: 'loan:bo-den-2', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
/** Trước kết demo: đã qua luồng mưa, đang mượn hai Bọ Đèn, chưa có Ốc, chưa Chỉ Cổng. */
const PRE_DEMO_FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram', 'mo-luong-mua', 'muon-doi-san'];
const OC_ANCHOR = { x: 46, z: 10 };

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

test('Ốc ở hốc rễ Lối Rễ (trước kết demo): gặp, thắng, thuần hóa bằng "Kê thanh gỗ dưới rễ", đánh lại bị từ chối', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await seedSave(page, petSave([NAM, BO1, BO2], [NAM.uid, BO1.uid, BO2.uid], { regionId: 'bai-da-chi-phuong', flags: PRE_DEMO_FLAGS }), 'Bãi Đá Chỉ Phương');
  // Bãi Đá → cổng tây → Lối Rễ (tu-bai-da 48; 2,5), đi xuống hốc rễ phía đông.
  await walkTo(page, { x: 3.5, z: 20 }, { stopWhenNearest: 'cong-loi-re-bac' });
  await waitNearest(page, 'cong-loi-re-bac');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await walkTo(page, OC_ANCHOR, { stopWhenNearest: 'gap-oc' });
  await waitNearest(page, 'gap-oc');
  await expect(hud(page).hint).toHaveText('E · Tiếp cận');
  await page.screenshot({ path: '.playwright-mcp/T-154-oc-hoc-re.png' });
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
  await expect(page.locator('.dcb-card-name')).toHaveText(['Nấm Ô', 'Bọ Đèn', 'Bọ Đèn']);
  const rounds = await fightAll(page, 20);
  console.log(`[T-154] trận Ốc 38 HP: kết quả sau ${rounds} vòng chốt: "${await page.locator('.dcb-result-text').textContent()}"`);
  await expect(page.locator('.dcb-result-text')).not.toContainText('Cả đội đã gục');
  expect((await readSave(page)).pendingTaming).toMatchObject({ encounterId: 'gap-oc', speciesId: 'oc-bac-thang' });
  expect((await readSave(page)).pets.some((p) => p.speciesId === 'oc-bac-thang')).toBe(false); // thắng chưa phải thuần hóa
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.getByText('Kê thanh gỗ dưới rễ').first().click();
  await expect(page.locator('.dct-feedback.is-good')).toBeVisible();
  await expect(page.locator('.dct-success')).toContainText('Ốc Bậc Thang');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  const s = await readSave(page);
  expect(s.pets.filter((p) => p.uid === 'pet:gap-oc')).toEqual([
    { uid: 'pet:gap-oc', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false },
  ]);
  expect(s.flags).toContain('tamed:gap-oc');
  expect(s.pendingTaming).toBeNull();

  // Đánh lại ở cùng vật neo bị từ chối, không thêm cá thể.
  await waitNearest(page, 'gap-oc');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toContainText('đã thuần hóa');
  await expectScreen(page, 'kham-pha');
  expect((await readSave(page)).pets.filter((p) => p.uid === 'pet:gap-oc')).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('Đài Lửa Tinh "Về cửa hang": menu đóng ngay (không dựng lại menu rỗng), về Lối Rễ cạnh Khe Gai, không khóa input', async ({ page }) => {
  const errors = trackErrors(page);
  const pets: SavedPet[] = [{ ...NAM, hp: 20 }, { uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false }];
  const v1 = JSON.parse(petSave(pets, [pets[1]!.uid, pets[0]!.uid, null], {
    regionId: 'hrg-2-loi-gai', flags: ['nhan-bo-den', 'tamed:gap-nam-o', 'tamed:gap-cu-la-ban', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai'],
  })) as Record<string, unknown>;
  const v2 = {
    ...v1, version: 2, checkpointId: 'hrg-2-loi-gai',
    dungeons: { 'hang-re-gai': { clearedRooms: ['hrg-1-cua-re'], activeBrazier: 'hrg-2-loi-gai', litBraziers: ['hrg-2-loi-gai'], bossDefeated: false } },
  };
  await seedSave(page, JSON.stringify(v2), 'Lõi Gai');
  await walkTo(page, { x: 6.5, z: 19 }, { stopWhenNearest: 'dai-lua-tinh-1' });
  await waitNearest(page, 'dai-lua-tinh-1');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'dai-lua');
  await expect(page.locator('.dct-lua .dct-title')).toHaveText('Lõi Gai');
  // Ghi mọi chữ được dựng vào trang từ lúc bấm tới lúc menu đóng.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __t154Seen: string[] }).__t154Seen = seen;
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of Array.from(m.addedNodes)) if (n.textContent) seen.push(n.textContent);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await page.getByRole('button', { name: 'Về cửa hang' }).click();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await expectScreen(page, 'kham-pha');
  await expect(page.locator('.dct-lua')).toHaveCount(0);
  const seen = await page.evaluate(() => (window as unknown as { __t154Seen: string[] }).__t154Seen);
  expect(seen.filter((t) => t.includes('Đài còn nguội') || t.includes('Thắp Đài'))).toEqual([]);
  const p = await probe(page);
  expect(p.regionId).toBe('loi-re');
  expect(Math.hypot(p.hero.x - 52, p.hero.z - 14)).toBeLessThan(0.5); // tu-khe-gai
  expect(p.uiBlocking).toBe(false);
  const s = await readSave(page);
  expect(s.regionId).toBe('loi-re');
  // Đi được ngay (input không bị khóa): bước vài mét về phía tây.
  const moved = await walkTo(page, { x: 49, z: 14 }, { tolerance: 0.6, timeoutMs: 8000 });
  expect(moved.hero.x).toBeLessThan(50);
  expect(errors).toEqual([]);
});
