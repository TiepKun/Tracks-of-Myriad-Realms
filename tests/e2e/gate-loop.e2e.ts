import { expect, test } from '@playwright/test';
import { LOI_RE, TRAM, hud, probe, startGame, talkToDiep, waitNearest, walkTo } from './helpers';

// T-016 / T-034: qua lại cổng 5 lần, renderer.info cùng vùng không tăng giữa lần 1 và lần 5.
test('qua lại cổng Trạm <-> Lối Rễ 5 lần: geometries/textures không tăng', async ({ page }) => {
  await startGame(page);
  await talkToDiep(page);
  const inTram: { geometries: number; textures: number; programs: number }[] = [];
  const inLoiRe: typeof inTram = [];

  for (let i = 0; i < 5; i++) {
    await walkTo(page, TRAM.gate, { stopWhenNearest: 'cong-loi-re' });
    await waitNearest(page, 'cong-loi-re');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Lối Rễ');
    await page.waitForTimeout(200);
    const a = await probe(page);
    expect(a.regionId).toBe('loi-re');
    inLoiRe.push(a.rendererInfo);

    await walkTo(page, LOI_RE.gateToTram, { stopWhenNearest: 'cong-tram' });
    await waitNearest(page, 'cong-tram');
    await page.keyboard.press('KeyE');
    await expect(hud(page).region).toHaveText('Trạm Giao Giới');
    await page.waitForTimeout(200);
    const b = await probe(page);
    expect(b.regionId).toBe('tram-giao-gioi');
    inTram.push(b.rendererInfo);
  }

  for (const [name, arr] of [['Lối Rễ', inLoiRe], ['Trạm', inTram]] as const) {
    expect(arr[4]!.geometries, `${name} geometries lần 5 > lần 1: ${JSON.stringify(arr)}`).toBeLessThanOrEqual(arr[0]!.geometries);
    expect(arr[4]!.textures, `${name} textures lần 5 > lần 1: ${JSON.stringify(arr)}`).toBeLessThanOrEqual(arr[0]!.textures);
    expect(arr[4]!.programs, `${name} programs`).toBeLessThanOrEqual(arr[0]!.programs);
  }
});
