import { mkdirSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { gotoLoiRe, startGame } from './helpers';

// T-021. Đo frame time trên bản production (chất lượng mặc định "balanced").
// Chạy: npm run e2e:perf  (thêm DCVG_GPU=1 để bật cờ GPU; DCVG_PERF_QUICK=1 chỉ đo cấu hình đầu).
// Bản production không có __dcvg nên không đọc được renderer.info; chỉ đo rAF và dung lượng tải.

const WARM_MS = 10_000;
const MEASURE_MS = 60_000;
const ALL = [
  { w: 1280, h: 720, dpr: 1 },
  { w: 1920, h: 1080, dpr: 1 },
  { w: 1280, h: 720, dpr: 2 },
];
const CONFIGS = process.env.DCVG_PERF_QUICK === '1' ? ALL.slice(0, 1) : ALL;
const MODE = process.env.DCVG_GPU === '1' ? 'gpu-flags' : 'default';

interface Stats {
  frames: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  over33: number;
  fpsMean: number;
}

/** Trong trang: cuộn phím (tùy chọn) rồi đo khoảng cách giữa các rAF. */
async function measure(page: import('@playwright/test').Page, walk: boolean): Promise<Stats> {
  return page.evaluate(
    async ({ warm, dur, walk }) => {
      const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
      let stop = false;
      const key = (type: string, code: string): boolean => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
      const walker = async (): Promise<void> => {
        let i = 0;
        while (!stop) {
          const c = keys[i++ % 4]!;
          key('keydown', c);
          await new Promise((r) => setTimeout(r, 1000));
          key('keyup', c);
        }
      };
      if (walk) void walker();
      await new Promise((r) => setTimeout(r, warm));
      const ts: number[] = [];
      await new Promise<void>((resolve) => {
        const t0 = performance.now();
        const tick = (now: number): void => {
          ts.push(now);
          if (now - t0 < dur) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
      stop = true;
      const d: number[] = [];
      for (let i = 1; i < ts.length; i++) d.push(ts[i]! - ts[i - 1]!);
      d.sort((a, b) => a - b);
      const q = (p: number): number => d[Math.min(d.length - 1, Math.floor(p * d.length))]!;
      const total = ts[ts.length - 1]! - ts[0]!;
      return {
        frames: ts.length,
        medianMs: q(0.5),
        p95Ms: q(0.95),
        p99Ms: q(0.99),
        maxMs: d[d.length - 1]!,
        over33: d.filter((x) => x > 33.4).length,
        fpsMean: (ts.length - 1) / (total / 1000),
      };
    },
    { warm: WARM_MS, dur: MEASURE_MS, walk },
  );
}

const results: unknown[] = [];

for (const c of CONFIGS) {
  test(`perf ${MODE} ${c.w}x${c.h} dpr${c.dpr}`, async ({ browser }, info) => {
    const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: c.dpr });
    const page = await ctx.newPage();
    let bytes = 0;
    let requests = 0;
    page.on('requestfinished', async (req) => {
      const s = await req.sizes().catch(() => null);
      if (s) {
        bytes += s.responseBodySize + s.responseHeadersSize;
        requests++;
      }
    });
    await startGame(page);
    await page.waitForTimeout(500);
    const transferKb = Math.round((bytes / 1024) * 10) / 10;
    const transferReq = requests;
    const gl = await page.evaluate(() => {
      const g = document.createElement('canvas').getContext('webgl2');
      const ext = g?.getExtension('WEBGL_debug_renderer_info');
      return g && ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'không đọc được';
    });
    const idle = await measure(page, false);
    await gotoLoiRe(page);
    const walk = await measure(page, true);
    await page.screenshot({ path: info.outputPath('perf-last.png') });
    const row = { mode: MODE, viewport: `${c.w}x${c.h}`, dpr: c.dpr, gl, browser: browser.version(), transferKb, transferReq, idleTram: idle, walkLoiRe: walk };
    results.push(row);
    console.log(JSON.stringify(row));
    mkdirSync('test-results', { recursive: true });
    writeFileSync(`test-results/perf-${MODE}.json`, JSON.stringify(results, null, 2));
    await ctx.close();
  });
}
