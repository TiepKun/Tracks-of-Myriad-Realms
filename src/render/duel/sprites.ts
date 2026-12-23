import petsUrl from '../../assets/duel/pets.json?url';
import type { EnemyVariant } from '../../core/data/types';

// T-159. Pet trận 1v1: mỗi con là các mảnh véc-tơ (sinh bởi scripts/duel/gen-art.mjs), vẽ ra ảnh một lần theo cỡ màn rồi
// ghép bằng phép xoay quanh khớp mỗi khung hình.

interface PartData { n: string; o: [number, number]; b: [number, number, number, number]; s: string }
interface RigData { defs: string; parts: PartData[] }

export type Facing = 'sau' | 'truoc';
/** Phép biến đổi của một mảnh: góc (độ), dời, co giãn quanh khớp. */
export type PartPose = readonly [rot: number, dx?: number, dy?: number, sx?: number, sy?: number];
export type Pose = Readonly<Record<string, PartPose>>;

interface Part { n: string; o: [number, number]; b: [number, number, number, number]; img: HTMLCanvasElement; white: HTMLCanvasElement }

let rigs: Promise<Record<string, RigData>> | null = null;
const loadRigs = (): Promise<Record<string, RigData>> =>
  (rigs ??= fetch(petsUrl).then((r) => {
    if (!r.ok) throw new Error(`Không tải được ảnh pet trận 1v1 (${r.status}).`);
    return r.json() as Promise<Record<string, RigData>>;
  }).catch((e: unknown) => {
    rigs = null; // lần vào trận sau được thử lại
    throw e;
  }));

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d') as CanvasRenderingContext2D];
}

/** Gai hồng mọc trên bản Nhiễm Gai: [mảnh, x, y, góc, cỡ] theo tọa độ thiết kế của pet. */
const THORNS: Readonly<Record<string, ReadonlyArray<readonly [string, number, number, number, number]>>> = {
  'nam-o': [['cap', 330, 190, -34, 1.5], ['cap', 520, 90, -4, 1.9], ['cap', 730, 190, 32, 1.5], ['face', 560, 590, 24, 0.8]],
  'bo-den': [['sr', 800, 250, 38, 1.4], ['sr', 860, 330, 62, 1.1], ['sl', 330, 260, -30, 1.3], ['tail', 790, 420, 78, 1]],
  'cu-la-ban': [['head', 420, 160, -8, 1.2], ['body', 640, 560, 66, 1.1]],
  'oc-bac-thang': [['shell', 760, 330, 30, 1.4], ['shell', 860, 500, 58, 1.2]],
};

function drawThorn(x: CanvasRenderingContext2D, px: number, py: number, rot: number, s: number): void {
  x.save();
  x.translate(px, py);
  x.rotate((rot * Math.PI) / 180);
  x.scale(s, s);
  x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(-26, 14); x.lineTo(-4, -96); x.lineTo(24, 12); x.closePath();
  x.fillStyle = '#ff5fa2'; x.fill();
  x.beginPath();
  x.moveTo(4, 13); x.lineTo(-4, -96); x.lineTo(24, 12); x.closePath();
  x.fillStyle = '#c22a78'; x.fill();
  x.beginPath();
  x.moveTo(-26, 14); x.lineTo(-4, -96); x.lineTo(24, 12); x.closePath();
  x.strokeStyle = '#3a0d2c'; x.lineWidth = 5; x.stroke();
  x.restore();
}

async function rasterPart(p: PartData, defs: string, k: number, speciesId: string, variant: EnemyVariant): Promise<Part> {
  const thorny = variant === 'nhiem-gai' && Object.hasOwn(THORNS, speciesId); // Lõi Gai vốn đã là gai, không nhuộm thêm
  const pad = thorny ? 110 : 0; // chỗ cho gai mọc ra ngoài khung mảnh
  const b: Part['b'] = [p.b[0] - pad, p.b[1] - pad, p.b[2] + pad * 2, p.b[3] + pad * 2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.join(' ')}" width="${b[2] * k}" height="${b[3] * k}"><defs>${defs}</defs>${p.s}</svg>`;
  const im = new Image();
  im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await im.decode();
  const [img, x] = canvas(b[2] * k, b[3] * k);
  x.drawImage(im, 0, 0, img.width, img.height);
  if (thorny && p.n !== 'glow') {
    // Ngả tím: nhân màu trên phần đã có hình rồi cắt lại theo hình gốc.
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = '#c08ad6';
    x.fillRect(0, 0, img.width, img.height);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(im, 0, 0, img.width, img.height);
    x.globalCompositeOperation = 'source-over';
    x.setTransform(k, 0, 0, k, -b[0] * k, -b[1] * k);
    for (const [part, tx, ty, rot, s] of THORNS[speciesId] ?? []) if (part === p.n) drawThorn(x, tx, ty, rot, s);
  }
  const [white, w] = canvas(img.width, img.height);
  w.drawImage(img, 0, 0);
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = '#fffaf0';
  w.fillRect(0, 0, white.width, white.height);
  return { n: p.n, o: p.o, b, img, white };
}

export interface DrawOpts {
  x: number; y: number; scale: number;
  sx?: number; sy?: number; rot?: number; alpha?: number;
  /** 0..1: phủ trắng khi trúng đòn. */
  flash?: number;
}

export class PetSprite {
  private constructor(private readonly parts: readonly Part[]) {}

  /** `res`: số điểm ảnh cho một đơn vị thiết kế của pet khi vẽ to nhất. */
  static async load(speciesId: string, facing: Facing, variant: EnemyVariant, res: number): Promise<PetSprite> {
    const data = (await loadRigs())[`${speciesId}/${facing}`];
    if (!data) throw new Error(`Chưa có hình ${facing} của "${speciesId}".`);
    return new PetSprite(await Promise.all(data.parts.map((p) => rasterPart(p, data.defs, res, speciesId, variant))));
  }

  draw(x: CanvasRenderingContext2D, pose: Pose, o: DrawOpts): void {
    x.save();
    x.translate(o.x, o.y);
    x.rotate(((o.rot ?? 0) * Math.PI) / 180);
    x.scale(o.scale * (o.sx ?? 1), o.scale * (o.sy ?? 1));
    x.translate(-GROUND[0], -GROUND[1]);
    const base = x.getTransform();
    const alpha = o.alpha ?? 1;
    for (const p of this.parts) {
      const [rot, dx = 0, dy = 0, sx = 1, sy = 1] = pose[p.n] ?? [0];
      x.setTransform(base);
      x.translate(dx + p.o[0], dy + p.o[1]);
      x.rotate((rot * Math.PI) / 180);
      x.scale(sx, sy);
      x.translate(-p.o[0], -p.o[1]);
      const flash = p.n === 'glow' ? 0 : (o.flash ?? 0);
      if (flash < 1) {
        x.globalAlpha = alpha;
        x.drawImage(p.img, ...p.b);
      }
      if (flash > 0) {
        x.globalAlpha = alpha * flash;
        x.drawImage(p.white, ...p.b);
      }
    }
    x.restore();
  }
}

/** Điểm chân đất trong tọa độ thiết kế 1000x1000 của mọi pet. */
export const GROUND = [500, 915] as const;
