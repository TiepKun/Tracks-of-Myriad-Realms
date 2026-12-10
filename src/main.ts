import { Color, PerspectiveCamera, Scene } from 'three';
import { REGIONS } from './core/data/regions';
import { AssetCache } from './render/AssetCache';
import { Renderer } from './render/Renderer';
import { RegionScene } from './render/RegionScene';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const cache = new AssetCache();
const scene = new Scene();
scene.background = new Color(0x1b2a1f);

// Camera tạm (CameraRig thật là T-013): FOV 32°, nhìn xuống 50°, cố định tại spawn.
const camera = new PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 200);
renderer.scene = scene;
renderer.camera = camera;

let current: RegionScene | null = null;
function loadRegion(id: string, spawn = 'bat-dau'): void {
  const def = REGIONS[id];
  if (!def) return;
  current?.dispose();
  current = new RegionScene(def, cache);
  scene.add(current.group);
  const sp = def.spawns[spawn] ?? Object.values(def.spawns)[0];
  if (sp) {
    const dist = 18;
    const pitch = (50 * Math.PI) / 180;
    camera.position.set(sp.x, Math.sin(pitch) * dist, sp.z + Math.cos(pitch) * dist);
    camera.lookAt(sp.x, 0, sp.z);
  }
}
loadRegion('tram-giao-gioi');

// Phím tạm 1/2 đổi vùng. TODO T-016: thay bằng cổng.
window.addEventListener('keydown', (e) => {
  if (e.key === '1') loadRegion('tram-giao-gioi');
  else if (e.key === '2') loadRegion('loi-re', Object.keys(REGIONS['loi-re']?.spawns ?? {})[0]);
});

if (import.meta.env.DEV) {
  (window as unknown as { __dcvg: unknown }).__dcvg = { renderer, cache, loadRegion };
}
renderer.start();
