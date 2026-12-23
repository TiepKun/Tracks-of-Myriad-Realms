// T-159. Sinh ảnh trận 1v1 từ bản vẽ véc-tơ trong ./nguon (T-157 vòng 2, phương án A · Nắng vàng).
// Chạy: node scripts/duel/gen-art.mjs [pet|nen]   (cần Playwright; CHROMIUM=<đường dẫn> nếu dùng trình duyệt có sẵn)
// Kết quả trong src/assets/duel/:
//   pets.json            các mảnh khớp của từng pet (SVG + khung bao + tâm xoay), game tự vẽ ra ảnh theo cỡ màn
//   mat-<loài>.webp      chân dung cho bảng đội
//   <cảnh>-<lớp>.webp    năm lớp nền, khung thiết kế 1400x790
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../src/assets/duel');
mkdirSync(out, { recursive: true });
const what = process.argv[2] ?? 'tat-ca';
const src = (f) => readFileSync(join(here, 'nguon', f), 'utf8');

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');
for (const f of ['draw.js', 'pets.js', 'pets2.js', 'bg.js']) await page.addScriptTag({ content: src(f) });

const save = (name, dataUrl) => {
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
  writeFileSync(join(out, name), buf);
  console.log(name, Math.round(buf.length / 1024), 'KB');
};

if (what !== 'nen') {
  const pets = await page.evaluate(async () => {
    const VB = [-150, -120, 1300, 1150];
    const GLOW = /<circle [^>]*class="glow"\/>/;
    const load = (svg) => new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
    const wrap = (defs, body, vb, w, h) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
    // Khung bao thật (điểm ảnh có màu), nới 6 đơn vị.
    const bounds = async (defs, s) => {
      const k = 0.5, pad = 300, vb = [VB[0] - pad, VB[1] - pad, VB[2] + pad * 2, VB[3] + pad * 2];
      const c = new OffscreenCanvas(vb[2] * k, vb[3] * k), x = c.getContext('2d');
      x.drawImage(await load(wrap(defs, s, vb, c.width, c.height)), 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let a = c.width, b = c.height, e = 0, f = 0;
      for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 2) {
        a = Math.min(a, i); e = Math.max(e, i); b = Math.min(b, j); f = Math.max(f, j);
      }
      const l = Math.floor(a / k + vb[0]) - 6, t = Math.floor(b / k + vb[1]) - 6;
      return [l, t, Math.ceil((e + 1) / k + vb[0]) + 6 - l, Math.ceil((f + 1) / k + vb[1]) + 6 - t];
    };
    // Quầng đèn và kim la bàn chuyển động riêng nên tách khỏi mảnh mẹ.
    const split = (id, p) => {
      if (p.n === 'needle' && id === 'cu') {
        const i = p.s.indexOf('<g class="spin">');
        return [{ n: 'vanh', o: p.o, s: p.s.slice(0, i) + '</g>' }, { n: 'kim', o: p.o, s: `<g transform="translate(${p.o})">${p.s.slice(i)}` }];
      }
      if (p.n === 'lamp') {
        const g = p.s.match(GLOW)[0];
        return [{ n: 'glow', o: p.o, s: p.s.replace(/<path[\s\S]*/, '').replace(GLOW, '').match(/^(<g [^>]*>)?/)[0] + g + (p.s.startsWith('<g ') ? '</g>' : '') }, { ...p, s: p.s.replace(GLOW, '') }];
      }
      return [p];
    };
    const VIEWS = { cu: 'cu-la-ban/sau', cuF: 'cu-la-ban/truoc', nam: 'nam-o/sau', namF: 'nam-o/truoc', boB: 'bo-den/sau', bo: 'bo-den/truoc', ocB: 'oc-bac-thang/sau', ocF: 'oc-bac-thang/truoc', loiF: 'loi-gai/truoc', bossF: 'me-re-nguoc/truoc' };
    const res = {};
    for (const [id, key] of Object.entries(VIEWS)) {
      const p = PET[id], defs = p.defs ?? '';
      const parts = [];
      for (const q of p.parts.flatMap((v) => split(id, v))) parts.push({ n: q.n, o: q.o, b: await bounds(defs, q.s), s: q.s });
      res[key] = { defs, parts };
    }
    return res;
  });
  writeFileSync(join(out, 'pets.json'), JSON.stringify(pets));
  for (const [k, v] of Object.entries(pets)) console.log(k, v.parts.map((p) => `${p.n}[${p.b}]`).join(' '));
  const faces = { 'cu-la-ban': ['cuF', 200, 130, 470], 'nam-o': ['namF', 170, 210, 640], 'bo-den': ['bo', 150, 300, 440], 'oc-bac-thang': ['ocF', 60, 380, 460] };
  for (const [sp, [id, x, y, s]] of Object.entries(faces)) {
    save(`mat-${sp}.webp`, await page.evaluate(async ([id, x, y, s]) => {
      const i = new Image();
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(petSvg(id, 'width="160" height="160"').replace(/viewBox="[^"]*"/, `viewBox="${x} ${y} ${s} ${s}"`));
      await i.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      c.getContext('2d').drawImage(i, 0, 0);
      return c.toDataURL('image/webp', 0.9);
    }, [id, x, y, s]));
  }
}

if (what !== 'pet') {
  for (const [scene, pal] of [['ngoai', 'A'], ['hang', 'hang']]) {
    const layers = await page.evaluate((pal) => {
      const w = paintWorld(PAL[pal], 1.5), r = {};
      for (const n of ['sky', 'mid', 'floor', 'side', 'near']) r[n] = w[n].toDataURL('image/webp', 0.86);
      return r;
    }, pal);
    for (const [n, d] of Object.entries(layers)) save(`${scene}-${n}.webp`, d);
  }
}
await browser.close();
