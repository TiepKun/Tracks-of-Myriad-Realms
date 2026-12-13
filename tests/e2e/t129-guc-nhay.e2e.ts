import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { fightAll, petSave, seedSave, startNamOBattle } from './helpers';
import type { SavedPet } from './helpers';

// T-129: sân trận gục SAU cú đánh cuối và khung Bị đánh nháy trắng, trên bản production.
// Một vòng rAF trong trang ghi từng khung (thời gian, địch gục, số đơn vị đang nháy) và chụp canvas ngay khi nháy/ngã để xem ảnh.

const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };
const BO: SavedPet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };

interface Frames {
  log: Array<[number, boolean, number, number]>;
  flashShot: string | null;
  downShot: string | null;
}

async function installFrameLog(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __dcvgProbe: () => { stage: { enemyDown: boolean; flashing: number; down: number } | null }; __frames: Frames };
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    const f: Frames = { log: [], flashShot: null, downShot: null };
    w.__frames = f;
    let downAt = 0;
    const loop = (): void => {
      const s = w.__dcvgProbe().stage;
      if (s) {
        const now = performance.now();
        f.log.push([now, s.enemyDown, s.flashing, s.down]);
        if (s.flashing > 0 && !f.flashShot) f.flashShot = canvas.toDataURL('image/png');
        if (s.enemyDown) {
          if (!downAt) downAt = now;
          if (now - downAt > 260 && !f.downShot) f.downShot = canvas.toDataURL('image/png');
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

test('trận: nháy trắng khi trúng đòn, địch gục sau cú đánh cuối chứ không ngay lúc đổi trạng thái', async ({ page }) => {
  await seedSave(page, petSave([BO, NAM, OC], [BO.uid, NAM.uid, OC.uid]), 'Lối Rễ');
  await startNamOBattle(page);
  await installFrameLog(page);
  await fightAll(page, 30);
  // Kết quả DOM hiện ngay khi vòng giải xong, sân còn đang diễn các vòng xếp hàng (T-131) rồi đòn cuối và ngã: chờ tới khi địch gục.
  await page.waitForFunction(() => (window as unknown as { __dcvgProbe: () => { stage: { enemyDown: boolean } | null } }).__dcvgProbe().stage?.enemyDown === true, undefined, { timeout: 10_000 });
  await page.waitForTimeout(300);
  const f = await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames);
  const log = f.log;
  const k = log.findIndex((r) => r[1]); // khung đầu tiên địch gục
  expect(k).toBeGreaterThan(0);
  const tDown = log[k]![0];
  // Trước khi gục có nháy trắng trong khoảng 1,2 s gần nhất, mà lúc nháy địch chưa gục.
  const flashBefore = log.filter((r, i) => i < k && r[2] > 0 && tDown - r[0] < 1200);
  expect(flashBefore.length).toBeGreaterThan(0);
  // Cú đánh cuối chạm rồi mới gục: khoảng từ nháy cuối tới lúc gục không dưới ~300 ms (khung Bị đánh 420 ms).
  const lastFlash = flashBefore[flashBefore.length - 1]![0];
  expect(tDown - lastFlash).toBeGreaterThan(250);
  // Nháy chỉ ngắn (khoảng 60 ms): không có chuỗi khung nháy liên tục quá 150 ms.
  let run = 0;
  let longest = 0;
  for (let i = 1; i < log.length; i++) {
    if (log[i]![2] > 0) { run += log[i]![0] - log[i - 1]![0]; longest = Math.max(longest, run); } else run = 0;
  }
  expect(longest).toBeLessThan(200);
  expect(f.flashShot).not.toBeNull();
  expect(f.downShot).not.toBeNull();
  writeFileSync('.playwright-mcp/T-129-nhay-trang.png', Buffer.from(f.flashShot!.split(',')[1]!, 'base64'));
  writeFileSync('.playwright-mcp/T-129-dich-guc.png', Buffer.from(f.downShot!.split(',')[1]!, 'base64'));
});
