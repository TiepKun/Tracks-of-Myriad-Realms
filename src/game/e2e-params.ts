import { isOutfitId } from '../core/data/outfits';
import type { OutfitId } from '../core/data/outfits';
import type { HeroBody } from '../core/state/types';

// T-130 G5. Tham số URL chỉ dành cho e2e: hàm thuần nhận chuỗi search. Chỉ có hiệu lực khi `e2e=1`; bản thường
// (không có `e2e=1`) bỏ qua mọi thứ. Giá trị đến từ URL nên không tin: fx kiểm bằng `isFx` do bên gọi cấp (bảng VFX tra
// bằng khóa riêng), các giá trị khác đối chiếu danh sách cố định.

/** T-152. Ép nhịp nhân vật (đi tại chỗ để chụp từng khung): đi, chạy hoặc đứng yên. */
export type HeroGaitParam = 'di' | 'chay' | 'idle';

export type HeroAct = 'danh' | 'bi-danh' | 'guc';

export interface E2eParams {
  seed: number | null;
  still: boolean;
  hero: HeroBody | null;
  outfit: OutfitId | null;
  fx: string | null;
  heroAct: HeroAct | null;
  heroGait: HeroGaitParam | null;
  /** T-152. Ghim khung nhịp (0..99) cho nhân vật và pet đi theo. */
  gaitFrame: number | null;
  /** T-152. Ẩn nhân vật để chụp riêng pet đi theo, không bị người che. */
  hideHero: boolean;
  /** T-156. Góc nhìn trận đang thử. */
  goc: 'A' | 'B' | 'C' | null;
}

const NONE: E2eParams = { seed: null, still: false, hero: null, outfit: null, fx: null, heroAct: null, heroGait: null, gaitFrame: null, hideHero: false, goc: null };

export function parseE2eParams(search: string, isFx: (id: string) => boolean): E2eParams {
  const q = new URLSearchParams(search);
  if (q.get('e2e') !== '1') return { ...NONE };
  const seedRaw = q.get('seed');
  const hero = q.get('hero');
  const outfit = q.get('outfit');
  const fx = q.get('fx');
  const act = q.get('heroAct');
  const gait = q.get('heroGait');
  const gf = q.get('gaitFrame');
  const goc = q.get('goc');
  return {
    seed: seedRaw !== null && /^\d+$/.test(seedRaw) ? Number(seedRaw) >>> 0 : null,
    still: q.get('still') === '1',
    hero: hero === 'nam' || hero === 'nu' ? hero : null,
    outfit: isOutfitId(outfit) ? outfit : null,
    fx: fx !== null && isFx(fx) ? fx : null,
    heroAct: act === 'danh' || act === 'bi-danh' || act === 'guc' ? act : null,
    heroGait: gait === 'di' || gait === 'chay' || gait === 'idle' ? gait : null,
    gaitFrame: gf !== null && /^\d{1,2}$/.test(gf) ? Number(gf) : null,
    hideHero: q.get('hideHero') === '1',
    goc: goc === 'A' || goc === 'B' || goc === 'C' ? goc : null,
  };
}
