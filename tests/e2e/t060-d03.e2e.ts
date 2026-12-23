import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAVE_KEY, TRAM, hud, probe, waitNearest, walkTo } from './helpers';

// T-060: menu Đội (P), bàn chăm pet, theo D03. Bản lưu cấy ngay sau thuần hóa Nấm Ô, đang ở Trạm.

interface SavedPet { uid: string; speciesId: string; level: number; hp: number; bond: number; isLoan: boolean }
interface Saved {
  pets: SavedPet[]; party: (string | null)[]; flags: string[]; inventory: Record<string, number>;
  followerUid: string | null; followerVisible: boolean;
}
const NAM = 'pet:gap-nam-o';
const BO = 'loan:bo-den-1';
const BENCH = { x: 8, z: 22 };

const pet = (uid: string, speciesId: string, hp: number, isLoan: boolean, level = 1): SavedPet => ({ uid, speciesId, level, hp, bond: 0, isLoan });

function saveJson(pets: SavedPet[], party: (string | null)[], inv: Record<string, number>): string {
  return JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId: 'tram-giao-gioi', checkpointId: 'tram-giao-gioi',
    inventory: inv, pets, party, followerUid: null, followerVisible: false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: [], traces: [], pendingTaming: null,
    flags: ['nhan-bo-den', ...pets.filter((p) => !p.isLoan).map((p) => `tamed:${p.uid.slice(4)}`)],
  });
}

async function seed(page: Page, json: string): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, json]);
  await page.goto('/?e2e=1&tran=cu');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
}

const readSave = async (page: Page): Promise<Saved> =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string) as Saved;
const screenOf = async (page: Page): Promise<string> => ((await probe(page)) as unknown as { screen: string }).screen;
const expectScreen = (page: Page, s: string) => expect.poll(() => screenOf(page), { timeout: 5000 }).toBe(s);
const btn = (page: Page, name: string) => page.locator('.dc-party button', { hasText: name }).first();

async function talkDiep(page: Page): Promise<void> {
  await walkTo(page, TRAM.diep, { stopWhenNearest: 'diep' });
  await waitNearest(page, 'diep');
  const n = await page.locator('.dc-toast').count();
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast')).toHaveCount(n + 1);
}

test('D03: trả Bọ Đèn, cho ăn, nâng cấp, đi theo, P và R, mượn đội; tải lại giữ đúng', async ({ page }) => {
  await seed(page, saveJson([pet(BO, 'bo-den', 20, true), pet(NAM, 'nam-o', 30, false)], [BO, NAM, null], { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 }));

  // Menu Đội (P): sổ tách nhóm, nhãn Mượn, chặn khám phá, Esc đóng.
  await page.keyboard.press('KeyP');
  await expectScreen(page, 'doi');
  expect((await probe(page)).uiBlocking).toBe(true);
  await expect(page.locator('.dcp-list h2')).toHaveText(['Pet của bạn', 'Pet mượn']);
  await expect(page.locator('.dcp-row', { hasText: 'Bọ Đèn' }).locator('.dcp-tag')).toHaveText('Mượn');
  await expect(page.locator('.dcp-slot')).toHaveCount(3);
  await expect(btn(page, 'Cho ăn')).toHaveCount(0); // menu P không có chăm sóc
  await page.locator('.dcp-row', { hasText: 'Nấm Ô' }).click();
  await expect(page.locator('.dcp-facts')).toContainText('Tán Che');
  await page.screenshot({ path: '.playwright-mcp/t060-menu-doi.png' });
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');

  // Gặp Diệp: trả Bọ Đèn mượn, +1 Khẩu phần.
  await talkDiep(page);
  let s = await readSave(page);
  expect(s.pets.map((p) => p.uid)).toEqual([NAM]);
  expect(s.inventory['khau-phan']).toBe(1);
  expect(s.party).toEqual([null, NAM, null]);

  // Bàn chăm pet: Cho ăn, rồi xem trước và nâng cấp.
  await walkTo(page, BENCH, { stopWhenNearest: 'ban-cham-pet' });
  await waitNearest(page, 'ban-cham-pet');
  await expect(hud(page).hint).toHaveText('E · Bàn chăm pet');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'doi');
  await expect(page.locator('.dcp-head h1')).toHaveText('Bàn chăm pet');
  await expect(btn(page, 'Nâng cấp')).toBeDisabled();
  await expect(page.locator('.dcp-why')).toContainText('Thân thiết 1');
  await btn(page, 'Cho ăn').click();
  await expect(page.locator('.dcp-msg')).toContainText('Đã cho ăn');
  s = await readSave(page);
  expect(s.pets[0]!.bond).toBe(1);
  expect(s.inventory['khau-phan']).toBe(0);
  await expect(btn(page, 'Cho ăn')).toBeDisabled();
  await expect(page.locator('.dcp-preview').first()).toHaveText('HP 30 → 36 (tối đa 30 → 36)');
  await expect(page.locator('.dcp-preview').nth(1)).toHaveText('Tán Che: Giảm sát thương 50% → 75%');
  await expect(btn(page, 'Nâng cấp')).toBeEnabled();
  await page.screenshot({ path: '.playwright-mcp/t060-ban-cham.png' });
  await btn(page, 'Nâng cấp').click();
  await expect(page.locator('.dc-toast').last()).toContainText('Giờ nó giữ tán vững hơn rồi');
  s = await readSave(page);
  expect(s.pets[0]).toMatchObject({ level: 2, hp: 36 });
  expect(s.inventory['hat-mua']).toBe(0);

  // Ra sân đầu tiên, Cho đi theo.
  await btn(page, 'Ra sân đầu tiên').click();
  await expect.poll(async () => (await readSave(page)).party).toEqual([NAM, null, null]);
  await btn(page, 'Cho đi theo').click();
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(true);
  expect((await readSave(page)).followerUid).toBe(NAM);
  await expect(btn(page, 'Thu về')).toBeVisible();
  // T-077: Thu về chỉ ẩn, vẫn giữ lựa chọn pet đi theo; Gọi ra hiện lại.
  await btn(page, 'Thu về').click();
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(false);
  expect((await readSave(page)).followerUid).toBe(NAM);
  await btn(page, 'Gọi ra').click();
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(true);
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');

  // P thấy đội; R thu/gọi pet; tải lại giữ đúng.
  await page.keyboard.press('KeyP');
  await expectScreen(page, 'doi');
  await expect(page.locator('.dcp-slot').first()).toContainText('Nấm Ô Lv. 2');
  await expect(page.locator('.dcp-facts')).toContainText('Đang đi theo');
  await page.keyboard.press('KeyP');
  await expectScreen(page, 'kham-pha');
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(false);
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(true);
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(false);
  await page.reload();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  s = await readSave(page);
  expect(s.followerVisible).toBe(false);
  expect(s.followerUid).toBe(NAM);
  expect(s.pets[0]).toMatchObject({ level: 2, hp: 36, bond: 1 });
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await readSave(page)).followerVisible).toBe(true);

  // Gặp Diệp lần nữa: mượn đội, hai Bọ Đèn.
  await talkDiep(page);
  s = await readSave(page);
  expect(s.pets.filter((p) => p.isLoan && p.speciesId === 'bo-den')).toHaveLength(2);
  expect(s.party[0]).toBe(NAM);
  expect(s.party.filter((u) => u !== null)).toHaveLength(3);
  await page.keyboard.press('KeyP');
  await expectScreen(page, 'doi');
  await expect(page.locator('.dcp-row .dcp-tag')).toHaveCount(2);
});

