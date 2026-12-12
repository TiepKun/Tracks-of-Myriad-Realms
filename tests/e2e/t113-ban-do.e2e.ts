import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, hud, petSave, seedSave } from './helpers';
import type { SavedPet } from './helpers';

// T-113: bản đồ M theo T-108 B trên bản production. Cờ Dấu Chân ở vùng đã tới (suy từ bản lưu), nút bấm được theo hit-*,
// các lớp theo trạng thái. Ảnh chụp để PM xem nằm ở .playwright-mcp/T-113-*.png (không commit).

const NAM: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const BO: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };

const openMap = async (page: Page): Promise<void> => {
  await page.keyboard.press('KeyM');
  await expectScreen(page, 'ban-do');
  await expect(page.locator('.dct-map svg [data-node="tram"]')).toHaveCount(1);
};
const flagIds = (page: Page): Promise<string[]> =>
  page.locator('.dct-map svg [id^="flag-"]').evaluateAll((els) => els.map((e) => e.id));
const info = (page: Page) => page.locator('.dct-map-info');

test('cờ Dấu Chân chỉ ở vùng đã tới; bấm nút hiện giới thiệu; Đài và Biển Treo chưa có cờ', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Đang ở Lối Rễ, đã thuần hóa Nấm Ô và mở luồng mưa: Trạm, Lối Rễ đã tới; Bãi Đá, Đài chưa.
  await seedSave(page, petSave([BO, NAM], [BO.uid, NAM.uid, null], { flags: ['nhan-bo-den', 'tamed:gap-nam-o', 'mo-luong-mua'] }), 'Lối Rễ');
  await openMap(page);
  expect(await flagIds(page)).toEqual(['flag-tram', 'flag-loi-re']);
  await expect(page.locator('.dct-map svg [data-node]')).toHaveCount(5); // Biển Treo chưa lộ
  await expect(page.locator('.dct-map svg [data-node="bien-treo"]')).toHaveCount(0);
  await expect(page.locator('.dct-map svg [data-node="loi-re"].is-here')).toHaveCount(1);
  await expect(page.locator('.dct-map svg #layer-here')).toHaveCount(1);
  await expect(page.locator('.dct-map-zone, .dct-map-pin')).toHaveCount(0);
  // Không còn nhãn "Bản Giới" lẻ và chữ "B" thừa ở la bàn.
  await expect(page.locator('.dct-map svg text', { hasText: /^Bản Giới$/ })).toHaveCount(0);
  await expect(page.locator('.dct-map svg text', { hasText: /^B$/ })).toHaveCount(0);
  // Mặc định chọn nút "bạn ở đây".
  await expect(info(page)).toContainText('Lối Rễ · Bạn ở đây.');
  await expect(page.locator('#hit-loi-re')).toHaveClass(/is-selected/);
  // Bấm vùng bấm hit-* của nút khác.
  await page.locator('#hit-bai-da').click();
  await expect(info(page)).toContainText('Bãi Đá Chỉ Phương · Chưa tới.');
  await expect(page.locator('#hit-bai-da')).toHaveClass(/is-selected/);
  await expect(page.locator('#hit-loi-re')).not.toHaveClass(/is-selected/);
  await page.locator('#hit-tram').click();
  await expect(info(page)).toContainText('Trạm Giao Giới · Đã tới.');
  // Bàn phím: focus nút, Enter chọn; Esc đóng.
  await page.locator('[data-node="dai"]').focus();
  await page.keyboard.press('Enter');
  await expect(info(page)).toContainText('Đài Quan Sát · Chưa tới.');
  await page.screenshot({ path: '.playwright-mcp/T-113-ban-do-loi-re.png' });
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');
  expect(errors).toEqual([]);

  // Tải lại: bản lưu giữ tiến độ nên cờ như cũ (không có trường mới nào trong bản lưu).
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await openMap(page);
  expect(await flagIds(page)).toEqual(['flag-tram', 'flag-loi-re']);
  const saved = JSON.parse((await page.evaluate(() => localStorage.getItem('dcvg.save'))) as string) as Record<string, unknown>;
  expect(Object.keys(saved).sort()).toEqual(
    ['checkpointId', 'claimedRewardIds', 'flags', 'followerUid', 'followerVisible', 'hero', 'inventory', 'party', 'pendingTaming', 'pets', 'quest', 'regionId', 'savedAt', 'traces', 'version'],
  );
});

test('mới ở Trạm: chỉ cờ Trạm, Lối Rễ chưa tới, Đường Mưa Ngược mờ', async ({ page }) => {
  await seedSave(page, petSave([BO], [BO.uid, null, null], { regionId: 'tram-giao-gioi', flags: ['nhan-bo-den'] }), 'Trạm Giao Giới');
  await openMap(page);
  expect(await flagIds(page)).toEqual(['flag-tram']);
  await page.locator('#hit-mua-nguoc').click();
  await expect(info(page)).toContainText('Đường Mưa Ngược · Chưa mở lối.');
  await page.locator('#hit-loi-re').click();
  await expect(info(page)).toContainText('Lối Rễ · Chưa tới.');
  await page.screenshot({ path: '.playwright-mcp/T-113-ban-do-tram.png' });
});

test('sau Chỉ Cổng: Biển Treo hiện, cờ ở Bãi Đá, Đài và đường mưa; ngoài ra không có cờ', async ({ page }) => {
  await seedSave(
    page,
    petSave([BO, NAM], [BO.uid, NAM.uid, null], { regionId: 'bai-da-chi-phuong', flags: ['nhan-bo-den', 'tamed:gap-nam-o', 'mo-luong-mua', 'chi-cong-xong'] }),
    'Bãi Đá Chỉ Phương',
  );
  await openMap(page);
  expect(await flagIds(page)).toEqual(['flag-tram', 'flag-loi-re', 'flag-mua-nguoc', 'flag-bai-da', 'flag-dai']);
  await expect(page.locator('.dct-map svg [data-node]')).toHaveCount(6);
  await expect(page.locator('.dct-map svg [data-node="bai-da"].is-here')).toHaveCount(1);
  await page.locator('#hit-bien-treo').click();
  await expect(info(page)).toContainText('Biển Treo · Chưa tới.');
  await page.screenshot({ path: '.playwright-mcp/T-113-ban-do-bien-treo.png' });
});
