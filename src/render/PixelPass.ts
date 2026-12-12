import {
  Color,
  DepthTexture,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type { WebGLRenderer } from 'three';
import type { CameraRig } from './CameraRig';

// T-101. Hậu kỳ pixel: vẽ cảnh vào render target độ phân giải thấp rồi phóng lên màn bằng texelFetch (nearest).
// - Lưới: khoảng 4 px CSS ở 720p (cao 180 hàng texel), cạnh ô là số nguyên px thiết bị nên mọi texel vuông đều.
// - Khóa pixel: CameraRig làm tròn camera vào lưới texel; phần lệch (dưới 1 texel) được bù bằng dịch nguyên px thiết bị khi phóng.
// - Viền: texel nào có láng giềng gần camera hơn ngưỡng độ sâu thì thành viền (viền nằm ngoài hình bóng của vật gần).

export const TARGET_ROWS = 180;
export const MIN_CELL_CSS = 3;
export const MAX_CELL_CSS = 8;
/** Ngưỡng chênh độ sâu (mét) để tính là mép vật. Mặt đất nghiêng đổi khoảng 0,08 m mỗi texel nên 0,3 m là đủ an toàn. */
export const OUTLINE_DEPTH_M = 0.3;
export const OUTLINE_COLOR = 0x3a2a3f;

export interface PixelLayout {
  /** Cạnh một texel tính bằng px thiết bị (nguyên). */
  cell: number;
  rtW: number;
  rtH: number;
  /** Dịch nền (px thiết bị, nguyên) để tâm render target trùng tâm màn. */
  baseX: number;
  baseY: number;
}

/** Thuần: cạnh ô theo CSS (khoảng 4 px ở 720p, giữ bố cục khi đổi cỡ màn). */
export function cellCssFor(cssHeight: number): number {
  return Math.max(MIN_CELL_CSS, Math.min(MAX_CELL_CSS, Math.round(cssHeight / TARGET_ROWS)));
}

/** Thuần: bố cục render target cho khung đệm `bufW x bufH` px thiết bị. Dư 1 texel mỗi cạnh cho phần bù dưới texel. */
export function pixelLayout(bufW: number, bufH: number, cssHeight: number, dpr: number): PixelLayout {
  const cell = Math.max(1, Math.round(cellCssFor(cssHeight) * dpr));
  const rtW = Math.ceil(bufW / cell) + 2;
  const rtH = Math.ceil(bufH / cell) + 2;
  return {
    cell,
    rtW,
    rtH,
    baseX: Math.round(bufW / 2 - (rtW / 2 - 1) * cell),
    baseY: Math.round(bufH / 2 - (rtH / 2 - 1) * cell),
  };
}

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uShift;
uniform float uCell;
uniform vec2 uRtSize;
uniform float uOutline;
uniform float uThreshold;
uniform float uDepthRange;
uniform vec3 uOutlineColor;

float depthAt(ivec2 p, ivec2 hi) {
  return texelFetch(tDepth, clamp(p, ivec2(0), hi), 0).r;
}

void main() {
  ivec2 hi = ivec2(uRtSize) - ivec2(1);
  ivec2 t = clamp(ivec2(floor((gl_FragCoord.xy - uShift) / uCell)) + ivec2(1), ivec2(0), hi);
  vec3 col = texelFetch(tColor, t, 0).rgb;
  if (uOutline > 0.5) {
    float d = depthAt(t, hi);
    float closer = max(
      max(d - depthAt(t + ivec2(1, 0), hi), d - depthAt(t - ivec2(1, 0), hi)),
      max(d - depthAt(t + ivec2(0, 1), hi), d - depthAt(t - ivec2(0, 1), hi))
    ) * uDepthRange;
    if (closer > uThreshold) col = uOutlineColor;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export class PixelPass {
  private target: WebGLRenderTarget | null = null;
  private layout: PixelLayout | null = null;
  private readonly size = new Vector2();
  private readonly quadScene = new Scene();
  private readonly quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh;
  private readonly material: ShaderMaterial;
  private readonly geometry = new PlaneGeometry(2, 2);
  private outline = true;

  constructor(private readonly gl: WebGLRenderer) {
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        uShift: { value: new Vector2() },
        uCell: { value: 4 },
        uRtSize: { value: new Vector2() },
        uOutline: { value: 1 },
        uThreshold: { value: OUTLINE_DEPTH_M },
        uDepthRange: { value: 1 },
        uOutlineColor: { value: new Vector3().fromArray(new Color(OUTLINE_COLOR).toArray()) },
      },
    });
    this.quad = new Mesh(this.geometry, this.material);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  setOutline(on: boolean): void {
    this.outline = on;
  }

  /** Dựng lại render target khi khung đệm hoặc DPR đổi. */
  resize(): void {
    this.gl.getDrawingBufferSize(this.size);
    const next = pixelLayout(this.size.x, this.size.y, window.innerHeight, this.gl.getPixelRatio());
    const cur = this.layout;
    if (cur && this.target && cur.cell === next.cell && cur.rtW === next.rtW && cur.rtH === next.rtH && cur.baseX === next.baseX && cur.baseY === next.baseY) return;
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    const depthTexture = new DepthTexture(next.rtW, next.rtH);
    const rt = new WebGLRenderTarget(next.rtW, next.rtH, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: true,
      depthTexture,
      samples: 0,
    });
    // Ghi sRGB bằng phần cứng, đọc ra tuyến tính để shader phóng lên màn tự mã hóa theo outputColorSpace.
    rt.texture.colorSpace = SRGBColorSpace;
    this.target = rt;
    this.layout = next;
    this.material.uniforms.tColor!.value = rt.texture;
    this.material.uniforms.tDepth!.value = depthTexture;
    (this.material.uniforms.uRtSize!.value as Vector2).set(next.rtW, next.rtH);
    this.material.uniforms.uCell!.value = next.cell;
  }

  /** Đọc bố cục hiện tại (null trước lần resize đầu). */
  getLayout(): PixelLayout | null {
    return this.layout;
  }

  /** Mét trên mỗi texel của hậu kỳ ở khung nhìn hiện tại (để sprite billboard trùng lưới texel). */
  texelMeters(rig: CameraRig): number {
    this.gl.getDrawingBufferSize(this.size);
    const cell = this.layout?.cell ?? Math.max(1, Math.round(cellCssFor(window.innerHeight) * this.gl.getPixelRatio()));
    return (cell * rig.viewHeight()) / this.size.y;
  }

  render(scene: Scene, rig: CameraRig): void {
    if (!this.target || !this.layout) this.resize();
    const rt = this.target as WebGLRenderTarget;
    const lay = this.layout as PixelLayout;
    this.gl.getDrawingBufferSize(this.size);
    // Mét trên mỗi texel: cell px thiết bị trên (bufH px thiết bị ứng với viewHeight mét).
    const texel = (lay.cell * rig.viewHeight()) / this.size.y;
    const f = rig.framePixels(lay.rtW, lay.rtH, texel);
    const cam = rig.camera;
    const depthRange = cam.far - cam.near;

    const prev = this.gl.getRenderTarget();
    this.gl.setRenderTarget(rt);
    this.gl.render(scene, cam);
    this.gl.setRenderTarget(prev);

    const u = this.material.uniforms;
    (u.uShift!.value as Vector2).set(lay.baseX + Math.round(f.shiftX * lay.cell), lay.baseY + Math.round(f.shiftY * lay.cell));
    u.uOutline!.value = this.outline ? 1 : 0;
    u.uDepthRange!.value = depthRange;
    this.gl.render(this.quadScene, this.quadCam);
  }

  dispose(): void {
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
    this.layout = null;
    this.material.dispose();
    this.geometry.dispose();
  }
}
