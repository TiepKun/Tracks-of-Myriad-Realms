import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { petSave, probe, SAVE_KEY, walkToRim } from './helpers';
import type { SavedPet } from './helpers';

// T-110: môi trường pixel 2.5D (ô đất, đạo cụ low-poly, vách mưa). Đo số lượt vẽ GL mỗi khung và chụp ảnh ba vùng.
// Ảnh lưu ở .playwright-mcp/T-110-<nhãn>-<vùng>.png (không commit). Nhãn: DCVG_SHOT_TAG (mặc định "sau").

const TAG = process.env.DCVG_SHOT_TAG ?? 'sau';
const PET: SavedPet = { uid: 'pet:nam-o-s', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const FLAGS = ['nhan-bo-den', 'tamed:nam-o-s', 'd03-ve-tram', 'mo-luong-mua'];

async function open(page: Page, regionId: string, flags: string[]): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __draws: number; __frames: number };
    w.__draws = 0;
    w.__frames = 0;
    const count = (name: string): void => {
      const proto = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
      const orig = proto[name]!;
      proto[name] = function (this: unknown, ...a: unknown[]) {
        w.__draws++;
        return orig.apply(this, a);
      };
    };
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) count(n);
    const tick = (): void => {
      w.__frames++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const json = petSave([PET], [PET.uid, null, null], { regionId, flags, followerUid: PET.uid, followerVisible: true });
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, json]);
  await page.goto('/?e2e=1&tran=cu');
  await page.locator('.dc-hud-region').waitFor();
  await page.waitForTimeout(1200);
}

/** Lượt vẽ GL trung bình mỗi khung (gồm lượt bóng đổ, hậu kỳ). */
async function drawsPerFrame(page: Page): Promise<number> {
  const a = await page.evaluate(() => ({ d: (window as never as { __draws: number }).__draws, f: (window as never as { __frames: number }).__frames }));
  await page.waitForTimeout(1500);
  const b = await page.evaluate(() => ({ d: (window as never as { __draws: number }).__draws, f: (window as never as { __frames: number }).__frames }));
  return Math.round(((b.d - a.d) / Math.max(1, b.f - a.f)) * 10) / 10;
}

const REGIONS = [
  { id: 'tram-giao-gioi', name: 'tram', maxDraws: 90 },
  { id: 'loi-re', name: 'loi-re', maxDraws: 90 },
  { id: 'bai-da-chi-phuong', name: 'bai-da', maxDraws: 90 },
];

for (const r of REGIONS) {
  test(`môi trường ${r.name}: ảnh và số lượt vẽ`, async ({ page }) => {
    await open(page, r.id, FLAGS);
    const calls = await drawsPerFrame(page);
    console.log(`T-110 draws ${TAG} ${r.name}: ${calls}`);
    await page.screenshot({ path: `.playwright-mcp/T-110-${TAG}-${r.name}.png` });
    expect(calls).toBeLessThanOrEqual(r.maxDraws);
    const info = await probe(page);
    expect(info.regionId).toBe(r.id);
  });
}

test('vách mưa Lối Rễ: đi tới rìa, vách hiện và số lượt vẽ trong giới hạn', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 'loi-re', ['nhan-bo-den', 'tamed:nam-o-s', 'd03-ve-tram']);
  await walkToRim(page);
  await page.waitForTimeout(1500);
  const calls = await drawsPerFrame(page);
  console.log(`T-110 draws ${TAG} vach-mua: ${calls}`);
  await page.screenshot({ path: `.playwright-mcp/T-110-${TAG}-vach-mua.png` });
  expect(calls).toBeLessThanOrEqual(90);
});

// Đo khung hình khi đi bộ ở Lối Rễ có pet đi theo, 1280x720 (DCVG_T110_PERF=1; thêm DCVG_GPU=1 cho Metal).
test('FPS đi bộ ở Lối Rễ có pet đi theo', async ({ page }) => {
  test.skip(process.env.DCVG_T110_PERF !== '1', 'chỉ chạy khi DCVG_T110_PERF=1');
  test.setTimeout(120_000);
  await open(page, 'loi-re', FLAGS);
  const stats = await page.evaluate(async () => {
    const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
    let stop = false;
    const key = (type: string, code: string): boolean => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    void (async () => {
      let i = 0;
      while (!stop) {
        const c = keys[i++ % 4]!;
        key('keydown', c);
        await new Promise((r) => setTimeout(r, 1000));
        key('keyup', c);
      }
    })();
    await new Promise((r) => setTimeout(r, 4000));
    const ts: number[] = [];
    await new Promise<void>((resolve) => {
      const t0 = performance.now();
      const tick = (now: number): void => {
        ts.push(now);
        if (now - t0 < 20000) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    stop = true;
    const d: number[] = [];
    for (let i = 1; i < ts.length; i++) d.push(ts[i]! - ts[i - 1]!);
    d.sort((a, b) => a - b);
    const q = (p: number): number => d[Math.min(d.length - 1, Math.floor(p * d.length))]!;
    return { frames: ts.length, medianMs: q(0.5), p95Ms: q(0.95), p99Ms: q(0.99), maxMs: d[d.length - 1]!, fps: (ts.length - 1) / ((ts[ts.length - 1]! - ts[0]!) / 1000) };
  });
  const calls = await drawsPerFrame(page);
  console.log(`T-110 perf ${TAG}: ${JSON.stringify({ ...stats, drawsPerFrame: calls })}`);
  expect(stats.frames).toBeGreaterThan(100);
});