test('R khi chưa có pet đi theo: toast lý do', async ({ page }) => {
  await seed(page, saveJson([pet(NAM, 'nam-o', 30, false)], [NAM, null, null], { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 }));
  await page.keyboard.press('KeyR');
  await expect(page.locator('.dc-toast').last()).toHaveText('Chưa có pet đi theo.');
});

test('P không mở khi đang thuần hóa', async ({ page }) => {
  const json = JSON.parse(saveJson([pet(BO, 'bo-den', 32, true)], [BO, null, null], { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 }));
  json.regionId = 'loi-re';
  json.pendingTaming = { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 };
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, JSON.stringify(json)]);
  await page.goto('/?e2e=1&tran=cu');
  await expectScreen(page, 'thuan-hoa');
  await page.keyboard.press('KeyP');
  // Chờ hai khung hình để phím P được xử lý, rồi kiểm màn hình không đổi.
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  expect(await screenOf(page)).toBe('thuan-hoa');
  expect((await probe(page)).uiBlocking).toBe(true);
});

// Không tràn chữ: mọi phần tử trong menu vừa khung, chữ ≥ 14 px, khung nằm trong cửa sổ.
for (const vp of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`menu không tràn ở ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    const pets = [
      pet('pet:gap-nam-o', 'nam-o', 30, false), pet('pet:gap-cu-la-ban', 'cu-la-ban', 36, false), pet('pet:gap-oc', 'oc-bac-thang', 38, false),
      pet(BO, 'bo-den', 32, true), pet('loan:bo-den-2', 'bo-den', 32, true),
    ];
    await seed(page, saveJson(pets, ['pet:gap-nam-o', BO, 'loan:bo-den-2'], { 'hat-mua': 1, 'khau-phan': 0, 've-do-vet': 0 }));
    for (const open of ['KeyP', 'bench']) {
      if (open === 'KeyP') await page.keyboard.press('KeyP');
      else {
        await page.keyboard.press('Escape');
        await walkTo(page, BENCH, { stopWhenNearest: 'ban-cham-pet' });
        await waitNearest(page, 'ban-cham-pet');
        await page.keyboard.press('KeyE');
      }
      await expectScreen(page, 'doi');
      for (const name of ['Nấm Ô', 'Bọ Đèn', 'Cú La Bàn']) {
        await page.locator('.dcp-row', { hasText: name }).first().click();
        const bad = await page.evaluate(() => {
          const out: string[] = [];
          const root = document.querySelector('.dc-party') as HTMLElement;
          const panel = root.querySelector('.dcp-panel') as HTMLElement;
          const pr = panel.getBoundingClientRect();
          if (pr.bottom > innerHeight + 1 || pr.right > innerWidth + 1 || pr.top < -1) out.push(`khung ngoài cửa sổ ${JSON.stringify(pr)}`);
          for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
            const cs = getComputedStyle(el);
            const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');
            if (own && parseFloat(cs.fontSize) < 14) out.push(`chữ nhỏ ${cs.fontSize}: ${el.textContent}`);
            if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto') out.push(`tràn ngang <${el.className}>: ${el.textContent}`);
            const r = el.getBoundingClientRect();
            if (r.width > 0 && (r.right > pr.right + 1 || r.left < pr.left - 1) && !el.closest('.dcp-list, .dcp-detail')) out.push(`ngoài khung <${el.className}>`);
          }
          // Vùng cuộn chỉ cuộn dọc; không có phần nào bị cắt ngang.
          for (const el of Array.from(root.querySelectorAll<HTMLElement>('.dcp-list, .dcp-detail'))) {
            if (el.scrollWidth > el.clientWidth + 1) out.push(`vùng cuộn tràn ngang <${el.className}>`);
          }
          return out;
        });
        expect(bad, `${open} · ${name}`).toEqual([]);
      }
    }
  });
}
