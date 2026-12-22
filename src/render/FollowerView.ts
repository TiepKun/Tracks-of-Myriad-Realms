import { AssetCache } from './AssetCache';
import { PetView } from './pets/PetView';

// T-059/T-111. Pet đi theo: mô hình theo loài từ src/render/pets, chỉ hiển thị (vị trí do FollowTrail quyết định).
// Hướng: rotation.y = atan2(dx, dz), mặt ở +z cục bộ.
export class FollowerView {
  private readonly view: PetView;

  constructor(cache: AssetCache, readonly speciesId: string) {
    this.view = new PetView(cache, speciesId);
    this.group.name = 'follower';
  }

  get group(): PetView['group'] {
    return this.view.group;
  }

  /** Nhún nhẹ khi đứng yên theo khung "Đứng yên" T-104 B (cờ still tắt). */
  set idleBob(v: boolean) {
    this.view.idleBob = v;
  }

  get gait(): { g: string; f: number } | null {
    return this.view.gait;
  }

  pinFrame(f: number | null): void {
    this.view.pinFrame(f);
  }

  /** Đặt vị trí/hướng và nhịp bước (chỉ hiển thị). Đứng yên thì không nhún để giữ khóa pixel. */
  update(x: number, z: number, facing: number, dt: number, moving: boolean, speed?: number): void {
    this.view.update(x, z, facing, dt, moving, speed);
  }

  dispose(): void {
    this.view.dispose();
  }
}
