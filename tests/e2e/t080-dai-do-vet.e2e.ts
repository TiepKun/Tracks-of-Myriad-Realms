import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, hud, petSave, probe, readSave, seedSave, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-080: Đài Dò Vết và bản đồ M (bản production). Dò vết dùng rng thật nên mỗi ca chấp nhận cả hai nhánh.

const NAM: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram'];
const save = (tickets: number): string =>
  petSave([NAM], [NAM.uid, null, null], { regionId: 'tram-giao-gioi', flags: FLAGS, inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': tickets } });
type Tr = Array<{ quality: string; status: string; inspectedIds: string[] }>;
const tracesOf = async (page: Page): Promise<Tr> => ((await readSave(page)) as unknown as { traces: Tr }).traces;
const ticketsOf = async (page: Page): Promise<number> => (await readSave(page)).inventory['ve-do-vet'] ?? 0;

async function openDai(page: Page): Promise<void> {
  await walkTo(page, { x: 23, z: 24 }, { stopWhenNearest: 'dai-do-vet' });
  await waitNearest(page, 'dai-do-vet');
  await expect(hud(page).hint).toHaveText('E · Dò vết');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'dai-do-vet');
}

/** Mọi phần tử trong `root` nằm trong khung nhìn; chữ HTML >= 14 px; không có cuộn dư. */
async function expectFits(page: Page, root: string): Promise<void> {
  const bad = await page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement;
    const out: string[] = [];
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) out.push(`cuộn dư ${el.scrollWidth}x${el.scrollHeight} > ${el.clientWidth}x${el.clientHeight}`);
    for (const n of Array.from(el.querySelectorAll<HTMLElement>('*'))) {
      if (n.closest('svg') && n.tagName !== 'svg') continue;
      const r = n.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1) out.push(`${n.className || n.tagName} ngoài khung (${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)})`);
      const own = Array.from(n.childNodes).some((c) => c.nodeType === 3 && (c.textContent ?? '').trim() !== '');
      if (own && parseFloat(getComputedStyle(n).fontSize) < 14) out.push(`${n.className} chữ < 14 px`);
      if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible') out.push(`${n.className} tràn ngang`);
    }
    return out;
  }, root);
  expect(bad).toEqual([]);
}

test('E ở Đài: thấy 70/30, Dò vết ×1 trừ vé và ghi dấu, Xem dấu vết mở bản đồ đúng nhánh, tải lại giữ dấu', async ({ page }) => {
  test.setTimeout(150_000);
  await seedSave(page, save(1), 'Trạm Giao Giới');
  await openDai(page);
  const dai = page.locator('.dct-dai');
  await expect(dai).toContainText('Dấu mờ · 70%');
  await expect(dai).toContainText('Dấu rõ · 30%');
  await expect(dai).toContainText('Khoanh vùng, xem hai manh mối');
  await expect(dai).toContainText('Ghim thẳng điểm gặp');
  await expect(dai).toContainText('Vé Dò Vết × 1');
  await expect(dai).toContainText('Vé chỉ sinh dấu vết. Bạn vẫn phải tự tìm, đánh thắng và thuần hóa.');
  await expect(dai.locator('.dct-act')).toHaveText('Dò vết ×1');
  await expectFits(page, '.dct-dai');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expectFits(page, '.dct-dai');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: '.playwright-mcp/t080-dai.png' });

  // Bấm liên tục: chỉ trừ một vé.
  await page.evaluate(() => {
    const b = document.querySelector('.dct-act') as HTMLButtonElement;
    for (let i = 0; i < 6; i++) b.click();
  });
  await expect.poll(async () => (await tracesOf(page)).length).toBe(1);
  expect(await ticketsOf(page)).toBe(0);
  await expect(dai.locator('.dct-act')).toHaveText('Xem dấu vết', { timeout: 6000 });
  await expect(dai).toContainText('Vé Dò Vết × 0');
  const quality = (await tracesOf(page))[0]!.quality;
  await expect(dai.locator(quality === 'mo' ? '.dct-card-mo' : '.dct-card-ro')).toHaveClass(/is-active/);
  await page.screenshot({ path: '.playwright-mcp/t080-dai-ket-qua.png' });

  // Tải lại giữa chừng: dấu vết còn, vé không bị trừ thêm.
  const before = await tracesOf(page);
  await page.reload();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect(await tracesOf(page)).toEqual(before);
  expect(await ticketsOf(page)).toBe(0);
  await openDai(page);
  await expect(page.locator('.dct-dai .dct-act')).toHaveText('Xem dấu vết');
  await expect(page.locator('.dct-dai .dct-history')).toContainText('Cú La Bàn');
  await page.locator('.dct-dai .dct-act').click();
  await expectScreen(page, 'ban-do');
  const map = page.locator('.dct-map');
  await expect(map).toContainText('Trạm Giao Giới');
  await expect(map).toContainText('Bãi Đá Chỉ Phương');
  await expect(map).toContainText('Đường Mưa Ngược');
  await expect(map).toContainText('Chưa mở lối');
  await expect(map.locator('[data-node="tram"].is-here')).toHaveCount(1);
  if (quality === 'mo') {
    await expect(map.locator('.dct-map-zone')).toHaveCount(1);
    await expect(map).toContainText('Manh mối 0/2');
    await expect(map.locator('.dct-map-pin')).toHaveCount(0);
  } else {
    await expect(map.locator('.dct-map-pin')).toHaveCount(1);
    await expect(map.locator('.dct-map-zone')).toHaveCount(0);
  }
  await expectFits(page, '.dct-map');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expectFits(page, '.dct-map');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: '.playwright-mcp/t080-ban-do.png' });
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');
  expect((await probe(page)).uiBlocking).toBe(false);
});

test('Esc đóng Đài; phím M mở và đóng bản đồ; không còn listener sau khi đóng', async ({ page }) => {
  await seedSave(page, save(1), 'Trạm Giao Giới');
  await openDai(page);
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');
  await expect(page.locator('.dct-dai')).toHaveCount(0);
  await page.keyboard.press('KeyM');
  await expectScreen(page, 'ban-do');
  await page.keyboard.press('KeyM');
  await expectScreen(page, 'kham-pha');
  await page.keyboard.press('KeyM');
  await expectScreen(page, 'ban-do');
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');
  // Mở Đài rồi M: đổi sang bản đồ.
  await openDai(page);
  await page.keyboard.press('KeyM');
  await expectScreen(page, 'ban-do');
  await expect(page.locator('.dct-dai')).toHaveCount(0);
  // Màn mở thì khám phá bị chặn: WASD không đổi vị trí.
  const p0 = (await probe(page)).hero;
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyW');
  const p1 = (await probe(page)).hero;
  expect(Math.hypot(p1.x - p0.x, p1.z - p0.z)).toBeLessThan(0.01);
});

test('hết vé: nút tắt kèm lý do; không dò được', async ({ page }) => {
  await seedSave(page, save(0), 'Trạm Giao Giới');
  await openDai(page);
  await expect(page.locator('.dct-act')).toBeDisabled();
  await expect(page.locator('.dct-why')).toContainText('Hết Vé Dò Vết');
  expect(await tracesOf(page)).toEqual([]);
});
