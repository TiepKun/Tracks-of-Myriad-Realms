import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAVE_KEY, hud, petSave, probe } from './helpers';
import type { SavedPet } from './helpers';

// T-152: nhịp di chuyển T-151 C trên bản production: người theo phương án B (đứng 12, đi 16, chạy 14 khung),
// pet đi theo phương án A (đứng 12, đi 16 khung). Ảnh chụp từng khung nằm ở .playwright-mcp/T-152-*.png (không commit);
// đặt DCVG_T152_SHOTS=1 để chụp đủ mọi khung, mặc định chỉ chụp bốn khung đại diện.

interface Gait { hero: { g: string; f: number } | null; follower: { g: string; f: number } | null; heroShown: boolean }
const gaitOf = async (page: Page): Promise<Gait> => ((await probe(page)) as unknown as { gait: Gait }).gait;

const PETS: SavedPet[] = [
  { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false },
  { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 30, bond: 0, isLoan: false },
  { uid: 'pet:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: false },
  { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 30, bond: 0, isLoan: false },
];
const noFollower = (body: 'nam' | 'nu'): string => petSave([PETS[0]!], [PETS[0]!.uid, null, null], { regionId: 'loi-re', body });
const withFollower = (p: SavedPet, body: 'nam' | 'nu' = 'nam'): string =>
  petSave([p], [p.uid, null, null], { regionId: 'loi-re', followerUid: p.uid, followerVisible: true, body });

async function open(page: Page, query: string, save: string): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, save]);
  await page.goto(`/?e2e=1&tran=cu${query}`);
  await expect(hud(page).region).toHaveText('Lối Rễ');
}

/** Lấy mẫu dáng/khung nhịp liên tục trong `ms` rồi trả các khung đã thấy của một dáng. */
async function frames(page: Page, who: 'hero' | 'follower', gait: string, ms: number): Promise<number[]> {
  return page.evaluate(
    ([w, g, t]) =>
      new Promise<number[]>((res) => {
        const seen = new Set<number>();
        const t0 = performance.now();
        const tick = (): void => {
          const s = (window as unknown as { __dcvgProbe: () => { gait: Record<string, { g: string; f: number } | null> } }).__dcvgProbe().gait[w as string];
          if (s && s.g === g) seen.add(s.f);
          if (performance.now() - t0 < (t as number)) requestAnimationFrame(tick);
          else res([...seen].sort((a, b) => a - b));
        };
        tick();
      }),
    [who, gait, ms] as const,
  );
}

for (const [gait, last, min] of [['di', 15, 10], ['chay', 13, 9]] as const) {
  test(`nhân vật nam ${gait} tại chỗ: khung phủ rộng, tối đa ${last}`, async ({ page }) => {
    await open(page, `&heroGait=${gait}`, petSave([PETS[0]!], [PETS[0]!.uid, null, null], { regionId: 'loi-re' }));
    const f = await frames(page, 'hero', gait, 2000);
    expect(f.length, `khung đã thấy ${f.join(',')}`).toBeGreaterThanOrEqual(min);
    expect(Math.max(...f)).toBe(last);
    expect(Math.min(...f)).toBe(0);
  });
}

test('giữ D rồi A+ Shift: chạy nhanh khoảng 1,4 lần đi, nhả hết thì về idle', async ({ page }) => {
  await open(page, '', petSave([PETS[0]!], [PETS[0]!.uid, null, null], { regionId: 'loi-re' }));
  const measure = async (): Promise<number> => {
    const a = await probe(page);
    const t0 = Date.now();
    await page.waitForTimeout(800); // cửa sổ dài để nhiễu độ trễ probe khi máy bận không làm lệch tỉ lệ
    const b = await probe(page);
    return Math.hypot(b.hero.x - a.hero.x, b.hero.z - a.hero.z) / ((Date.now() - t0) / 1000);
  };
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(200);
  expect((await gaitOf(page)).hero?.g).toBe('di');
  const walk = await measure();
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA'); // quay về để không chạm tường
  await page.keyboard.down('Shift');
  await page.waitForTimeout(200);
  expect((await gaitOf(page)).hero?.g).toBe('chay');
  const run = await measure();
  await page.keyboard.up('Shift');
  await page.keyboard.up('KeyA');
  expect(run / walk, `đi ${walk.toFixed(2)} m/s, chạy ${run.toFixed(2)} m/s`).toBeGreaterThan(1.25);
  expect(run / walk).toBeLessThan(1.55);
  await expect.poll(async () => (await gaitOf(page)).hero?.g, { timeout: 1500, intervals: [40] }).toBe('idle');
});

