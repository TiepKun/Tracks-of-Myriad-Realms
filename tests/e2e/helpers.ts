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
export async function startGame(page: Page, body: Body = 'Nam', calling: Calling = 'Dò dấu', query = ''): Promise<void> {
  await page.goto(`/?e2e=1&tran=cu${query}`);
  await page.locator('.dc-card', { hasText: body }).first().click();
  await page.locator('.dc-card', { hasText: calling }).first().click();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(hud(page).region).toHaveText('Trạm Giao Giới');
}

export interface Probe {
  /** T-118: thân đang chơi theo bản lưu và mô hình đang dựng. */
  heroBody?: 'nam' | 'nu' | null;
  heroModel?: 'nam' | 'nu';
  /** T-125: bộ đang mặc (bản lưu), bộ đang dựng và các bộ đã mở. */
  outfit?: { worn: string | null; model: string; unlocked: string[] } | null;
  regionId: string | null;
  hero: { x: number; z: number };
  nearest: string | null;
  uiBlocking: boolean;
  rendererInfo: { geometries: number; textures: number; programs: number };
  /** T-140: NPC đang hiện trong vùng. */
  npcs: string[];
  /** T-160: màu ô nền dưới chân từng NPC. */
  npcGround: Record<string, string>;
  /** T-153: cảnh pixel 2D của phòng hang (`window.__dcvgHang`), null khi trang không có. */
  hang: HangProbe | null;
}

/** T-153. Đầu dò cảnh pixel 2D của phòng hang (src/pixel-hang.ts `PixelHangProbe`). */
export interface HangProbe {
  active: boolean;
  regionId: string | null;
  shown: boolean;
  ready: boolean;
  /** Yaw áp cho phím trong phòng 2D (0); null khi phím theo yaw camera 3D. */
  inputYaw: number | null;
  frames: number;
  glFrames: number;
  glDrawing: boolean;
  view: { k: number; w: number; h: number; ox: number; oy: number } | null;
  canvas: { w: number; h: number; cssW: number; cssH: number };
  room: { lockedGates: string[]; clearedEncounters: string[]; litBraziers: string[] } | null;
  info: { order: string[]; faded: Record<string, number>; braziers: Record<string, string>; heroSheet: string; petSheet: string | null } | null;
  error: string | null;
  atlasErrors: string[];
  images: { cached: number; started: number };
}
export interface Pt { x: number; z: number }

/** Đọc đầu dò chỉ đọc (cần mở trang bằng ?e2e=1). */
export async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => {
    const w = window as unknown as { __dcvgProbe: () => Probe; __dcvgHang?: () => HangProbe };
    return { ...w.__dcvgProbe(), hang: w.__dcvgHang?.() ?? null };
  });
}

const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'] as const;

// T-109: camera yaw 45°, phím theo màn hình. Hướng thế giới = (sx cos + sz sin, -sx sin + sz cos) với sx = phải, sz = xuống màn.
// Tám hướng thế giới (bắc, đông bắc, ...) khớp đúng tám tổ hợp phím: bắc (-z) là W+D, đông bắc (+x,-z) là D, đông (+x) là D+S, ...
// T-153: phòng hang pixel 2D không xoay camera (yaw 0: W là bắc, D là đông); `walkTo` đọc yaw đó từ đầu dò `hang.inputYaw`.
const YAW = Math.PI / 4;
const sgn = (v: number): number => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v));

/** Tổ hợp phím để đi theo hướng thế giới có dấu (wx, wz) mỗi trục (-1, 0, 1), với camera yaw `yaw` (mặc định 45°). */
export function keysForWorldDir(wx: number, wz: number, yaw = YAW): Set<string> {
  const out = new Set<string>();
  if (wx === 0 && wz === 0) return out;
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 0, 1]) {
      if (sx === 0 && sz === 0) continue;
      if (sgn(sx * Math.cos(yaw) + sz * Math.sin(yaw)) !== wx || sgn(-sx * Math.sin(yaw) + sz * Math.cos(yaw)) !== wz) continue;
      if (sz < 0) out.add('KeyW');
      if (sz > 0) out.add('KeyS');
      if (sx < 0) out.add('KeyA');
      if (sx > 0) out.add('KeyD');
      return out;
    }
  }
  return out;
}

