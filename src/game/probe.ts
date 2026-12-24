// Đầu dò chỉ đọc cho e2e trên bản production (T-033). Chỉ gắn khi URL có `?e2e=1`.
// Trả ảnh chụp giá trị thường mỗi lần gọi, không lộ đối tượng sống nên test không sửa được game.

export interface ProbeSnapshot {
  regionId: string | null;
  hero: { x: number; z: number };
  nearest: string | null;
  uiBlocking: boolean;
  screen: 'kham-pha' | 'tran' | 'thuan-hoa' | 'doi' | 'dai-do-vet' | 'ban-do' | 'ket-demo' | 'tu-do' | 'dai-lua';
  rendererInfo: { geometries: number; textures: number; programs: number };
  follower: { x: number; z: number; visible: boolean } | null;
  /** T-118. Thân Nhà Chinh Phục đang chơi (từ bản lưu), null khi chưa chọn. */
  heroBody: 'nam' | 'nu' | null;
  /** T-118. Mô hình nhân vật đang dựng trong cảnh (khớp heroBody khi đã chọn). */
  heroModel: 'nam' | 'nu';
  /** T-125. Bộ đang mặc theo bản lưu, bộ đang dựng trong cảnh và các bộ đã mở (suy từ cờ). */
  outfit: { worn: string | null; model: string; unlocked: string[] } | null;
  /** T-114. Sân trận 3D; null ngoài trận. `ring`/`mark`: chỉ số ô có vòng sáng/dấu nhắm. */
  /** T-112. Số hiệu ứng đang chạy và các dải đã phát (tối đa 40 gần nhất). */
  vfx: { active: number; played: string[]; held: string[] } | null;
  stage: {
    ours: number; down: number; enemy: boolean; enemyDown: boolean; flashing: number; ring: number | null; mark: number | null;
    /** T-138. Số địch đang dựng, số đã gục, ô địch đang chọn, các ô ta có dấu nhắm, số vòng Ô Gai từng ô, tỉ lệ lớn nhất của địch. */
    enemies: number; enemiesDown: number; pick: number | null; marks: number[]; spikes: number[]; enemyScale: number;
  } | null;
  /** T-152. Dáng và khung nhịp của nhân vật và pet đi theo (null = tư thế nghỉ cố định). */
  gait: { hero: { g: string; f: number } | null; follower: { g: string; f: number } | null; heroShown: boolean } | null;
  /** T-128. Độ cao đang hiển thị của nhân vật (trên gờ đá). */
  heroY: number;
  /** T-159. Trận 1v1 đang mở (theo phần đang hiển thị). */
  duel: DuelProbe | null;
  /** T-140. NPC đang hiện trong vùng (mô hình dựng và không bị ẩn theo cờ). */
  npcs: string[];
  /** T-160. Màu ô nền (hex đỉnh đầu) ngay dưới chân từng NPC của vùng; NPC chưa hiện thì ô là nền thường. */
  npcGround: Record<string, string>;
}

export interface DuelProbe { turn: number; phase: string; busy: boolean; menu: string; active: string; foeHp: number; ownHp: number }

export interface ProbeSource {
  regionId(): string | null;
  hero(): { x: number; z: number };
  heroY?(): number;
  nearest(): string | null;
  uiBlocking(): boolean;
  /** Màn đang mở; bỏ qua thì coi là khám phá. */
  screen?(): ProbeSnapshot['screen'];
  rendererInfo(): { geometries: number; textures: number; programs: number };
  follower?(): { x: number; z: number; visible: boolean } | null;
  heroBody?(): 'nam' | 'nu' | null;
  heroModel?(): 'nam' | 'nu';
  outfit?(): ProbeSnapshot['outfit'];
  stage?(): ProbeSnapshot['stage'];
  vfx?(): ProbeSnapshot['vfx'];
  gait?(): ProbeSnapshot['gait'];
  duel?(): DuelProbe | null;
  npcs?(): string[];
  npcGround?(): Record<string, string>;
}

export const PROBE_KEY = '__dcvgProbe';

export function installProbe(target: object, search: string, src: ProbeSource): void {
  if (new URLSearchParams(search).get('e2e') !== '1') return;
  const read = (): ProbeSnapshot => {
    const h = src.hero();
    const i = src.rendererInfo();
    return {
      regionId: src.regionId(),
      hero: { x: h.x, z: h.z },
      heroY: src.heroY?.() ?? 0,
      nearest: src.nearest(),
      uiBlocking: src.uiBlocking(),
      screen: src.screen?.() ?? 'kham-pha',
      rendererInfo: { geometries: i.geometries, textures: i.textures, programs: i.programs },
      follower: src.follower?.() ?? null,
      heroBody: src.heroBody?.() ?? null,
      heroModel: src.heroModel?.() ?? 'nam',
      outfit: src.outfit?.() ?? null,
      stage: src.stage?.() ?? null,
      vfx: src.vfx?.() ?? null,
      gait: src.gait?.() ?? null,
      duel: src.duel?.() ?? null,
      npcs: src.npcs?.() ?? [],
      npcGround: src.npcGround?.() ?? {},
    };
  };
  Object.defineProperty(target, PROBE_KEY, { value: read, writable: false, configurable: false, enumerable: false });
}
