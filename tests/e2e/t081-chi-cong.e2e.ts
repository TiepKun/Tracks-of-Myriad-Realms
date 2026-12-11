import { expect, test } from '@playwright/test';
import { expectScreen, hud, petSave, probe, readSave, seedSave, waitNearest, walkPath } from './helpers';
import type { SavedPet } from './helpers';

// T-081: Chỉ Cổng ở Đài Quan Sát (bản production). Bản lưu có Nấm Ô và Cú La Bàn đã thuần hóa, dấu vết đã xong.

const NAM: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const CU: SavedPet = { uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false };
const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'tamed:gap-cu-la-ban', 'd03-ve-tram', 'mo-luong-mua'];
const NHAN = 'Nếu ai tìm được đường này, hãy qua Biển Treo. Đoàn sơ tán vẫn còn ở đây.';

function save(): string {
  const o = JSON.parse(petSave([NAM, CU], [NAM.uid, CU.uid, null], { regionId: 'bai-da-chi-phuong', flags: FLAGS, inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 } })) as Record<string, unknown>;
  o.traces = [{ id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'ro', clueIds: [], inspectedIds: [], encounterId: 'gap-cu-la-ban', status: 'xong' }];
  o.claimedRewardIds = ['d03-khau-phan'];
  return JSON.stringify(o);
}

const TO_DAI = [{ x: 10, z: 18 }, { x: 28, z: 17 }, { x: 28, z: 10 }, { x: 31, z: 10 }];

test('gọi Cú, Chỉ Cổng, cảnh bản đồ có lời Nhạn, kết demo, tải lại giữ cờ và không phát lại', async ({ page }) => {
  test.setTimeout(150_000);
  await seedSave(page, save(), 'Bãi Đá Chỉ Phương');
  await walkPath(page, TO_DAI);
  await waitNearest(page, 'dai-quan-sat');
  await expect(hud(page).hint).toHaveText('E · Gọi Cú La Bàn');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('E · Chỉ Cổng');
  expect((await readSave(page)).flags).not.toContain('chi-cong-xong');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'ban-do');
  expect((await readSave(page)).flags).toContain('chi-cong-xong');
  const scene = page.locator('.dct-map.is-reveal');
  await expect(scene).toHaveCount(1);
  await expect(scene.locator('.dct-record-line')).toHaveText(`“${NHAN}”`, { timeout: 6000 });
  await expect(scene.locator('[data-node="bien-treo"]')).toHaveCount(1);
  await expect(scene).toContainText('Biển Treo');
  await page.waitForTimeout(4500); // chờ hoạt cảnh vẽ đường xong
  await page.screenshot({ path: '.playwright-mcp/t081-ban-do-mo.png' });
  // Esc không bỏ qua cảnh.
  await page.keyboard.press('Escape');
  await expectScreen(page, 'ban-do');
  await scene.getByRole('button', { name: 'Tiếp tục' }).click();
  await expectScreen(page, 'ket-demo');
  const ket = page.locator('.dct-ket');
  await expect(ket).toContainText('Cổng Biển Treo vừa được phát hiện');
  await expect(ket).toContainText('Cú La Bàn');
  await expect(ket).toContainText('Nấm Ô');
  await page.screenshot({ path: '.playwright-mcp/t081-ket-demo.png' });
  await ket.getByRole('button', { name: 'Tiếp tục khám phá' }).click();
  await expectScreen(page, 'kham-pha');
  expect((await probe(page)).uiBlocking).toBe(false);
  await expect(page.locator('.dct-ket, .dct-map')).toHaveCount(0);

  // Dùng lại: không phát lại cảnh.
  await expect(hud(page).hint).toHaveText('Đài Quan Sát');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await expectScreen(page, 'kham-pha');

  // Tải lại: cờ còn, không có cảnh, bản đồ M có đường Biển Treo.
  await page.reload();
  await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
  expect((await readSave(page)).flags).toContain('chi-cong-xong');
  await expectScreen(page, 'kham-pha');
  await expect(page.locator('.dct-map, .dct-ket')).toHaveCount(0);
  await page.keyboard.press('KeyM');
  await expectScreen(page, 'ban-do');
  await expect(page.locator('.dct-map.is-reveal')).toHaveCount(0);
  await expect(page.locator('.dct-map [data-node="bien-treo"]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');
});

test('chưa có Cú trong sổ: Đài Quan Sát chỉ hiện tên, E từ chối bằng không làm gì', async ({ page }) => {
  const o = JSON.parse(save()) as Record<string, unknown>;
  o.pets = (o.pets as SavedPet[]).filter((p) => p.speciesId !== 'cu-la-ban');
  o.party = [NAM.uid, null, null];
  await seedSave(page, JSON.stringify(o), 'Bãi Đá Chỉ Phương');
  await walkPath(page, TO_DAI);
  await waitNearest(page, 'dai-quan-sat');
  await expect(hud(page).hint).toHaveText('Đài Quan Sát');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await expectScreen(page, 'kham-pha');
  expect((await readSave(page)).flags).not.toContain('chi-cong-xong');
});
