import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAVE_KEY, expectScreen, fightAll, hud, petSave, probe, readSave, seedSave, startNamOBattle } from './helpers';
import type { SavedPet } from './helpers';

// T-118: Nhà Chinh Phục T-075 C (nam, nữ là hai mô hình riêng) và Ốc Bậc Thang T-076 C trong game, trên bản production.
// Ảnh chụp để PM xem nằm ở .playwright-mcp/T-118-*.png (không commit).

const OC: SavedPet = { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 30, bond: 0, isLoan: false };
const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const BO: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };

const body = async (page: Page): Promise<{ state: string | null | undefined; model: string | undefined }> => {
  const p = await probe(page);
  return { state: p.heroBody, model: p.heroModel };
};

test('chọn bằng phím: ←/→ đổi nam/nữ, Enter bắt đầu; giới tính nằm trong bản lưu và còn sau khi tải lại', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?e2e=1&tran=cu');
  await expect(page.getByRole('heading', { name: 'Chọn Nhà Chinh Phục' })).toBeVisible();
  const nam = page.locator('.dc-hero-card', { hasText: 'Nam' });
  const nu = page.locator('.dc-hero-card', { hasText: 'Nữ' });
  await expect(nam).toHaveAttribute('aria-pressed', 'true'); // mặc định nam
  await expect(page.locator('.dc-hero-card img')).toHaveCount(2); // hai chân dung pixel
  await page.keyboard.press('ArrowRight');
  await expect(nu).toHaveAttribute('aria-pressed', 'true');
  await expect(nam).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight'); // vòng về
  await expect(nam).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(nu).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: '.playwright-mcp/T-118-chon-nhan-vat.png' });
  await page.keyboard.press('Enter');
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect(await body(page)).toEqual({ state: 'nu', model: 'nu' });
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string).hero.body).toBe('nu');
  await page.waitForTimeout(600);
  await page.screenshot({ path: '.playwright-mcp/T-118-nu-trong-canh.png' });

  await page.reload(); // không còn màn chọn; mô hình nữ theo bản lưu
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect(await body(page)).toEqual({ state: 'nu', model: 'nu' });
  expect(errors).toEqual([]);
});

test('chuột bấm chọn nữ rồi Bắt đầu; nam là mặc định; ?hero=nu chọn sẵn (chỉ e2e)', async ({ page }) => {
  await page.goto('/?e2e=1&tran=cu&hero=nu');
  await expect(page.locator('.dc-hero-card', { hasText: 'Nữ' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.dc-hero-card', { hasText: 'Nam' }).click();
  await expect(page.locator('.dc-hero-card', { hasText: 'Nam' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
  expect(await body(page)).toEqual({ state: 'nam', model: 'nam' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: '.playwright-mcp/T-118-nam-trong-canh.png' });
  // Không có ?e2e=1 thì tham số hero bị bỏ qua (bản thường luôn mặc định nam).
  const other = await page.context().newPage();
  await other.addInitScript(() => localStorage.clear());
  await other.goto('/?hero=nu');
  await expect(other.locator('.dc-hero-card', { hasText: 'Nam' })).toHaveAttribute('aria-pressed', 'true');
});

test('Ốc Bậc Thang đi theo và vào sân trận cùng nhân vật nữ mới; gỡ sạch khi rời trận', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await seedSave(page, petSave([BO, NAM, OC], [BO.uid, NAM.uid, OC.uid], { followerUid: OC.uid, followerVisible: true, body: 'nu' }), 'Lối Rễ');
  expect(await body(page)).toEqual({ state: 'nu', model: 'nu' });
  await expect.poll(async () => (await probe(page) as unknown as { follower: unknown }).follower).not.toBeNull();
  await page.waitForTimeout(800);
  await page.screenshot({ path: '.playwright-mcp/T-118-oc-di-theo.png' });
  const idle = (await probe(page)).rendererInfo;
  await startNamOBattle(page);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '.playwright-mcp/T-118-san-tran-nhan-vat-oc.png' });
  // Thẻ trận hiện ảnh pixel của Ốc (14x12 texel, phóng 4x) cạnh các pet khác.
  const imgs = await page.locator('.dcb-card img.dc-pet-sprite').evaluateAll((els) => els.map((e) => [(e as HTMLImageElement).width, (e as HTMLImageElement).height]));
  expect(imgs).toContainEqual([56, 48]);
  await fightAll(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  const after = (await probe(page)).rendererInfo;
  expect(after.geometries).toBeLessThanOrEqual(idle.geometries + 12);
  expect((await readSave(page)).pets.length).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('bản lưu nữ trong trận: sân trận dùng mô hình nữ (không còn viên nang tạm)', async ({ page }) => {
  await seedSave(page, petSave([BO, NAM], [BO.uid, NAM.uid, null], { body: 'nu' }), 'Lối Rễ');
  await startNamOBattle(page);
  expect(await body(page)).toEqual({ state: 'nu', model: 'nu' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '.playwright-mcp/T-118-san-tran-nu.png' });
});
