import { NoToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from 'three';
import type { Camera, Scene } from 'three';
import type { CameraRig } from './CameraRig';
import { PixelPass } from './PixelPass';

export type Quality = 'balanced' | 'low';

const MAX_DPR: Record<Quality, number> = { balanced: 1.5, low: 1 };

// Một WebGLRenderer, một vòng requestAnimationFrame (ARCHITECTURE mục 9).
export class Renderer {
  readonly gl: WebGLRenderer;
  scene: Scene | null = null;
  camera: Camera | null = null;
  /** Có rig thì vẽ qua hậu kỳ pixel (T-101); không có thì vẽ thẳng `camera`. */
  rig: CameraRig | null = null;
  /**
   * T-153. false: vòng requestAnimationFrame vẫn chạy các tick (luật, đi lại, HUD) nhưng không vẽ WebGL. Phòng hang vẽ
   * bằng Canvas 2D (`src/pixel-hang.ts`), nên tại một thời điểm chỉ một renderer vẽ.
   */
  drawing = true;
  /** Số khung đã vẽ WebGL từ lúc dựng (đầu dò e2e đếm để thấy cảnh 3D dừng vẽ). */
  drawn = 0;
  private readonly pixel: PixelPass;
  private quality: Quality = 'balanced';
  private frame = 0;
  private last = 0;
  private readonly tickers = new Set<(dt: number) => void>();

  constructor(canvas: HTMLCanvasElement) {
    // Không khử răng cưa: cảnh vào render target độ phân giải thấp rồi phóng nearest (T-101).
    this.gl = new WebGLRenderer({ canvas, antialias: false });
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.toneMapping = NoToneMapping; // pixel art giữ đúng màu bảng, không ACES
    this.pixel = new PixelPass(this.gl);
    this.gl.shadowMap.type = PCFShadowMap;
    this.setQuality('balanced');
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  getQuality(): Quality {
    return this.quality;
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR[q]));
    this.gl.shadowMap.enabled = q === 'balanced';
    this.pixel.setOutline(q === 'balanced'); // low bỏ viền
    this.gl.shadowMap.needsUpdate = true;
    // Vật liệu cần biên dịch lại khi bật/tắt bóng.
    this.scene?.traverse((o) => {
      const m = (o as { material?: { needsUpdate: boolean } }).material;
      if (m) m.needsUpdate = true;
    });
    this.resize();
  }

  /** Mét trên mỗi texel của hậu kỳ pixel; 0,057 khi chưa có rig. */
  texelMeters(): number {
    return this.rig ? this.pixel.texelMeters(this.rig) : 0.057;
  }

  onTick(fn: (dt: number) => void): () => void {
    this.tickers.add(fn);
    return () => this.tickers.delete(fn);
  }

  start(): void {
    if (this.frame) return;
    this.last = performance.now();
    const loop = (now: number): void => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min((now - this.last) / 1000, 0.1);
      this.last = now;
      for (const t of this.tickers) t(dt);
      if (!this.drawing) return;
      if (this.scene && this.rig) this.pixel.render(this.scene, this.rig);
      else if (this.scene && this.camera) this.gl.render(this.scene, this.camera);
      else return;
      this.drawn++;
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private readonly resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.gl.setSize(w, h, false);
    this.pixel.resize();
    const cam = this.camera as (Camera & { aspect?: number; updateProjectionMatrix?: () => void }) | null;
    if (cam && cam.aspect !== undefined) {
      cam.aspect = w / h;
      cam.updateProjectionMatrix?.();
    }
  };

  dispose(): void {
    this.stop();
    window.removeEventListener('resize', this.resize);
    this.pixel.dispose();
    this.gl.dispose();
  }
}
