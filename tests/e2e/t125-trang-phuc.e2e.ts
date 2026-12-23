import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, hud, petSave, probe, readSave, screenOf, seedSave, startNamOBattle, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-125: trang phục T-105 C (Người Lang Thang, Nón Tán Rừng, Trùm Rễ Đêm) cho nam và nữ, đổi ở Tủ đồ (phím T), mở khóa theo tiến trình.
// Ảnh chụp để PM xem nằm ở .playwright-mcp/T-125-*.png (không commit).

const BO1: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const BO2: SavedPet = { uid: 'loan:bo-den-2', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };

const card = (page: Page, id: string) => page.locator(`.dco-card[data-outfit="${id}"]`);
const outfitProbe = async (page: Page) => (await probe(page)).outfit;
const savedOutfit = async (page: Page): Promise<string | undefined> => (await readSave(page)).hero?.outfit;

test('Tủ đồ: bộ khóa không chọn được; thuần hóa pet đầu tiên mở Nón Tán Rừng, mặc xong tải lại vẫn giữ', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await seedSave(page, petSave([BO1, BO2], [BO1.uid, BO2.uid, null], { flags: ['nhan-bo-den'] }), 'Lối Rễ');
  expect(await outfitProbe(page)).toEqual({ worn: 'nguoi-lang-thang', model: 'nguoi-lang-thang', unlocked: ['nguoi-lang-thang'] });
  await expect(page.locator('.dc-hud-keys')).toContainText('T Tủ đồ'); // gợi ý phím trên HUD

  // Mở bằng phím T: ba thẻ, hai bộ khóa kèm lý do, đang mặc bộ khởi đầu.
  await page.keyboard.press('KeyT');
  await expectScreen(page, 'tu-do');
  await expect(page.locator('.dco-card')).toHaveCount(3);
  await expect(card(page, 'nguoi-lang-thang')).toHaveAttribute('aria-pressed', 'true');
  await expect(card(page, 'non-tan-rung')).toHaveClass(/is-locked/);
  await expect(card(page, 'non-tan-rung')).toContainText('Mở khi thuần hóa pet đầu tiên');
  await expect(card(page, 'trum-re-dem')).toHaveClass(/is-locked/);
  await expect(card(page, 'trum-re-dem')).toContainText('Mở ở Hang Rễ Gai');
  const imgs = await page.locator('.dco-card img').evaluateAll((els) => els.map((e) => [(e as HTMLImageElement).width, (e as HTMLImageElement).height]));
  expect(imgs).toEqual([[84, 132], [84, 132], [84, 132]]); // 14x22 texel phóng 6x, nearest
  await page.screenshot({ path: '.playwright-mcp/T-125-tu-do-khoa.png' });

  // Chuột bấm bộ khóa: báo lý do, không đổi bộ, không ghi.
  await card(page, 'non-tan-rung').click({ force: true }); // aria-disabled: Playwright coi là tắt, ép bấm như người dùng thật
  await expect(page.locator('.dco-msg')).toContainText('chưa mở');
  await card(page, 'trum-re-dem').click({ force: true });
  await expect(page.locator('.dco-msg')).toContainText('Mở ở Hang Rễ Gai');
  // Phím: → Enter trên bộ khóa cũng không mặc.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft'); // về ô Nón
  await page.keyboard.press('Enter');
  expect((await outfitProbe(page))?.worn).toBe('nguoi-lang-thang');
  expect(await savedOutfit(page)).toBeUndefined(); // bản cấy cũ chưa có trường: không bị ghi bởi thao tác bị từ chối
  await page.keyboard.press('Escape');
  await expectScreen(page, 'kham-pha');

  // Thuần hóa pet đầu tiên (Nấm Ô): T không mở được giữa trận và giữa thuần hóa.
  await startNamOBattle(page);
  await page.keyboard.press('KeyT');
  expect(await screenOf(page)).toBe('tran');
  await fightAll(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.keyboard.press('KeyT');
  expect(await screenOf(page)).toBe('thuan-hoa');
  await page.keyboard.press('Digit1'); // đúng
  await expect(page.locator('.dct-success')).toBeVisible();
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  expect((await outfitProbe(page))?.unlocked).toEqual(['nguoi-lang-thang', 'non-tan-rung']);

  // Mặc Nón Tán Rừng bằng phím: → rồi Enter. Mô hình trong cảnh đổi theo.
  await page.keyboard.press('KeyT');
  await expectScreen(page, 'tu-do');
  await expect(card(page, 'non-tan-rung')).not.toHaveClass(/is-locked/);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(card(page, 'non-tan-rung')).toHaveAttribute('aria-pressed', 'true');
  // Mô hình trong cảnh đổi ở khung vẽ kế tiếp sau lệnh (T-131: chờ thay vì đọc ngay).
  await expect.poll(() => outfitProbe(page)).toMatchObject({ worn: 'non-tan-rung', model: 'non-tan-rung' });
  expect(await savedOutfit(page)).toBe('non-tan-rung');
  await page.screenshot({ path: '.playwright-mcp/T-125-tu-do-mo.png' });
  await page.keyboard.press('KeyT'); // T cũng đóng
  await expectScreen(page, 'kham-pha');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '.playwright-mcp/T-125-nam-non-tan-rung-trong-canh.png' });

  // Tải lại vẫn mặc Nón Tán Rừng (bản lưu).
  await page.reload();
  await expect(hud(page).region).toBeVisible();
  expect(await outfitProbe(page)).toMatchObject({ worn: 'non-tan-rung', model: 'non-tan-rung' });
  // Đổi lại bộ khởi đầu bằng chuột.
  await page.keyboard.press('KeyT');
  await card(page, 'nguoi-lang-thang').click();
  await expect(card(page, 'nguoi-lang-thang')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => outfitProbe(page)).toMatchObject({ worn: 'nguoi-lang-thang', model: 'nguoi-lang-thang' });
  expect(await savedOutfit(page)).toBe('nguoi-lang-thang');
  await page.getByRole('button', { name: 'Đóng' }).click();
  await expectScreen(page, 'kham-pha');
  expect(errors).toEqual([]);
});

