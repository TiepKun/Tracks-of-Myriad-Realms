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
}

interface StageProbe { enemies: number; pick: number | null; marks: number[]; enemyScale: number }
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
  await expect(page.locator('.dcb-card').first().locator('.dcb-card-cmd')).toContainText('ô Trái');
  // Cú: Đánh thường rồi bấm thẻ địch ô Phải.
  await key(page, 'Digit1');
  await expect(page.locator('.dc-battle.is-picking')).toBeVisible();
  await page.locator('.dcb-foe[data-slot="2"]').click();
  await expect(page.locator('.dcb-card').nth(1).locator('.dcb-card-cmd')).toContainText('ô Phải');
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
  await expect(page.locator('.dcb-log')).toContainText(/khắc hệ/i);
  await page.screenshot({ path: '.playwright-mcp/T-138-sau-vong-1.png' });

  await fightAll(page, 30);
  await expect(page.locator('.dcb-result')).toBeVisible();
});

test('Lõi Gai: một địch gán lệnh ngay, Ô Gai hiện trên ô ta sau vòng 1', async ({ page }) => {
  await seedRoom(page, 'hrg-2-loi-gai', 'Lõi Gai', ['hrg-1-cua-re'], [NAM.uid, CU.uid, OC.uid]);
  await enterBattle(page, 'gap-hang-loi-gai', { x: 10, z: 12 });
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
  await expect(page.locator('.dcb-intent')).toBeVisible();
  await page.waitForTimeout(800);
  console.log(`T-138 draws trận 1 địch (Lõi Gai): ${await drawsPerFrame(page)}`);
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

test('Lòng Rễ: boss to, thanh giáp 2/2, Nấm Ô khắc hệ làm mất rồi vỡ giáp', async ({ page }) => {
  await seedRoom(page, 'hrg-5-long-re', 'Lòng Rễ', ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-ngan-gai'], [NAM.uid, CU.uid, OC.uid]);
  await enterBattle(page, 'gap-hang-me-re', { x: 12, z: 12 });
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
  await expect(page.locator('.dcb-foe-armor')).toContainText('Giáp Gai 2/2');
  await key(page, 'KeyL');
  expect((await stageOf(page)).enemyScale).toBeGreaterThanOrEqual(2);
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

test('đo nền: lượt vẽ trận một địch thường (Nấm Ô ngoài hang) để so với trận hang', async ({ page }) => {
  await installDrawCounter(page);
  await seedSave(page, petSave([NAM, CU, OC], [NAM.uid, CU.uid, OC.uid], { regionId: 'loi-re', flags: ['nhan-bo-den', ...TAMED] }), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  console.log(`T-138 draws trận 1 địch thường (nền): ${await drawsPerFrame(page)}`);
  await expect(page.locator('.dcb-foe')).toHaveCount(1);
});
