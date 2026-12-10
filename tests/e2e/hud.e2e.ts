import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOI_RE, gotoLoiRe, hud, startGame, waitNearest, walkTo } from './helpers';

// T-034: HUD không tràn chữ và nằm trong viewport ở 1280x720 và 1920x1080.
async function expectHudFits(page: Page, label: string): Promise<void> {
  const vp = page.viewportSize()!;
  const h = hud(page);
  for (const [name, loc] of [['region', h.region], ['seeds', h.seeds], ['hint', h.hint]] as const) {
    if (await loc.isHidden()) continue;
    const m = await loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { sw: el.scrollWidth, cw: el.clientWidth, left: r.left, top: r.top, right: r.right, bottom: r.bottom, text: el.textContent };
    });
    expect(m.text, `${label}/${name} rỗng`).toBeTruthy();
    expect(m.sw, `${label}/${name} tràn ngang (${m.text})`).toBeLessThanOrEqual(m.cw);
    expect(m.left, `${label}/${name} lệch trái`).toBeGreaterThanOrEqual(0);
    expect(m.top, `${label}/${name} lệch trên`).toBeGreaterThanOrEqual(0);
    expect(m.right, `${label}/${name} lệch phải`).toBeLessThanOrEqual(vp.width);
    expect(m.bottom, `${label}/${name} lệch dưới`).toBeLessThanOrEqual(vp.height);
  }
}

for (const vp of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`HUD ${vp.width}x${vp.height}: tên vùng, gợi ý, Hạt Mưa không tràn`, async ({ page }, info) => {
    await page.setViewportSize(vp);
    await startGame(page);
    await expect(hud(page).seeds).toHaveText(/Hạt Mưa/);
    await expectHudFits(page, 'Trạm');
    await page.screenshot({ path: info.outputPath(`hud-${vp.width}-tram.png`) });

    await gotoLoiRe(page);
    await expect(hud(page).region).toHaveText('Lối Rễ');
    await expectHudFits(page, 'Lối Rễ spawn');

    // Gợi ý "E · Xem dấu" hiện ở dấu 1.
    await walkTo(page, LOI_RE.clue1, { stopWhenNearest: 'rain-trail-01' });
    await waitNearest(page, 'rain-trail-01');
    await expect(hud(page).hint).toBeVisible();
    await expectHudFits(page, 'Lối Rễ dấu 1');
    await page.keyboard.press('KeyE');
    await expect(hud(page).seeds).toHaveText('Hạt Mưa × 1');
    await expectHudFits(page, 'Lối Rễ sau dấu 1');
    await page.screenshot({ path: info.outputPath(`hud-${vp.width}-loi-re.png`) });
  });
}
