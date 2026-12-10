import { defineConfig } from '@playwright/test';

// T-021. E2E chạy trên bản production (vite build + vite preview), không có window.__dcvg.
// `npm run e2e`: các ca chức năng. `npm run e2e:perf`: đo hiệu năng (lâu, chạy riêng).
const perf = process.env.DCVG_PERF === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: perf ? /perf\.e2e\.ts$/ : /(?<!perf)\.e2e\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: perf ? 15 * 60_000 : 90_000,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: 'http://localhost:4180',
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      args: process.env.DCVG_GPU === '1' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [],
    },
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4180 --strictPort',
    url: 'http://localhost:4180',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
