import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { drawsPerFrame, expectScreen, fightAll, installDrawCounter, petSave, probe, seedSave, startNamOBattle, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-138 (M6 §7, phần trận): sân ba địch, chọn ô địch, Ô Gai, giáp boss, hệ khắc và VFX theo dữ liệu.
// Trận hang vào bằng bản lưu v2 đặt sẵn ở phòng (cùng cách t137). Ảnh: .playwright-mcp/T-138-*.png (không commit).

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const TAMED = ['tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1'];
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai', ...TAMED];

async function seedRoom(page: Page, roomId: string, regionName: string, cleared: string[], party: (string | null)[], pets: SavedPet[] = [NAM, CU, OC]): Promise<void> {
  const v1 = JSON.parse(petSave(pets, party, { regionId: roomId, flags: FLAGS })) as Record<string, unknown>;
  const v2 = {
    ...v1, version: 2, checkpointId: cleared.at(-1) ?? 'tram-giao-gioi',
    dungeons: { 'hang-re-gai': { clearedRooms: cleared, activeBrazier: null, litBraziers: [], bossDefeated: false } },
  };
  await installDrawCounter(page);
  await seedSave(page, JSON.stringify(v2), regionName);
  await expect(page.getByText(/Đã sửa \d+ lỗi nhỏ/)).toHaveCount(0); // bản lưu cấy vào phải sạch, không để validator che lỗi
}

interface StageProbe { enemies: number; pick: number | null; marks: number[]; enemyScale: number; busy: boolean }
interface VfxProbe { played: string[]; held: string[] }
const stageOf = async (page: Page): Promise<StageProbe> => ((await probe(page)) as unknown as { stage: StageProbe }).stage;
const vfxOf = async (page: Page): Promise<VfxProbe> => ((await probe(page)) as unknown as { vfx: VfxProbe }).vfx;
const key = (page: Page, code: string): Promise<void> => page.keyboard.press(code);

async function enterBattle(page: Page, anchor: string, at: { x: number; z: number }): Promise<void> {
  await walkTo(page, at, { stopWhenNearest: anchor });
  await waitNearest(page, anchor);
  await key(page, 'KeyE');
  await expectScreen(page, 'tran');
}

test('Hành Lang Gai: ba địch, chọn ô địch, diện rộng, Ô Gai, hệ khắc', async ({ page }) => {
  await seedRoom(page, 'hrg-3-hanh-lang-gai', 'Hành Lang Gai', ['hrg-1-cua-re', 'hrg-2-loi-gai'], [NAM.uid, CU.uid, OC.uid]);
  await enterBattle(page, 'gap-hang-hanh-lang', { x: 8, z: 17 });
  await expect(page.locator('.dcb-foe')).toHaveCount(3);
  await expect(page.locator('.dcb-foe-intent')).toHaveCount(3);
  await expect(page.locator('.dcb-foe-intent:visible')).toHaveCount(3);
  await expect(page.locator('.dcb-card.is-target')).toHaveCount(3);
  await expect(page.locator('.dcb-elem:visible').first()).toBeVisible();
  await expect.poll(async () => (await stageOf(page)).marks).toEqual([0, 1, 2]);
  expect((await stageOf(page)).enemies).toBe(3);
  await page.waitForTimeout(800);
  const draws = await drawsPerFrame(page);
  console.log(`T-138 draws trận 3 địch: ${draws}`);
  expect(draws).toBeLessThanOrEqual(170); // trần tạm (đo 140; trận thường 162), PM chốt ngân sách sau
  await page.screenshot({ path: '.playwright-mcp/T-138-ba-dich.png' });

  // Nấm Ô (đang chọn): Đánh thường mở bước chọn ô; ←/→ đổi ô, Esc quay lại.
  await key(page, 'KeyL'); // mở nhật ký đầy đủ để kiểm dòng "Khắc hệ" sau vòng
  await key(page, 'Digit1');
  await expect(page.locator('.dc-battle.is-picking')).toBeVisible();
  expect((await stageOf(page)).pick).toBe(0);
  await key(page, 'ArrowRight');
  await expect.poll(async () => (await stageOf(page)).pick).toBe(1);
  await expect(page.locator('.dcb-foe.is-pick')).toHaveAttribute('data-slot', '1');
  await page.screenshot({ path: '.playwright-mcp/T-138-chon-o-dich.png' });
  await key(page, 'Escape');
  await expect(page.locator('.dc-battle.is-picking')).toHaveCount(0);
  await expect(page.locator('.dcb-card.is-active .dcb-card-cmd')).toContainText('Chưa chọn lệnh');
  // Chọn lại, Enter xác nhận ô mặc định (Trái).
  await key(page, 'Digit1');
  await key(page, 'Enter');
  await expect(page.locator('.dcb-card').first().locator('.dcb-card-cmd')).toContainText('(Trái)');
  // Cú: Đánh thường rồi bấm thẻ địch ô Phải.
  await key(page, 'Digit1');
  await expect(page.locator('.dc-battle.is-picking')).toBeVisible();
  await page.locator('.dcb-foe[data-slot="2"]').click();
  await expect(page.locator('.dcb-card').nth(1).locator('.dcb-card-cmd')).toContainText('Phải)');
  // Ốc (đang chọn): Đánh thường, Enter.
  await key(page, 'Digit1');
  await key(page, 'Enter');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await key(page, 'Enter');

  await expect.poll(async () => (await vfxOf(page)).played.join(',')).toContain('dien-rong');
  await expect.poll(async () => (await vfxOf(page)).played.join(','), { timeout: 8000 }).toContain('o-gai-dat');
  await expect(page.locator('.dcb-card-spike:visible').first()).toContainText('Ô Gai');
  await expect(page.locator('.dcb-card-spike:visible').first()).toContainText('vòng');
  await expect.poll(async () => (await vfxOf(page)).held.length).toBeGreaterThan(0);
  const drawsPeak = await drawsPerFrame(page);
  console.log(`T-138 draws giữa vòng (dải giữ + diện rộng): ${drawsPeak}`);
  expect(drawsPeak).toBeLessThanOrEqual(170);
  await expect(page.locator('.dcb-log')).toContainText(/khắc hệ/i);
  await page.screenshot({ path: '.playwright-mcp/T-138-sau-vong-1.png' });
  // Nhật ký đang mở không được đè nút lệnh (review vòng 2): đáy nhật ký phải ở trên mọi nút lệnh và thẻ pet.
  await expect(page.locator('.dcb-log.is-open')).toBeVisible();
  const logBottom = await page.locator('.dcb-log.is-open').evaluate((el) => el.getBoundingClientRect().bottom);
  const lowest = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.dcb-act, .dcb-card')].map((el) => el.getBoundingClientRect().top)));
  expect(logBottom, `nhật ký (đáy ${logBottom}) đè lên nút/thẻ (đỉnh ${lowest})`).toBeLessThanOrEqual(lowest);

  await fightAll(page, 30);
  await expect(page.locator('.dcb-result')).toBeVisible();
});

test('Lõi Gai: một địch gán lệnh ngay, Ô Gai hiện trên ô ta sau vòng 1', async ({ page }) => {
  await seedRoom(page, 'hrg-2-loi-gai', 'Lõi Gai', ['hrg-1-cua-re'], [NAM.uid, CU.uid, OC.uid]);
  await enterBattle(page, 'gap-hang-loi-gai', { x: 10, z: 12 });
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
  await expect(page.locator('.dcb-intent')).toBeVisible();
  await page.waitForTimeout(800);
  const drawsLoi = await drawsPerFrame(page);
  console.log(`T-138 draws trận 1 địch (Lõi Gai): ${drawsLoi}`);
  expect(drawsLoi).toBeLessThanOrEqual(170);
  await key(page, 'Digit1');
  await expect(page.locator('.dc-battle.is-picking')).toHaveCount(0);
  await expect(page.locator('.dcb-card').first().locator('.dcb-card-cmd')).not.toContainText('Chưa chọn lệnh');
  await key(page, 'Digit1');
  await key(page, 'Digit1');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await key(page, 'Enter');
  await expect.poll(async () => (await vfxOf(page)).played.join(',')).toContain('o-gai-dat');
  await expect(page.locator('.dcb-card-spike:visible').first()).toContainText('Ô Gai');
  await page.screenshot({ path: '.playwright-mcp/T-138-loi-gai.png' });
});

test('Lòng Rễ: boss to, thanh giáp 2/2, thẻ địch không che thân boss, Nấm Ô khắc hệ làm mất giáp', async ({ page }) => {
  await seedRoom(page, 'hrg-5-long-re', 'Lòng Rễ', ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re'], [NAM.uid, CU.uid, OC.uid]);
  await enterBattle(page, 'gap-hang-me-re', { x: 12, z: 12 });
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
  await expect(page.locator('.dcb-foe-armor')).toContainText('Giáp Gai 2/2');
  const drawsBoss = await drawsPerFrame(page);
  console.log(`T-138 draws phòng boss (thân, giáp, lõi, viền): ${drawsBoss}`);
  expect(drawsBoss).toBeLessThanOrEqual(170);
  await expect(page.locator('.dcb-foe-intent:visible')).toHaveCount(1);
  await expect(page.locator('.dcb-intent')).toBeHidden();
  await key(page, 'KeyL');
  expect((await stageOf(page)).enemyScale).toBeGreaterThanOrEqual(2);
  // Thân boss nằm quanh giữa màn (sân căn giữa): mọi khối HUD phía trên không được lấn vào cột giữa 560–740 px.
  const hud = await page.evaluate(() => [...document.querySelectorAll('.dcb-top, .dcb-logbox, .dcb-intent:not([hidden])')].map((el) => { const r = el.getBoundingClientRect(); return { x0: r.left, x1: r.right, y1: r.bottom, w: r.width }; }));
  for (const r of hud) if (r.w > 0 && r.y1 < 360) expect(r.x1 < 560 || r.x0 > 740, `HUD ${JSON.stringify(r)} che cột boss`).toBe(true);
  await page.screenshot({ path: '.playwright-mcp/T-138-boss.png' });
  // Vòng 1: Nấm Ô đánh (khắc hệ), hai pet kia phòng thủ.
  await key(page, 'Digit1');
  await key(page, 'Digit3');
  await key(page, 'Digit3');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await key(page, 'Enter');
  await expect(page.locator('.dcb-foe-armor')).toContainText('1/2');
  await expect.poll(async () => (await vfxOf(page)).played.join(',')).toContain('mat-giap');
  await expect(page.locator('.dcb-log')).toContainText(/khắc hệ/i);
});

test('Lòng Rễ: vỡ giáp, Choáng, đổi giai đoạn hiện chữ nổi, nhật ký và VFX', async ({ page }) => {
  await seedRoom(page, 'hrg-5-long-re', 'Lòng Rễ', ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re'], [NAM.uid, CU.uid, OC.uid]);
  await enterBattle(page, 'gap-hang-me-re', { x: 12, z: 12 });
  await page.evaluate(() => {
    const w = window as unknown as { __co: string[]; __choang: number };
    w.__co = []; w.__choang = 0;
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('.dcb-foe-callout:not([hidden])')) { const t = el.textContent ?? ''; if (t && !w.__co.includes(t)) w.__co.push(t); }
      if ([...document.querySelectorAll('.dcb-foe-intent')].some((el) => (el.textContent ?? '').includes('Choáng'))) w.__choang++;
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await key(page, 'KeyL');
  // Nấm Ô khắc hệ mỗi vòng; Cú và Ốc cũng đánh. Đánh tới khi hết giáp rồi tới giai đoạn 2 (hoặc hết trận).
  let maxTargets = 0;
  await fightAll(page, 40, async () => {
    // T-155: nhật ký, ý định và giáp đổi theo nhịp sân: chờ sân diễn xong vòng trước rồi mới đọc HUD.
    await expect.poll(async () => (await stageOf(page)).busy, { timeout: 10_000 }).toBe(false);
    maxTargets = Math.max(maxTargets, await page.locator('.dcb-card.is-target').count());
    if ((await page.locator('.dcb-log').textContent())?.includes('giai đoạn 2')) throw new Error('stop');
  }).catch(() => undefined);
  const co = await page.evaluate(() => (window as unknown as { __co: string[] }).__co);
  expect(maxTargets).toBeGreaterThanOrEqual(2); // Gai Tràn/Quét Rễ diện rộng: HUD tô nhiều ô ta
  const all = co.join(' | ');
  expect(all).toContain('Khắc hệ!');
  expect(all).toContain('Vỡ giáp!');
  expect((await vfxOf(page)).played).toContain('vo-giap');
  expect(await page.evaluate(() => (window as unknown as { __choang: number }).__choang)).toBeGreaterThan(0);
  console.log(`T-138 callouts thấy: ${co.join(' | ')}`);
  expect(await page.locator('.dcb-log').textContent()).toMatch(/giai đoạn 2/i);
  expect(all).toContain('Giai đoạn 2!');
  expect((await vfxOf(page)).played).toContain('boss-doi-giai-doan');
  await expect(page.locator('.dcb-foe-armor')).toContainText('2/2');
});

test('đo nền: lượt vẽ trận một địch thường (Nấm Ô ngoài hang) để so với trận hang', async ({ page }) => {
  await installDrawCounter(page);
  await seedSave(page, petSave([NAM, CU, OC], [NAM.uid, CU.uid, OC.uid], { regionId: 'loi-re', flags: ['nhan-bo-den', ...TAMED] }), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  console.log(`T-138 draws trận 1 địch thường (nền): ${await drawsPerFrame(page)}`);
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
});
