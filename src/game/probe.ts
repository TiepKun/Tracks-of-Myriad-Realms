// Đầu dò chỉ đọc cho e2e trên bản production (T-033). Chỉ gắn khi URL có `?e2e=1`.
// Trả ảnh chụp giá trị thường mỗi lần gọi, không lộ đối tượng sống nên test không sửa được game.

export interface ProbeSnapshot {
  regionId: string | null;
  hero: { x: number; z: number };
  nearest: string | null;
  uiBlocking: boolean;
  screen: 'kham-pha' | 'tran' | 'thuan-hoa' | 'doi' | 'dai-do-vet' | 'ban-do' | 'ket-demo';
  rendererInfo: { geometries: number; textures: number; programs: number };
  follower: { x: number; z: number; visible: boolean } | null;
}

export interface ProbeSource {
  regionId(): string | null;
  hero(): { x: number; z: number };
  nearest(): string | null;
  uiBlocking(): boolean;
  /** Màn đang mở; bỏ qua thì coi là khám phá. */
  screen?(): ProbeSnapshot['screen'];
  rendererInfo(): { geometries: number; textures: number; programs: number };
  follower?(): { x: number; z: number; visible: boolean } | null;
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
      nearest: src.nearest(),
      uiBlocking: src.uiBlocking(),
      screen: src.screen?.() ?? 'kham-pha',
      rendererInfo: { geometries: i.geometries, textures: i.textures, programs: i.programs },
      follower: src.follower?.() ?? null,
    };
  };
  Object.defineProperty(target, PROBE_KEY, { value: read, writable: false, configurable: false, enumerable: false });
}