/**
 * Đi tới `target` bằng phím WASD (theo màn hình: camera yaw 45°, phòng hang 2D yaw 0; xem `keysForWorldDir`), đọc đầu dò mỗi ~50 ms.
 * Giữ tổ hợp phím theo hướng thế giới còn thiếu, nhả khi trục đó tới trong `tolerance` (đổi hướng thì nhả phím cũ).
 * Luôn nhả hết phím khi thoát. `stopWhenNearest`: dừng sớm khi vật gần nhất khớp id.
 */
export async function walkTo(
  page: Page,
  target: Pt,
  opts: { tolerance?: number; timeoutMs?: number; stopWhenNearest?: string } = {},
): Promise<Probe> {
  const tol = opts.tolerance ?? 0.4;
  const timeoutMs = opts.timeoutMs ?? 60000;
  const STALL_READS = 60;
  const MIN_GAIN = 0.05;
  let best = Infinity;
  let stall = 0;
  const held = new Set<string>();
  const t0 = Date.now();
  let p = await probe(page);
  try {
    while (Date.now() - t0 < timeoutMs) {
      p = await probe(page);
      if (opts.stopWhenNearest && p.nearest === opts.stopWhenNearest) return p;
      const dx = target.x - p.hero.x;
      const dz = target.z - p.hero.z;
      const dist = Math.hypot(dx, dz);
      if (dist < best - MIN_GAIN) { best = dist; stall = 0; } else if (++stall >= STALL_READS) break;
      if (Math.abs(dx) <= tol && Math.abs(dz) <= tol) return p;
      const want = keysForWorldDir(dx < -tol ? -1 : dx > tol ? 1 : 0, dz < -tol ? -1 : dz > tol ? 1 : 0, p.hang?.inputYaw ?? YAW);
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

// ---- T-061: helper dùng chung cho playtest M3 (không đổi hành vi các ca cũ) ----

export interface SavedPet { uid: string; speciesId: string; level: number; hp: number; bond: number; isLoan: boolean }
export interface Saved {
  hero?: { body: string; calling: string; outfit?: string } | null;
  regionId: string; pets: SavedPet[]; party: (string | null)[]; flags: string[]; inventory: Record<string, number>;
  pendingTaming: unknown; followerUid: string | null; followerVisible: boolean;
}

export const readSave = async (page: Page): Promise<Saved> =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) as string) as Saved;
export const screenOf = async (page: Page): Promise<string> => ((await probe(page)) as unknown as { screen: string }).screen;
export const expectScreen = (page: Page, s: string) => expect.poll(() => screenOf(page), { timeout: 8000 }).toBe(s);

export interface FollowerView { x: number; z: number; visible: boolean }
export const followerOf = async (page: Page): Promise<FollowerView | null> =>
  ((await probe(page)) as unknown as { follower: FollowerView | null }).follower;

/** Cấy bản lưu một lần (lần tải sau giữ bản lưu do game ghi) rồi mở trang. */
export async function seedSave(page: Page, json: string, regionName: string, seed?: number): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, json]);
  await page.goto(seed === undefined ? '/?e2e=1&tran=cu' : `/?e2e=1&tran=cu&seed=${seed}`);
  await expect(hud(page).region).toHaveText(regionName);
}

