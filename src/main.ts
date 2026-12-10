import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from 'three';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

const scene = new Scene();
scene.background = new Color(0x1b2a1f);

const ground = new Mesh(
  new PlaneGeometry(40, 40),
  new MeshStandardMaterial({ color: 0x8fd16a }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const block = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0xe8b04a }));
block.position.y = 0.5;
scene.add(block);

scene.add(new AmbientLight(0xffffff, 0.8));
const sun = new DirectionalLight(0xffffff, 1.6);
sun.position.set(6, 10, 4);
scene.add(sun);

// Camera 3/4: FOV 32°, nhìn xuống 50°, hướng cố định.
const camera = new PerspectiveCamera(32, 1, 0.1, 200);
const dist = 18;
const pitch = (50 * Math.PI) / 180;
camera.position.set(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist);
camera.lookAt(0, 0, 0);

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop(() => renderer.render(scene, camera));
