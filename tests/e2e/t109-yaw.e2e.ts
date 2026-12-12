import { expect, test } from '@playwright/test';
import { probe, startGame } from './helpers';

// T-109: camera yaw 45°. Phím theo màn hình, hướng thế giới xoay 45°:
// W (lên màn) = (-x, -z), D (phải màn) = (+x, -z), W+D = thẳng -z, S+A = thẳng +z. Đi chéo giữ tốc độ chuẩn hóa 5 m/s.
const HERO_SPEED = 5;

async function hold(page: import('@playwright/test').Page, keys: string[], ms: number): Promise<{ dx: number; dz: number }> {
  const a = (await probe(page)).hero;
  for (const k of keys) await page.keyboard.down(k);
  const t0 = Date.now();
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
  const dt = (Date.now() - t0) / 1000;
  await page.waitForTimeout(100);
  const b = (await probe(page)).hero;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  expect(Math.hypot(dx, dz), `${keys.join('+')} đi quá ngắn`).toBeGreaterThan(0.5 * HERO_SPEED * dt * 0.6);
  expect(Math.hypot(dx, dz), `${keys.join('+')} nhanh hơn chuẩn hóa`).toBeLessThan(HERO_SPEED * (dt + 0.15) + 0.05);
  return { dx, dz };
}

test('giữ W: nhân vật đi lên trên màn hình (thế giới -x, -z đều nhau); D sang phải màn (+x, -z); W+D thẳng -z', async ({ page }) => {
  await startGame(page); // Trạm Giao Giới, spawn (15, 24): còn rộng để đi các hướng
  const up = await hold(page, ['KeyW'], 500);
  expect(up.dx).toBeLessThan(-0.5);
  expect(up.dz).toBeLessThan(-0.5);
  expect(Math.abs(up.dx - up.dz)).toBeLessThan(0.2 * Math.hypot(up.dx, up.dz)); // |dx| ~ |dz|: đúng 45°
  // Tọa độ màn (phải, lên) = (dx*cos45 - dz*sin45, -dx*sin45 - dz*cos45): W là thuần "lên", không lệch phải.
  const sx = (up.dx - up.dz) * Math.SQRT1_2;
  const sy = -(up.dx + up.dz) * Math.SQRT1_2;
  expect(sy).toBeGreaterThan(0.5);
  expect(Math.abs(sx)).toBeLessThan(0.1 * sy);

  const down = await hold(page, ['KeyS'], 500); // trả về chỗ cũ
  expect(down.dx).toBeGreaterThan(0.5);
  expect(down.dz).toBeGreaterThan(0.5);

  const right = await hold(page, ['KeyD'], 400);
  expect(right.dx).toBeGreaterThan(0.4);
  expect(right.dz).toBeLessThan(-0.4);
  expect(Math.abs(right.dx + right.dz)).toBeLessThan(0.2 * Math.hypot(right.dx, right.dz));
  await hold(page, ['KeyA'], 400);

  // Đi chéo theo màn (W+D): thẳng -z, tốc độ không nhanh hơn một phím.
  const diag = await hold(page, ['KeyW', 'KeyD'], 600);
  expect(diag.dz).toBeLessThan(-1);
  expect(Math.abs(diag.dx)).toBeLessThan(0.1 * Math.abs(diag.dz));
  await hold(page, ['KeyS', 'KeyA'], 600);
});

test('phím mũi tên đi giống WASD theo màn hình', async ({ page }) => {
  await startGame(page);
  const up = await hold(page, ['ArrowUp'], 400);
  expect(up.dx).toBeLessThan(-0.4);
  expect(up.dz).toBeLessThan(-0.4);
  await hold(page, ['ArrowDown'], 400);
  const right = await hold(page, ['ArrowRight'], 300);
  expect(right.dx).toBeGreaterThan(0.3);
  expect(right.dz).toBeLessThan(-0.3);
});
