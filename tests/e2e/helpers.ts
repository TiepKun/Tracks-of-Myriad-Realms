import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

export const SAVE_KEY = 'dcvg.save';

export type Body = 'Nam' | 'Nữ';
export type Calling = 'Dò dấu' | 'Chăm thú';

export const hud = (page: Page): { region: Locator; seeds: Locator; hint: Locator } => ({
  region: page.locator('.dc-hud-region'),
  seeds: page.locator('.dc-hud-seeds'),
  hint: page.locator('.dc-hud-hint'),
});

/** Mở trang với localStorage trống (context mới) và chọn Nhà Chinh Phục. */
export async function startGame(page: Page, body: Body = 'Nam', calling: Calling = 'Dò dấu'): Promise<void> {
  await page.goto('/?e2e=1');
  await page.locator('.dc-card', { hasText: body }).first().click();
  await page.locator('.dc-card', { hasText: calling }).first().click();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
}

export interface Probe {
  regionId: string | null;
  hero: { x: number; z: number };
  nearest: string | null;
  uiBlocking: boolean;
  rendererInfo: { geometries: number; textures: number; programs: number };
}
export interface Pt { x: number; z: number }

/** Đọc đầu dò chỉ đọc (cần mở trang bằng ?e2e=1). */
export async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => (window as unknown as { __dcvgProbe: () => Probe }).__dcvgProbe());
}

const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'] as const;

/**
 * Đi tới `target` bằng phím WASD ("lên" màn hình là -z), đọc đầu dò mỗi ~50 ms.
 * Giữ phím theo hướng còn thiếu, nhả khi trục đó tới trong `tolerance` (đổi hướng thì nhả phím cũ).
 * Luôn nhả hết phím khi thoát. `stopWhenNearest`: dừng sớm khi vật gần nhất khớp id.
 */
export async function walkTo(
  page: Page,
  target: Pt,
  opts: { tolerance?: number; timeoutMs?: number; stopWhenNearest?: string } = {},
): Promise<Probe> {
  const tol = opts.tolerance ?? 0.4;
  const timeoutMs = opts.timeoutMs ?? 15000;
  const held = new Set<string>();
  const t0 = Date.now();
  let p = await probe(page);
  try {
    while (Date.now() - t0 < timeoutMs) {
      p = await probe(page);
      if (opts.stopWhenNearest && p.nearest === opts.stopWhenNearest) return p;
      const dx = target.x - p.hero.x;
      const dz = target.z - p.hero.z;
      if (Math.abs(dx) <= tol && Math.abs(dz) <= tol) return p;
      const want = new Set<string>();
      if (dz < -tol) want.add('KeyW');
      if (dz > tol) want.add('KeyS');
      if (dx < -tol) want.add('KeyA');
      if (dx > tol) want.add('KeyD');
      for (const k of KEYS) {
        if (held.has(k) && !want.has(k)) { await page.keyboard.up(k); held.delete(k); }
      }
      for (const k of want) {
        if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      }
      await page.waitForTimeout(50);
    }
  } finally {
    for (const k of held) await page.keyboard.up(k);
  }
  throw new Error(`walkTo hết ${timeoutMs} ms: đích (${target.x}, ${target.z}), đang ở (${p.hero.x.toFixed(2)}, ${p.hero.z.toFixed(2)}), nearest=${p.nearest}`);
}

/** Đi qua danh sách điểm trung gian; điểm cuối dùng `opts`, các điểm giữa dùng dung sai lớn hơn. */
export async function walkPath(page: Page, points: Pt[], opts: { tolerance?: number; timeoutMs?: number } = {}): Promise<Probe> {
  let p!: Probe;
  for (let i = 0; i < points.length; i++) {
    const last = i === points.length - 1;
    p = await walkTo(page, points[i]!, { ...opts, tolerance: last ? opts.tolerance : Math.max(opts.tolerance ?? 0.4, 0.6) });
  }
  return p;
}

/** Chờ vật tương tác gần nhất khớp `id` (đọc đầu dò). */
export async function waitNearest(page: Page, id: string | null, timeoutMs = 5000): Promise<void> {
  await expect.poll(async () => (await probe(page)).nearest, { timeout: timeoutMs, intervals: [50] }).toBe(id);
}

// Tọa độ lấy từ src/core/data/regions/*.ts
export const TRAM = { gate: { x: 15, z: 2.5 }, diep: { x: 18, z: 17 } } as const;
export const LOI_RE = {
  gateToTram: { x: 20, z: 58 },
  clue1: { x: 18, z: 47 },
  clue2: { x: 30, z: 21 },
  encounter: { x: 18, z: 9 },
  // Từ dấu 1: qua khe tây (x 8..12), lên khỏi vách 1 (z 42), sang lối đông (x 24..34), lên.
  clue1ToClue2: [{ x: 10, z: 47 }, { x: 10, z: 38 }, { x: 29, z: 38 }, { x: 29, z: 24 }, { x: 30, z: 21 }],
  // Từ dấu 2: xuống dưới rễ (22,21) rồi sang tây, lên bãi đấu.
  clue2ToEncounter: [{ x: 29, z: 25 }, { x: 19, z: 25 }, { x: 19, z: 12 }, { x: 18, z: 9 }],
} as const;

/** T-040: đi tới Diệp, nhấn E để nhận Bọ Đèn (cổng Lối Rễ chỉ mở sau bước này). */
export async function talkToDiep(page: Page): Promise<void> {
  await walkTo(page, TRAM.diep, { stopWhenNearest: 'diep' });
  await waitNearest(page, 'diep');
  await expect(hud(page).hint).toHaveText(/Nói chuyện/);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast').last()).toContainText('Bọ Đèn');
}

/** Từ Trạm (spawn bat-dau) gặp Diệp, đi lên cổng rồi nhấn E; vào Lối Rễ. */
export async function gotoLoiRe(page: Page): Promise<void> {
  await talkToDiep(page);
  await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
  await waitNearest(page, 'cong-loi-re');
  await expect(hud(page).hint).toHaveText(/Đi tới Lối Rễ/);
  await page.keyboard.press('KeyE');
  await expect(hud(page).region).toHaveText('Lối Rễ');
}

/** Từ spawn Lối Rễ tới dấu 1. */
export async function walkToClue1(page: Page): Promise<void> {
  await walkTo(page, LOI_RE.clue1, { stopWhenNearest: 'rain-trail-01' });
  await waitNearest(page, 'rain-trail-01');
}

/** Từ dấu 1 tới dấu 2. */
export async function walkClue1ToClue2(page: Page): Promise<void> {
  await walkPath(page, [...LOI_RE.clue1ToClue2]);
  await waitNearest(page, 'rain-trail-02');
}

/** Từ dấu 2 tới điểm gặp Nấm Ô. */
export async function walkClue2ToEncounter(page: Page): Promise<void> {
  await walkPath(page, [...LOI_RE.clue2ToEncounter]);
  await waitNearest(page, 'gap-nam-o');
}