test('pet đi theo Nấm Ô: đi khi hero đi (khung tới 15), đứng yên thì idle', async ({ page }) => {
  await open(page, '', withFollower(PETS[0]!));
  await expect.poll(async () => (await gaitOf(page)).follower, { timeout: 4000 }).not.toBeNull();
  await page.keyboard.down('KeyD');
  const f = await frames(page, 'follower', 'di', 1500);
  await page.keyboard.up('KeyD');
  expect(Math.max(...f)).toBe(15);
  expect(f.length).toBeGreaterThanOrEqual(10);
  await page.waitForTimeout(2000);
  expect((await gaitOf(page)).follower?.g).toBe('idle');
});

test('still=1: không có nhịp nào, tư thế nghỉ cố định', async ({ page }) => {
  await open(page, '&still=1', withFollower(PETS[0]!));
  await page.waitForTimeout(600);
  const g = await gaitOf(page);
  expect(g.hero).toBeNull();
  expect(g.follower).toBeNull();
});

// ---- Ảnh từng khung để PM so với GIF của T-150.
const ALL = process.env.DCVG_T152_SHOTS === '1';
const pick = (n: number): number[] => (ALL ? Array.from({ length: n }, (_, i) => i) : [0, n >> 2, n >> 1, (3 * n) >> 2]);
const CLIP = { x: 440, y: 160, width: 400, height: 360 };
const FRAMES = { idle: 12, di: 16, chay: 14 } as const;

test.describe('ảnh từng khung', () => {
  test.setTimeout(ALL ? 600_000 : 120_000);
  mkdirSync('.playwright-mcp', { recursive: true });
  for (const body of ['nam', 'nu'] as const) {
    for (const gait of ['idle', 'di', 'chay'] as const) {
      test(`${body} ${gait}`, async ({ page }) => {
        for (const n of pick(FRAMES[gait])) {
          await open(page, `&heroGait=${gait}&gaitFrame=${n}&hero=${body}`, noFollower(body)); // không pet đi theo: Nấm Ô sẽ che chân người
          await expect.poll(async () => (await gaitOf(page)).hero?.f, { timeout: 4000 }).toBe(n);
          expect((await gaitOf(page)).follower).toBeNull();
          await page.waitForTimeout(100);
          await page.screenshot({ path: `.playwright-mcp/T-152-${body}-${gait}-${String(n).padStart(2, '0')}.png`, clip: CLIP });
        }
      });
    }
  }
  for (const pet of PETS) {
    for (const gait of ['idle', 'di'] as const) {
      test(`pet ${pet.speciesId} ${gait}`, async ({ page }) => {
        for (const n of pick(FRAMES[gait])) {
          await open(page, `&heroGait=${gait}&gaitFrame=${n}&hideHero=1`, withFollower(pet)); // ẩn người: pet đứng ở spawn, trùng chỗ người
          await expect.poll(async () => (await gaitOf(page)).follower?.f, { timeout: 4000 }).toBe(n);
          expect((await gaitOf(page)).heroShown).toBe(false);
          await page.waitForTimeout(100);
          await page.screenshot({ path: `.playwright-mcp/T-152-${pet.speciesId}-${gait}-${String(n).padStart(2, '0')}.png`, clip: CLIP });
        }
      });
    }
  }
});