test('nữ mặc Nón Tán Rừng đi bộ trong cảnh; Trùm Rễ Đêm khóa nhưng xem thử được bằng ?outfit (chỉ e2e)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await seedSave(page, petSave([BO1, NAM], [BO1.uid, NAM.uid, null], { body: 'nu', outfit: 'non-tan-rung' }), 'Lối Rễ');
  expect(await outfitProbe(page)).toMatchObject({ worn: 'non-tan-rung', model: 'non-tan-rung' });
  expect((await probe(page)).heroModel).toBe('nu');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '.playwright-mcp/T-125-nu-non-tan-rung-trong-canh.png' });
  const p0 = await probe(page);
  await walkTo(page, { x: p0.hero.x + 3, z: p0.hero.z - 3 }, { tolerance: 1 });
  await page.screenshot({ path: '.playwright-mcp/T-125-nu-non-tan-rung-di-bo.png' });
  expect(errors).toEqual([]);

  // Trùm Rễ Đêm: bản lưu không cho mặc (khóa), nhưng ?outfit= ép hiển thị để xem hình.
  for (const body of ['nam', 'nu'] as const) {
    const p = await page.context().newPage();
    await p.addInitScript(([k, v]) => localStorage.setItem(k as string, v as string), ['dcvg.save', petSave([BO1], [BO1.uid, null, null], { body, flags: ['nhan-bo-den'] })]);
    await p.goto('/?e2e=1&tran=cu&still=1&outfit=trum-re-dem');
    await expect(hud(p).region).toHaveText('Lối Rễ');
    expect(await outfitProbe(p)).toMatchObject({ worn: 'nguoi-lang-thang', model: 'trum-re-dem' });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `.playwright-mcp/T-125-${body}-trum-re-dem-trong-canh.png` });
    await p.keyboard.press('KeyT');
    await expect(p.locator('.dco-card[data-outfit="trum-re-dem"]')).toHaveClass(/is-locked/);
    await p.screenshot({ path: `.playwright-mcp/T-125-tu-do-${body}.png` });
    await p.close();
  }
  // Không có ?e2e=1 thì ?outfit bị bỏ qua.
  const plain = await page.context().newPage();
  await plain.addInitScript(([k, v]) => localStorage.setItem(k as string, v as string), ['dcvg.save', petSave([BO1], [BO1.uid, null, null], { flags: ['nhan-bo-den'] })]);
  await plain.goto('/?outfit=trum-re-dem');
  await expect(plain.locator('.dc-hud-region')).toHaveText('Lối Rễ');
  await plain.keyboard.press('KeyT');
  await expect(plain.locator('.dco-card')).toHaveCount(3);
  await expect(plain.locator('.dco-card.is-worn')).toContainText('Người Lang Thang');
});

test('bản lưu sửa tay mặc bộ còn khóa: nạp về Người Lang Thang', async ({ page }) => {
  await seedSave(page, petSave([BO1], [BO1.uid, null, null], { flags: ['nhan-bo-den'], outfit: 'trum-re-dem' }), 'Lối Rễ');
  expect(await outfitProbe(page)).toMatchObject({ worn: 'nguoi-lang-thang', model: 'nguoi-lang-thang' });
});
