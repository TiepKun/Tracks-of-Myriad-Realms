import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, hud, petSave, probe, readSave, seedSave, waitNearest, walkPath, walkTo, walkToRim } from './helpers';
import type { SavedPet } from './helpers';

// T-079: Bãi Đá Chỉ Phương (bản production). Cấy bản lưu sau Che Mưa, có dấu mờ hoặc dấu rõ của Cú La Bàn.

const NAM: SavedPet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram', 'mo-luong-mua'];
type Info = { geometries: number; textures: number; programs: number };

const trace = (quality: 'mo' | 'ro', inspected: string[] = []) =>
  quality === 'mo'
    ? { id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality, clueIds: ['cu-manh-moi-1', 'cu-manh-moi-2'], inspectedIds: inspected, encounterId: 'gap-cu-la-ban', status: inspected.length === 2 ? 'mo-diem-gap' : 'dang-theo' }
    : { id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality, clueIds: [], inspectedIds: [], encounterId: 'gap-cu-la-ban', status: 'mo-diem-gap' };

function save(regionId: string, traces: unknown[]): string {
  const o = JSON.parse(petSave([NAM], [NAM.uid, null, null], { regionId, flags: FLAGS, inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 } })) as Record<string, unknown>;
  o.traces = traces;
  o.claimedRewardIds = ['d03-khau-phan'];
  return JSON.stringify(o);
}
const tracesOf = async (page: Page): Promise<unknown> => ((await readSave(page)) as unknown as { traces: unknown }).traces;

const BAI = {
  c1: [{ x: 10, z: 26 }, { x: 14, z: 27 }],
  c1ToC2: [{ x: 22, z: 27 }, { x: 31, z: 25 }],
  c2ToEnc: [{ x: 24, z: 25 }, { x: 24, z: 17 }],
  encToDai: [{ x: 28, z: 17 }, { x: 28, z: 10 }, { x: 31, z: 10 }],
  daiToGate: [{ x: 28, z: 10 }, { x: 28, z: 18 }, { x: 14, z: 18 }, { x: 8, z: 20 }, { x: 4, z: 20 }],
};

test('qua cổng từ Lối Rễ, xem hai manh mối, vào trận Cú, tải lại giữ dấu vết', async ({ page }) => {
  test.setTimeout(240_000);
  await seedSave(page, save('loi-re', [trace('mo')]), 'Lối Rễ');
  await walkToRim(page);
  await walkPath(page, [{ x: 22, z: 2.5 }, { x: 50, z: 2.5 }]);
  await walkTo(page, { x: 56, z: 2.5 }, { stopWhenNearest: 'cong-bai-da' });
  await waitNearest(page, 'cong-bai-da');
  await expect(hud(page).hint).toHaveText('E · Đi tới Bãi Đá Chỉ Phương');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
  expect((await probe(page)).nearest).toBeNull(); // spawn ngoài tầm cổng

  await walkPath(page, BAI.c1);
  await waitNearest(page, 'cu-manh-moi-1');
  await expect(hud(page).hint).toHaveText('E · Xem manh mối');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('E · Xem lại manh mối');
  await walkPath(page, BAI.c1ToC2);
  await waitNearest(page, 'cu-manh-moi-2');
  await page.keyboard.press('KeyE');
  await expect(hud(page).hint).toHaveText('E · Xem lại manh mối');
  expect((await tracesOf(page) as Array<{ status: string; inspectedIds: string[] }>)[0]).toMatchObject({ status: 'mo-diem-gap', inspectedIds: ['cu-manh-moi-1', 'cu-manh-moi-2'] });

  await walkPath(page, BAI.c2ToEnc);
  await waitNearest(page, 'gap-cu-la-ban');
  await expect(hud(page).hint).toHaveText('E · Tiếp cận');
  await page.screenshot({ path: '.playwright-mcp/t079-bai-da.png' });
  const before = await tracesOf(page);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');

  await page.reload();
  await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
  expect(await tracesOf(page)).toEqual(before);

  // Đài Quan Sát chỉ hiện tên; về qua cổng.
  await walkPath(page, [{ x: 10, z: 18 }, ...BAI.encToDai]);
  await waitNearest(page, 'dai-quan-sat');
  await expect(hud(page).hint).toHaveText('Đài Quan Sát');
  await page.screenshot({ path: '.playwright-mcp/t079-dai-quan-sat.png' });
  await walkPath(page, BAI.daiToGate);
  await waitNearest(page, 'cong-loi-re-bac');
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
});

test('chưa xem đủ manh mối: E ở điểm gặp bị từ chối bằng toast, không vào trận', async ({ page }) => {
  await seedSave(page, save('bai-da-chi-phuong', [trace('mo', ['cu-manh-moi-1'])]), 'Bãi Đá Chỉ Phương');
  await walkPath(page, [{ x: 12, z: 26 }, { x: 22, z: 27 }, { x: 24, z: 25 }, { x: 24, z: 17 }]);
  await waitNearest(page, 'gap-cu-la-ban');
  const n = await page.locator('.dc-toast').count();
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast')).toHaveCount(n + 1);
  await expect(page.locator('.dc-toast').last()).toContainText('manh mối');
  expect((await probe(page) as unknown as { screen: string }).screen).not.toBe('tran');
});

test('chưa có dấu vết: không thấy manh mối', async ({ page }) => {
  await seedSave(page, save('bai-da-chi-phuong', []), 'Bãi Đá Chỉ Phương');
  await walkPath(page, [{ x: 12, z: 26 }, { x: 14, z: 28 }]);
  expect((await probe(page)).nearest).toBeNull(); // manh mối ẩn
});

test('dấu rõ: điểm gặp mở ngay', async ({ page }) => {
  await seedSave(page, save('bai-da-chi-phuong', [trace('ro')]), 'Bãi Đá Chỉ Phương');
  await walkPath(page, [{ x: 10, z: 26 }, { x: 22, z: 27 }, { x: 24, z: 25 }, { x: 24, z: 17 }]);
  await waitNearest(page, 'gap-cu-la-ban');
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
});

test('qua cổng Bãi Đá <-> Lối Rễ 5 lần: không rò tài nguyên', async ({ page }) => {
  test.setTimeout(240_000);
  await seedSave(page, save('bai-da-chi-phuong', []), 'Bãi Đá Chỉ Phương');
  const inBai: Info[] = [];
  const inLoi: Info[] = [];
  for (let i = 0; i < 5; i++) {
    await walkPath(page, [{ x: 8, z: 20 }, { x: 4, z: 20 }]);
    await waitNearest(page, 'cong-loi-re-bac');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Lối Rễ');
    await page.waitForTimeout(200);
    inLoi.push((await probe(page)).rendererInfo);
    await walkTo(page, { x: 56, z: 2.5 }, { stopWhenNearest: 'cong-bai-da' });
    await waitNearest(page, 'cong-bai-da');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Bãi Đá Chỉ Phương');
    await page.waitForTimeout(200);
    inBai.push((await probe(page)).rendererInfo);
  }
  for (const [name, a] of [['Bãi Đá', inBai], ['Lối Rễ', inLoi]] as const) {
    expect(a[4]!.geometries, `${name} geometries ${JSON.stringify(a)}`).toBeLessThanOrEqual(a[0]!.geometries);
    expect(a[4]!.textures, `${name} textures`).toBeLessThanOrEqual(a[0]!.textures);
    expect(a[4]!.programs, `${name} programs`).toBeLessThanOrEqual(a[0]!.programs);
  }
});
