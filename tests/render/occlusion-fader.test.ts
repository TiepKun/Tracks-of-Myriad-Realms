import { BoxGeometry, Material, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FADE_OPACITY, OcclusionFader } from '../../src/render/OcclusionFader';

const chest = { x: 0, y: 0, z: 0 };

function setup() {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const scene = new Scene();
  const mk = (x: number, z: number, occluder: boolean) => {
    const mat = new MeshStandardMaterial({ color: 0xff8800 });
    const mesh = new Mesh(new BoxGeometry(2, 2, 0.5), mat);
    mesh.position.set(x, 0, z);
    mesh.userData.occluder = occluder;
    mesh.updateMatrixWorld(true);
    scene.add(mesh);
    return { mesh, mat };
  };
  return { camera, scene, mk, fader: new OcclusionFader() };
}

const disposeSpy = vi.spyOn(Material.prototype, 'dispose');
afterEach(() => disposeSpy.mockClear());

describe('OcclusionFader', () => {
  it('vật che được clone material, opacity tiến về 0,35, material gốc giữ nguyên', () => {
    const { camera, scene, mk, fader } = setup();
    const wall = mk(0, 5, true);
    fader.update(camera, scene, chest, 0.05);
    expect(fader.activeCount()).toBe(1);
    expect(wall.mesh.material).not.toBe(wall.mat);
    const clone = wall.mesh.material as MeshStandardMaterial;
    expect(clone.transparent).toBe(true);
    expect(clone.opacity).toBeLessThan(1);
    for (let i = 0; i < 10; i++) fader.update(camera, scene, chest, 0.05);
    expect(clone.opacity).toBeCloseTo(FADE_OPACITY, 5);
    expect(wall.mat.opacity).toBe(1);
    expect(wall.mat.transparent).toBe(false);
  });

  it('hết che: opacity về 1, trả material gốc, dispose bản sao', () => {
    const { camera, scene, mk, fader } = setup();
    const wall = mk(0, 5, true);
    for (let i = 0; i < 10; i++) fader.update(camera, scene, chest, 0.05);
    const clone = wall.mesh.material as MeshStandardMaterial;
    wall.mesh.position.x = 20;
    wall.mesh.updateMatrixWorld(true);
    fader.update(camera, scene, chest, 0.05);
    expect(fader.activeCount()).toBe(1);
    expect(disposeSpy).not.toHaveBeenCalled();
    for (let i = 0; i < 10; i++) fader.update(camera, scene, chest, 0.05);
    expect(clone.opacity).toBe(1);
    expect(wall.mesh.material).toBe(wall.mat);
    expect(fader.activeCount()).toBe(0);
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(disposeSpy.mock.contexts[0]).toBe(clone);
    expect(wall.mat.opacity).toBe(1);
  });

  it('reset() dispose mọi bản sao và trả material gốc', () => {
    const { camera, scene, mk, fader } = setup();
    const a = mk(0, 5, true);
    const b = mk(0.3, 3, true);
    fader.update(camera, scene, chest, 0.05);
    expect(fader.activeCount()).toBe(2);
    const clones = [a.mesh.material, b.mesh.material];
    fader.reset();
    expect(fader.activeCount()).toBe(0);
    expect(a.mesh.material).toBe(a.mat);
    expect(b.mesh.material).toBe(b.mat);
    expect(disposeSpy).toHaveBeenCalledTimes(2);
    expect(disposeSpy.mock.contexts).toEqual(expect.arrayContaining(clones));
  });

  it('vật không che không bị đụng: bên cạnh, sau nhân vật, không cờ occluder', () => {
    const { camera, scene, mk, fader } = setup();
    const side = mk(15, 5, true);
    const behind = mk(0, -5, true);
    const flagless = mk(0, 5, false);
    for (let i = 0; i < 5; i++) fader.update(camera, scene, chest, 0.05);
    expect(fader.activeCount()).toBe(0);
    for (const o of [side, behind, flagless]) {
      expect(o.mesh.material).toBe(o.mat);
      expect(o.mat.opacity).toBe(1);
    }
    expect(disposeSpy).not.toHaveBeenCalled();
  });
});
