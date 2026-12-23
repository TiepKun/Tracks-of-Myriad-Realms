import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SAVE_KEY, hud, probe, walkClue1ToClue2, walkClue2ToEncounter, walkToClue1 } from './helpers';

// T-041 / T-042: màn trận và màn thuần hóa trên bản production. Bản lưu được cấy trước khi tải trang
// vì người chơi chưa nhận Bọ Đèn ở Diệp (T-040): đã chọn hero, đang ở Lối Rễ, ô trái là Bọ Đèn mượn.

const PET = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
const TRIO = [
  PET,
  { uid: 'pet:nam-o-1', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false },
  { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 30, bond: 0, isLoan: false },
];
const save = (pendingTaming: unknown = null, pets: typeof TRIO = [PET]): string =>
  JSON.stringify({
    version: 1, savedAt: '2026-12-11T00:00:00.000Z',
    hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re', checkpointId: 'tram-giao-gioi',
    inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 },
    pets, party: [pets[0]!.uid, pets[1]?.uid ?? null, pets[2]?.uid ?? null], followerUid: null, followerVisible: false,
    quest: { completedSteps: [], openedRoutes: [] }, claimedRewardIds: [], traces: [], pendingTaming, flags: ['nhan-bo-den'],
  });

/** Cấy bản lưu một lần (lần tải sau, kể cả reload, giữ bản lưu do game ghi). */
async function seed(page: Page, pendingTaming: unknown = null, pets: typeof TRIO = [PET]): Promise<void> {
  await page.addInitScript(([k, v]) => {
    if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string);
  }, [SAVE_KEY, save(pendingTaming, pets)]);
  await page.goto('/?e2e=1&tran=cu');
  await expect(hud(page).region).toHaveText('Lối Rễ');
}

const screenOf = async (page: Page): Promise<string> => ((await probe(page)) as unknown as { screen: string }).screen;
const expectScreen = (page: Page, s: string) => expect.poll(() => screenOf(page), { timeout: 8000 }).toBe(s);

async function walkToEncounter(page: Page): Promise<void> {
  await walkToClue1(page);
  await walkClue1ToClue2(page);
  await walkClue2ToEncounter(page);
}

async function startBattle(page: Page): Promise<void> {
  await walkToEncounter(page);
  await page.keyboard.press('KeyE');
  await expectScreen(page, 'tran');
}

/** Đánh tới khi kết quả hiện; trả số vòng đã chốt. Ưu tiên Kỹ năng khi còn dùng được, không thì Đánh thường. */
async function fightToEnd(page: Page): Promise<number> {
  let rounds = 0;
  for (; rounds < 20; rounds++) {
    if (await page.locator('.dcb-result').isVisible()) break;
    const label = await page.locator('.dcb-round').textContent();
    const skillDim = await page.locator('.dcb-act.is-dim').count();
    await page.keyboard.press(skillDim ? 'Digit1' : 'Digit2');
    await expect(page.locator('.dcb-submit')).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await page.locator('.dcb-result').isVisible()) || (await page.locator('.dcb-round').textContent()) !== label, { timeout: 8000 })
      .toBe(true);
  }
  await expect(page.locator('.dcb-result')).toBeVisible();
  return rounds;
}

test('(a) đánh hết trận Nấm Ô bằng phím, thuần hóa sai rồi đúng, tải lại không còn màn thuần hóa', async ({ page }) => {
  await seed(page);
  await startBattle(page);
  await expect(page.locator('.dcb-intent')).toContainText('Xòe Tán');
  await expect(page.locator('.dcb-card')).toHaveCount(3);
  await expect((await probe(page)).uiBlocking).toBe(true);

  // Kỹ năng mờ khi Tập trung 0, bấm 2 hiện lý do và không chốt được.
  await expect(page.locator('.dcb-act.is-dim')).toContainText('Cần Tập trung');
  await page.keyboard.press('Digit2');
  await expect(page.locator('.dcb-note')).toContainText('Tập trung');
  await expect(page.locator('.dcb-submit')).toBeDisabled();
  await page.screenshot({ path: '.playwright-mcp/t041-tran.png' });

  await fightToEnd(page);
  await expect(page.locator('.dcb-result-text')).toContainText('Nấm Ô');
  await expect(page.locator('.dcb-log')).toContainText('gây');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');

  await expect(page.locator('.dct-signal')).toContainText('Tán rũ xuống');
  await expect(page.locator('.dct-act')).toHaveCount(3);
  await page.screenshot({ path: '.playwright-mcp/t042-thuan-hoa.png' });
  await page.keyboard.press('Digit2'); // Đưa quả ngọt: sai
  await expect(page.locator('.dct-feedback.is-bad')).toContainText('Nấm Ô lùi vào vùng khô');
  expect(await screenOf(page)).toBe('thuan-hoa');
  await page.keyboard.press('Digit1'); // Che bằng lá: đúng
  await expect(page.locator('.dct-feedback.is-good')).toContainText('Tán Nấm Ô khẽ nâng lên');
  await expect(page.locator('.dct-success')).toContainText('bước đến bên bạn');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  expect((await probe(page)).uiBlocking).toBe(false);

  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  expect(await screenOf(page)).toBe('kham-pha');
  await walkToEncounter(page);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.dc-toast')).toContainText('đã thuần hóa');
  expect(await screenOf(page)).toBe('kham-pha');
});