export function petSave(
  pets: SavedPet[], party: (string | null)[],
  o: { regionId?: string; flags?: string[]; inventory?: Record<string, number>; followerUid?: string | null; followerVisible?: boolean; body?: 'nam' | 'nu'; outfit?: string } = {},
): string {
  return JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: o.body ?? 'nam', calling: 'do-dau', ...(o.outfit ? { outfit: o.outfit } : {}) }, regionId: o.regionId ?? 'loi-re', checkpointId: 'tram-giao-gioi',
    inventory: o.inventory ?? { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 },
    pets, party, followerUid: o.followerUid ?? null, followerVisible: o.followerVisible ?? false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: [], traces: [], pendingTaming: null,
    flags: o.flags ?? ['nhan-bo-den', ...pets.filter((p) => !p.isLoan).map((p) => `tamed:${p.uid.slice(4)}`)],
  });
}

/** Chốt lệnh cho mọi pet còn đứng (ưu tiên Kỹ năng khi dùng được, không thì Đánh thường) tới khi kết quả hiện. */
export async function fightAll(page: Page, maxRounds = 30, onRound?: () => Promise<void>): Promise<number> {
  let rounds = 0;
  for (; rounds < maxRounds; rounds++) {
    if (await page.locator('.dcb-result').isVisible()) break;
    const label = await page.locator('.dcb-round').textContent();
    if (onRound) await onRound();
    for (let i = 0; i < 9; i++) {
      if (await page.locator('.dcb-submit').isEnabled()) break;
      await page.keyboard.press((await page.locator('.dcb-act.is-dim').count()) ? 'Digit1' : 'Digit2');
      // T-138. Trận từ hai địch sống: sau Đánh/Kỹ năng có bước chọn ô địch, Enter nhận ô mặc định.
      if (await page.locator('.dc-battle.is-picking').count()) await page.keyboard.press('Enter');
    }
    await expect(page.locator('.dcb-submit')).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await page.locator('.dcb-result').isVisible()) || (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 })
      .toBe(true);
  }
  await expect(page.locator('.dcb-result')).toBeVisible();
  return rounds;
}

/** Từ spawn Lối Rễ tới điểm gặp Nấm Ô và nhấn E vào trận. */
export async function startNamOBattle(page: Page): Promise<void> {
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
}

/** Từ spawn tới rìa luồng mưa (phía nam vách). */
export async function walkToRim(page: Page): Promise<void> {
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
  await walkTo(page, { x: 22, z: 8 }, { stopWhenNearest: 'ria-luong-mua' });
  await waitNearest(page, 'ria-luong-mua');
}

/** Chạy `fn` trong lúc lấy mẫu khoảng cách hero-pet đi theo mỗi ~100 ms. */
export async function withFollowerSamples<T>(page: Page, fn: () => Promise<T>): Promise<{ result: T; dists: number[] }> {
  const dists: number[] = [];
  let run = true;
  const sampler = (async () => {
    while (run) {
      try {
        const p = await probe(page);
        const f = (p as unknown as { follower: FollowerView | null }).follower;
        if (f && f.visible) dists.push(Math.hypot(p.hero.x - f.x, p.hero.z - f.z));
      } catch { /* trang đang chuyển vùng */ }
      await page.waitForTimeout(100);
    }
  })();
  try { return { result: await fn(), dists }; } finally { run = false; await sampler; }
}

/** T-138. Đếm lượt vẽ GL (gọi trước page.goto). Dùng cùng `drawsPerFrame`. */
export async function installDrawCounter(page: Page): Promise<void> {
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
}

/** Lượt vẽ GL trung bình mỗi khung trong 1,5 giây. */
export async function drawsPerFrame(page: Page): Promise<number> {
  const read = (): Promise<{ d: number; f: number }> =>
    page.evaluate(() => ({ d: (window as never as { __draws: number }).__draws, f: (window as never as { __frames: number }).__frames }));
  const a = await read();
  await page.waitForTimeout(1500);
  const b = await read();
  return Math.round(((b.d - a.d) / Math.max(1, b.f - a.f)) * 10) / 10;
}
