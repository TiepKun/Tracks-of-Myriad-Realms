import { Color, Scene } from 'three';
import { REGIONS } from './core/data/regions';
import { HERO_RADIUS, inputToDir, stepHero } from './core/world/move';
import type { Vec2 } from './core/world/move';
import { AssetCache } from './render/AssetCache';
import { CameraRig } from './render/CameraRig';
import { HeroView } from './render/HeroView';
import { KeyInput } from './render/Input';
import { OcclusionFader } from './render/OcclusionFader';
import { Renderer } from './render/Renderer';
import { RegionScene } from './render/RegionScene';

const HERO_SPEED = 5; // m/s

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const cache = new AssetCache();
const scene = new Scene();
scene.background = new Color(0x1b2a1f);

const rig = new CameraRig(canvas);
renderer.scene = scene;
renderer.camera = rig.camera;
const input = new KeyInput();
const fader = new OcclusionFader();
const hero = new HeroView(cache);
scene.add(hero.group);

let current: RegionScene | null = null;
// TODO T-018/T-017: vị trí và vùng hiện tại sẽ do session giữ; hiện là biến cục bộ.
let pos: Vec2 = { x: 0, z: 0 };
const chest = { x: 0, y: 0, z: 0 };

function loadRegion(id: string, spawn = 'bat-dau'): void {
  const def = REGIONS[id];
  if (!def) return;
  fader.reset(); // trả material gốc trước khi RegionScene dispose
  current?.dispose();
  current = new RegionScene(def, cache);
  scene.add(current.group);
  const sp = def.spawns[spawn] ?? Object.values(def.spawns)[0];
  if (sp) {
    pos = { x: sp.x, z: sp.z };
    hero.setFacing(sp.facing ?? 0);
  }
  hero.setPosition(pos.x, pos.z);
  rig.snapTo(pos.x, pos.z);
}
loadRegion('tram-giao-gioi');

renderer.onTick((dt) => {
  if (!current) return;
  const dir = inputToDir(input.read());
  pos = stepHero(pos, dir, HERO_SPEED, dt * 1000, current.def, HERO_RADIUS);
  hero.setPosition(pos.x, pos.z);
  if (dir.x !== 0 || dir.z !== 0) hero.setFacing(Math.atan2(dir.x, dir.z));
  rig.update(pos.x, pos.z, dt);
  hero.chestPoint(chest);
  fader.update(rig.camera, current.group, chest, dt);
});

// Phím tạm 1/2 đổi vùng. TODO T-016: thay bằng cổng.
window.addEventListener('keydown', (e) => {
  if (e.key === '1') loadRegion('tram-giao-gioi');
  else if (e.key === '2') loadRegion('loi-re', Object.keys(REGIONS['loi-re']?.spawns ?? {})[0]);
});

if (import.meta.env.DEV) {
  (window as unknown as { __dcvg: unknown }).__dcvg = {
    renderer,
    cache,
    loadRegion,
    fader,
    rig,
    getPos: () => pos,
    setPos: (x: number, z: number) => {
      pos = { x, z };
      hero.setPosition(x, z);
      rig.snapTo(x, z);
    },
  };
}
renderer.start();