test('(b) thắng rồi tải lại ở màn thuần hóa vẫn ở màn thuần hóa', async ({ page }) => {
  await seed(page);
  await startBattle(page);
  await fightToEnd(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  await expectScreen(page, 'thuan-hoa');
  await expect(page.locator('.dct-signal')).toBeVisible();
  expect((await probe(page)).uiBlocking).toBe(true);
});

test('(c) Rời cuộc gặp: về khám phá, tải lại không còn màn thuần hóa', async ({ page }) => {
  await seed(page, { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 });
  await expectScreen(page, 'thuan-hoa');
  // Esc lần đầu chỉ hỏi xác nhận, chưa rời (T-056).
  await page.keyboard.press('Escape');
  await expect(page.locator('.dct-confirm')).toContainText('Rời đi? Nấm Ô sẽ trở lại hoang dã, lần sau phải đánh lại.');
  expect(await screenOf(page)).toBe('thuan-hoa');
  // Esc lần hai hủy: quay lại các hành động thuần hóa.
  await page.keyboard.press('Escape');
  await expect(page.locator('.dct-confirm')).toHaveCount(0);
  await expect(page.locator('.dct-act')).toHaveCount(3);
  expect(await screenOf(page)).toBe('thuan-hoa');
  // Nút Ở lại cũng hủy.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Ở lại/ }).click();
  await expect(page.locator('.dct-confirm')).toHaveCount(0);
  expect(await screenOf(page)).toBe('thuan-hoa');
  // Esc rồi Enter: rời thật.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await expectScreen(page, 'kham-pha');
  expect((await probe(page)).uiBlocking).toBe(false);
  await page.reload();
  await expect(hud(page).region).toHaveText('Lối Rễ');
  expect(await screenOf(page)).toBe('kham-pha');
});

test('(c2) nút Rời cuộc gặp rồi nút Rời đi cũng rời', async ({ page }) => {
  await seed(page, { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 });
  await expectScreen(page, 'thuan-hoa');
  await page.getByRole('button', { name: /^Rời cuộc gặp/ }).click();
  await expect(page.locator('.dct-confirm')).toBeVisible();
  await page.getByRole('button', { name: /^Rời đi/ }).click();
  await expectScreen(page, 'kham-pha');
});

test('(d) màn trận và thuần hóa không tràn chữ ở 1280x720 và 1920x1080', async ({ page }) => {
  await seed(page);
  await startBattle(page);
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-log')).toContainText('Vòng 1');
  await page.keyboard.press('Digit4'); // chế độ chọn ô đổi chỗ: thanh lệnh dài nhất
  const bad = (root: string) => page.evaluate((sel) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(`${sel}, ${sel} *`)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const inLog = !!el.closest('.dcb-log') && !el.classList.contains('dcb-log');
      const name = `${el.className || el.tagName}`;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`ngang ${name}`);
      if (!inLog && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)) out.push(`ngoài khung ${name}`);
      const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
      if (hasText && parseFloat(getComputedStyle(el).fontSize) < 14) out.push(`chữ nhỏ ${name}`);
    }
    return out;
  }, root);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1280, 720]] as const) {
    await page.setViewportSize({ width: w, height: h });
    expect(await bad('.dc-battle'), `${w}x${h}`).toEqual([]);
    if (w === 1920) await page.screenshot({ path: '.playwright-mcp/t041-tran-1920.png' });
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Digit3');
  await fightToEnd(page);
  await page.keyboard.press('Enter');
  await expectScreen(page, 'thuan-hoa');
  await page.keyboard.press('Digit2');
  await expect(page.locator('.dct-feedback')).toBeVisible();
  for (const [w, h] of [[1280, 720], [1920, 1080]] as const) {
    await page.setViewportSize({ width: w, height: h });
    expect(await bad('.dc-taming'), `thuần hóa ${w}x${h}`).toEqual([]);
  }
});

test('(e) T-052: giữa màn trống cho cảnh 3D, xem trước đổi chỗ, nhãn Xòe Tán, nhật ký thu gọn', async ({ page }) => {
  await seed(page, null, TRIO);
  await startBattle(page);
  await expect(page.locator('.dcb-effect')).toHaveCount(0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Digit3'); // cả đội phòng thủ
  await page.keyboard.press('Enter');
  await expect(page.locator('.dcb-round')).toHaveText('Vòng 2');
  await expect(page.locator('.dcb-effect')).toHaveText('Sát thương của bạn ×0,5 vòng này');
  await expect(page.locator('.dcb-log-line, .dcb-log-round')).toHaveCount(4);

  // Chọn Đổi chỗ rồi ô đích: thẻ khởi xướng mất lượt, hiện vị trí cuối, chưa chốt.
  await page.keyboard.press('Digit4');
  await page.keyboard.press('Digit2');
  await expect(page.locator('.dcb-preview')).toHaveText('Sau đổi: Trái Nấm Ô · Giữa Bọ Đèn · Phải Ốc Bậc Thang');
  await expect(page.locator('.dcb-card.is-swap .dcb-card-cmd').first()).toContainText('Mất lượt · đổi với Nấm Ô');
  await expect(page.locator('.dcb-card.is-target .dcb-card-mark')).toHaveText('Bị nhắm');

  for (const [w, h, shot] of [[1280, 720, 't052-tran-1280'], [1920, 1080, 't052-tran-1920']] as const) {
    await page.setViewportSize({ width: w, height: h });
    const tag = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x!, y!); return e ? `${e.tagName}.${e.className}` : null; }, [w / 2, h * 0.42]);
    expect(tag, `${w}x${h}`).toBe('CANVAS.');
    await page.screenshot({ path: `.playwright-mcp/${shot}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // L mở rộng nhật ký, Esc/Tab vẫn hoạt động.
  await page.keyboard.press('KeyL');
  await expect(page.locator('.dcb-log.is-open')).toBeVisible();
  await page.keyboard.press('KeyL');
  await expect(page.locator('.dcb-log.is-open')).toHaveCount(0);
});
