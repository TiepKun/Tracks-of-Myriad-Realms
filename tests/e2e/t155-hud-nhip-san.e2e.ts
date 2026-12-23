import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectScreen, fightAll, petSave, probe, seedSave, startNamOBattle, waitNearest, walkTo } from './helpers';
import type { SavedPet } from './helpers';

// T-155: HUD trận theo nhịp sân. Sau khi chốt, HP thẻ, giáp, nhật ký, ý định vòng sau chỉ đổi khi sân diễn tới beat tương ứng;
// chữ nổi là phần tử mới mỗi lần hiện, giữ rõ ≥ 1,2 s kể cả khi chốt vòng kế ngay, không đè nhật ký và thẻ ý định.
// Một vòng rAF trong trang ghi từng khung để so thời điểm (cùng cách t129). Ảnh: .playwright-mcp/T-155-*.png (không commit).

type Box = [number, number, number, number];
interface Frame {
  t: number; round: string; foeHp: string[]; cardHp: string[]; armor: string; intent: string; log: string; busy: boolean | null; result: boolean;
  /** Nút Chốt vòng đang bật (bấm được). */
  canSubmit: boolean;
  co: Array<{ id: number; text: string; op: number; r: Box }>;
  avoid: Box[];
}

async function installRecorder(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __rec: Frame[]; __dcvgProbe: () => { stage: { busy: boolean } | null } };
    w.__rec = [];
    const ids = new WeakMap<Element, number>();
    let next = 1;
    const box = (el: Element): Box => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const shown = (el: Element): boolean => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (sel: string): string[] => [...document.querySelectorAll(sel)].filter(shown).map((e) => e.textContent ?? '');
    const loop = (): void => {
      if (document.querySelector('.dc-battle')) {
        w.__rec.push({
          t: performance.now(),
          round: document.querySelector('.dcb-round')?.textContent ?? '',
          foeHp: txt('.dcb-foe-hp'),
          cardHp: [...document.querySelectorAll('.dcb-card-hp')].map((e) => e.textContent ?? ''),
          armor: txt('.dcb-foe-armor').join('|'),
          intent: [...txt('.dcb-intent'), ...txt('.dcb-foe-intent')].join('|'),
          log: document.querySelector('.dcb-log')?.textContent ?? '',
          busy: w.__dcvgProbe().stage?.busy ?? null,
          result: !!document.querySelector('.dcb-result:not([hidden])'),
          canSubmit: ((s) => !!s && !s.disabled && shown(s))(document.querySelector<HTMLButtonElement>('.dcb-submit')),
          co: [...document.querySelectorAll('.dcb-foe-callout')].filter(shown).map((el) => {
            if (!ids.has(el)) ids.set(el, next++);
            return { id: ids.get(el)!, text: el.textContent ?? '', op: Number(getComputedStyle(el).opacity), r: box(el) };
          }),
          avoid: [...document.querySelectorAll('.dcb-logbox, .dcb-foe-intent, .dcb-intent')].filter(shown).map(box),
        });
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
const frames = (page: Page): Promise<Frame[]> => page.evaluate(() => (window as unknown as { __rec: Frame[] }).__rec);
const busyOf = async (page: Page): Promise<boolean | undefined> => ((await probe(page)) as unknown as { stage: { busy: boolean } | null }).stage?.busy;
const settle = (page: Page): Promise<void> => expect.poll(() => busyOf(page), { timeout: 10_000 }).toBe(false);
const firstAt = (rec: Frame[], from: number, ok: (f: Frame) => boolean): number => {
  for (let i = from; i < rec.length; i++) if (ok(rec[i]!)) return i;
  return -1;
};

/**
 * Review T-155 vòng 1. Trong một vòng, lúc nào nút Chốt bật thì băng/thẻ ý định đã là ý định thật của vòng đó: ý định không
 * đổi trong lúc nút bật (ý định vòng sau hiện khi sân diễn xong, trước khi nút bật), và mỗi vòng có khung nút bật.
 */
function expectIntentSettledWhileSubmittable(rec: Frame[]): void {
  const seen = new Map<string, string>();
  for (const f of rec) {
    if (!f.canSubmit) continue;
    const was = seen.get(f.round);
    if (was === undefined) seen.set(f.round, f.intent);
    else expect(f.intent, `${f.round}: ý định đổi trong lúc nút Chốt bật`).toBe(was);
  }
}

const TRIO: SavedPet[] = [
  { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true },
  { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false },
  { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 30, bond: 0, isLoan: false },
];

test('HP địch, HP thẻ pet, nhật ký, ý định vòng sau đổi theo nhịp sân, không ngay lúc chốt', async ({ page }) => {
  await seedSave(page, petSave(TRIO, TRIO.map((p) => p.uid)), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  await installRecorder(page);

  // Vòng 1: cả đội Đánh thường. Đòn đầu chạm sau ~0,14 s, các đòn sau cách 0,6 s.
  const hp0 = (await page.locator('.dcb-foe-hp').textContent()) ?? '';
  const intent0 = (await page.locator('.dcb-intent').textContent()) ?? '';
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit1');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  await page.waitForTimeout(150);
  await page.screenshot({ path: '.playwright-mcp/T-155-giua-vong.png' });
  await settle(page);
  await page.waitForTimeout(200);

  let rec = await frames(page);
  const r1 = firstAt(rec, 0, (f) => f.round === 'Vòng 2');
  expect(r1, 'không thấy khung đổi vòng').toBeGreaterThanOrEqual(0);
  // Lúc chốt (khung đổi vòng): HP địch, ý định và nhật ký còn như trước vòng.
  expect(rec[r1]!.foeHp[0]).toBe(hp0);
  expect(rec[r1]!.intent).toBe(intent0);
  expect(rec[r1]!.log).toContain('Vòng 1');
  expect(rec[r1]!.log).not.toContain('gây');
  const hpAt = firstAt(rec, r1, (f) => f.foeHp[0] !== hp0);
  const logAt = firstAt(rec, r1, (f) => f.log.includes('gây'));
  const intentAt = firstAt(rec, r1, (f) => f.intent !== intent0);
  console.log(`[T-155] vòng 1: HP địch đổi sau ${Math.round(rec[hpAt]!.t - rec[r1]!.t)} ms, nhật ký sau ${Math.round(rec[logAt]!.t - rec[r1]!.t)} ms, ý định mới sau ${Math.round(rec[intentAt]!.t - rec[r1]!.t)} ms`);
  expect(rec[hpAt]!.t - rec[r1]!.t).toBeGreaterThanOrEqual(80); // khung chạm của đòn đầu (HIT_SEC 0,14 s)
  expect(rec[logAt]!.t - rec[r1]!.t).toBeGreaterThanOrEqual(80);
  // Ý định vòng sau chỉ hiện khi sân đã diễn xong, sau mọi lần HP địch đổi.
  expect(rec[intentAt]!.busy).toBe(false);
  const lastHp = rec.reduce((m, f, i) => (i > 0 && f.foeHp[0] !== rec[i - 1]!.foeHp[0] ? i : m), r1);
  expect(intentAt).toBeGreaterThanOrEqual(lastHp);
  const hpEnd = (await page.locator('.dcb-foe-hp').textContent()) ?? '';
  expect(hpEnd).not.toBe(hp0);
  expect(rec[rec.length - 1]!.foeHp[0]).toBe(hpEnd);

  // Vòng 2: cả đội Phòng thủ; Hạt Bão Tử của địch chạm ở nhịp thứ tư (~1,9 s), sau ba nhịp phòng thủ.
  const cards0 = await page.locator('.dcb-card-hp').allTextContents();
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit3');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 3');
  await settle(page);
  await page.waitForTimeout(200);
  rec = await frames(page);
  const r2 = firstAt(rec, 0, (f) => f.round === 'Vòng 3');
  expect(rec[r2]!.cardHp).toEqual(cards0);
  const cardAt = firstAt(rec, r2, (f) => f.cardHp.join() !== cards0.join());
  expect(cardAt, 'HP thẻ pet không đổi sau đòn của địch').toBeGreaterThan(r2);
  console.log(`[T-155] vòng 2: HP thẻ pet đổi sau ${Math.round(rec[cardAt]!.t - rec[r2]!.t)} ms`);
  expect(rec[cardAt]!.t - rec[r2]!.t).toBeGreaterThanOrEqual(1200);
  expect(await page.locator('.dcb-card-hp').allTextContents()).toEqual(rec[rec.length - 1]!.cardHp);
  expectIntentSettledWhileSubmittable(rec);
});

test('sân còn diễn vòng trước: nút Chốt khóa, Enter chỉ tua cho hiện ý định thật; chốt khi băng ý định là ý định của vòng mới', async ({ page }) => {
  await seedSave(page, petSave(TRIO, TRIO.map((p) => p.uid)), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  await installRecorder(page);
  const submit = page.locator('.dcb-submit');
  const intent = page.locator('.dcb-intent');
  const intent1 = (await intent.textContent()) ?? '';
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit3');
  await expect(submit).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  expect(await busyOf(page)).toBe(true);
  // Chọn đủ lệnh vòng 2 trong lúc sân diễn vòng 1: lệnh nhận, nhưng nút Chốt vẫn khóa vì ý định vòng 2 chưa hiện.
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit3');
  await expect(page.locator('.dcb-card-cmd')).toHaveText(['Lệnh: Phòng thủ', 'Lệnh: Phòng thủ', 'Lệnh: Phòng thủ']);
  expect(await busyOf(page)).toBe(true);
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveText('Đang diễn… (Enter: tua)');
  await expect(intent).toHaveText(intent1); // băng còn là ý định đang diễn (vòng 1)
  await page.screenshot({ path: '.playwright-mcp/T-155-r1-dang-dien.png' });
  // Enter khi sân đang diễn: chỉ tua, không chốt mù.
  await page.keyboard.press('Enter');
  await expect.poll(() => busyOf(page)).toBe(false);
  await page.waitForTimeout(300);
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  await expect(submit).toBeEnabled();
  await expect(submit).toHaveText('Chốt vòng (Enter)');
  const intent2 = (await intent.textContent()) ?? '';
  expect(intent2, 'ý định vòng 2 phải khác vòng 1 để ca này có nghĩa').not.toBe(intent1);
  await page.screenshot({ path: '.playwright-mcp/T-155-r1-sau-tua.png' });
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 3');
  await settle(page);
  await page.waitForTimeout(200);
  const rec = await frames(page);
  const enabled2 = rec.filter((f) => f.round === 'Vòng 2' && f.canSubmit);
  expect(enabled2.length).toBeGreaterThan(0);
  for (const f of enabled2) expect(f.intent).toBe(intent2);
  expectIntentSettledWhileSubmittable(rec);
});

test('giữ chuột trên nút lệnh qua một mốc beat của sân: cú nhấn vẫn nhận (thanh lệnh không dựng lại)', async ({ page }) => {
  await seedSave(page, petSave(TRIO, TRIO.map((p) => p.uid)), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  for (let k = 0; k < 3; k++) await page.keyboard.press('Digit3');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  const act = page.locator('.dcb-act').first();
  await expect(act).toContainText('Đánh');
  await act.hover();
  await act.evaluate((el) => { (el as HTMLElement & { __t155?: number }).__t155 = 1; });
  const log0 = (await page.locator('.dcb-log').textContent()) ?? '';
  await page.mouse.down();
  // Chờ một mốc beat (nhật ký nối dòng) chen giữa nhấn và nhả.
  await expect.poll(async () => (await page.locator('.dcb-log').textContent()) ?? '', { intervals: [20], timeout: 3000 }).not.toBe(log0);
  expect(await busyOf(page)).toBe(true);
  await page.mouse.up();
  await expect(page.locator('.dcb-card-cmd').first()).toHaveText('Lệnh: Đánh thường');
  // Cùng một phần tử nút từ lúc nhấn tới lúc nhả.
  expect(await page.locator('.dcb-act').first().evaluate((el) => (el as HTMLElement & { __t155?: number }).__t155 ?? 0)).toBe(1);
});

test('kết quả trận chỉ hiện khi sân diễn xong cú đánh cuối, không trước', async ({ page }) => {
  await seedSave(page, petSave(TRIO, TRIO.map((p) => p.uid)), 'Lối Rễ');
  await startNamOBattle(page);
  await page.waitForTimeout(800);
  await installRecorder(page);
  await fightAll(page, 30);
  await expect(page.locator('.dcb-result-text')).toContainText('Nấm Ô');
  const rec = await frames(page);
  const shown = firstAt(rec, 0, (f) => f.result);
  const dead = firstAt(rec, 0, (f) => /^HP 0\//.test(f.foeHp[0] ?? ''));
  expect(shown).toBeGreaterThan(0);
  expect(dead, 'HP địch về 0 trên thẻ trước khi kết quả hiện').toBeGreaterThanOrEqual(0);
  expect(dead).toBeLessThanOrEqual(shown);
  expect(rec[shown]!.busy).toBe(false);
  console.log(`[T-155] kết quả hiện sau khi HP địch về 0 trên thẻ ${Math.round(rec[shown]!.t - rec[dead]!.t)} ms`);
});

// Trận hang vào bằng bản lưu v2 đặt sẵn ở phòng (cùng cách t138).
const NAM: SavedPet = { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false };
const CU: SavedPet = { uid: 'pet:cu-la-ban-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false };
const OC: SavedPet = { uid: 'pet:oc-bac-thang-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false };
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai', 'tamed:nam-o-1', 'tamed:cu-la-ban-1', 'tamed:oc-bac-thang-1'];

async function seedRoom(page: Page, roomId: string, regionName: string, cleared: string[]): Promise<void> {
  const v1 = JSON.parse(petSave([NAM, CU, OC], [NAM.uid, CU.uid, OC.uid], { regionId: roomId, flags: FLAGS })) as Record<string, unknown>;
  const v2 = {
    ...v1, version: 2, checkpointId: cleared.at(-1) ?? 'tram-giao-gioi',
    dungeons: { 'hang-re-gai': { clearedRooms: cleared, activeBrazier: null, litBraziers: [], bossDefeated: false } },
  };
  await seedSave(page, JSON.stringify(v2), regionName);
}
async function enterBattle(page: Page, anchor: string, at: { x: number; z: number }): Promise<void> {
  await walkTo(page, at, { stopWhenNearest: anchor });
  await waitNearest(page, anchor);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
}
const overlap = (a: Box, b: Box): boolean => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5;
/** Không khung nào có chữ nổi (đang hiện) đè nhật ký, thẻ ý định địch hay băng ý định; chữ nổi nằm trong màn. */
function expectNoCover(rec: Frame[]): void {
  for (const f of rec) {
    for (const c of f.co) {
      if (c.op < 0.05) continue;
      expect(c.r[1], `chữ nổi "${c.text}" tràn mép trên màn`).toBeGreaterThanOrEqual(0);
      for (const a of f.avoid) expect(overlap(c.r, a), `chữ nổi "${c.text}" ${JSON.stringify(c.r)} đè ${JSON.stringify(a)}`).toBe(false);
    }
  }
}

test('Lòng Rễ: giáp và chữ nổi theo nhịp sân; chốt vòng kế ngay thì chữ nổi mới vẫn rõ ≥ 1,2 s, không đè nhật ký và thẻ ý định boss', async ({ page }) => {
  await seedRoom(page, 'hrg-5-long-re', 'Lòng Rễ', ['hrg-1-cua-re', 'hrg-2-loi-gai', 'hrg-3-hanh-lang-gai', 'hrg-4-them-re']);
  await enterBattle(page, 'gap-hang-me-re', { x: 12, z: 12 });
  await expect(page.locator('.dcb-foe-armor')).toContainText('2/2');
  await page.waitForTimeout(800);
  await installRecorder(page);
  const order = async (): Promise<void> => {
    await page.keyboard.press('Digit1'); // Nấm Ô khắc hệ boss Đá
    await page.keyboard.press('Digit3');
    await page.keyboard.press('Digit3');
  };
  // Vòng 1.
  await order();
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect.poll(async () => page.locator('.dcb-foe-callout').count(), { intervals: [20], timeout: 5000 }).toBeGreaterThan(0);
  await page.screenshot({ path: '.playwright-mcp/T-155-chu-noi-boss.png' });
  // Chốt vòng 2 ngay: sân còn diễn vòng 1 nên nút Chốt khóa; Enter đầu tua cho hiện ý định vòng 2, Enter sau chốt.
  await order();
  await expect(page.locator('.dcb-submit')).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 3');
  await page.waitForTimeout(900);
  await page.screenshot({ path: '.playwright-mcp/T-155-chu-noi-vong-2.png' });
  await settle(page);
  await page.waitForTimeout(2200);
  const rec = await frames(page);

  const r1 = firstAt(rec, 0, (f) => f.round === 'Vòng 2');
  expect(rec[r1]!.armor).toContain('2/2'); // lúc chốt giáp chưa mất
  expect(rec[r1]!.co).toEqual([]); // chữ nổi chưa hiện trước khi đòn chạm
  const armorAt = firstAt(rec, r1, (f) => !f.armor.includes('2/2'));
  const coAt = firstAt(rec, r1, (f) => f.co.length > 0);
  console.log(`[T-155] boss vòng 1: chữ nổi sau ${Math.round(rec[coAt]!.t - rec[r1]!.t)} ms, giáp đổi sau ${Math.round(rec[armorAt]!.t - rec[r1]!.t)} ms`);
  expect(rec[coAt]!.t - rec[r1]!.t).toBeGreaterThanOrEqual(80);
  expect(rec[armorAt]!.t - rec[r1]!.t).toBeGreaterThanOrEqual(80);

  // Mỗi lần hiện là một phần tử mới: "Khắc hệ!" của vòng 1 và vòng 2 là hai phần tử.
  const byId = new Map<number, { text: string; ts: number[]; read: number[] }>();
  for (const f of rec) {
    for (const c of f.co) {
      const e = byId.get(c.id) ?? { text: c.text, ts: [], read: [] };
      e.ts.push(f.t);
      if (c.op >= 0.9) e.read.push(f.t);
      byId.set(c.id, e);
    }
  }
  const khac = [...byId.values()].filter((e) => e.text === 'Khắc hệ!');
  console.log(`[T-155] chữ nổi: ${[...byId.values()].map((e) => `${e.text} rõ ${e.read.length ? Math.round(e.read[e.read.length - 1]! - e.read[0]!) : 0} ms`).join(' | ')}`);
  expect(khac.length).toBeGreaterThanOrEqual(2);
  // Chữ nổi sau cùng của mỗi loại (không bị thay) rõ nét ≥ 1,2 s.
  for (const text of new Set([...byId.values()].map((e) => e.text))) {
    const last = [...byId.values()].filter((e) => e.text === text).at(-1)!;
    expect(last.read.length, `"${text}" không lúc nào rõ nét`).toBeGreaterThan(0);
    expect(last.read[last.read.length - 1]! - last.read[0]!, `"${text}" rõ quá ngắn`).toBeGreaterThanOrEqual(1200);
  }
  // Chữ "Khắc hệ!" liền mạch từ lúc hiện tới khi hết, kể cả khi vòng 2 nảy lại.
  const readT = rec.filter((f) => f.co.some((c) => c.text === 'Khắc hệ!' && c.op >= 0.9)).map((f) => f.t);
  let run = 0;
  let best = 0;
  for (let i = 1; i < readT.length; i++) {
    run = readT[i]! - readT[i - 1]! <= 300 ? run + readT[i]! - readT[i - 1]! : 0;
    best = Math.max(best, run);
  }
  expect(best).toBeGreaterThanOrEqual(1200);
  expectNoCover(rec);
  expectIntentSettledWhileSubmittable(rec);
});

test('Hành Lang Gai: chữ nổi trên thẻ địch không đè nhật ký và thẻ ý định', async ({ page }) => {
  await seedRoom(page, 'hrg-3-hanh-lang-gai', 'Hành Lang Gai', ['hrg-1-cua-re', 'hrg-2-loi-gai']);
  await enterBattle(page, 'gap-hang-hanh-lang', { x: 8, z: 17 });
  await expect(page.locator('.dcb-foe')).toHaveCount(3);
  await page.waitForTimeout(800);
  await installRecorder(page);
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Digit1');
  await page.locator('.dcb-foe[data-slot="2"]').click();
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-submit')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect.poll(async () => page.locator('.dcb-foe-callout').count(), { intervals: [20], timeout: 5000 }).toBeGreaterThan(0);
  await page.waitForTimeout(200);
  await page.screenshot({ path: '.playwright-mcp/T-155-chu-noi-ba-dich.png' });
  await settle(page);
  const rec = await frames(page);
  expect(rec.some((f) => f.co.length > 0)).toBe(true);
  expectNoCover(rec);
});
