import { Color, Scene } from 'three';
import './ui/ui.css';
import './ui/battle.css';
import './ui/duel.css';
import './ui/party.css';
import './ui/trace.css';
import { loadGame } from './core/save/load';
import { SeededRng } from './core/rng';
import { planBoot } from './game/boot';
import { createSession } from './game/session';
import type { Session } from './game/session';
import { parseE2eParams } from './game/e2e-params';
import { commandFor, encounterIdAt, findInteractable } from './game/interact';
import { LocalStorageSaveStore } from './platform/LocalStorageSaveStore';
import { Hud } from './ui/Hud';
import { BattleScreen } from './ui/BattleScreen';
import { DuelScreen } from './ui/DuelScreen';
import { TamingScreen } from './ui/TamingScreen';
import { PartyScreen } from './ui/PartyScreen';
import { OutfitScreen } from './ui/OutfitScreen';
import { DaiDoVetScreen } from './ui/DaiDoVetScreen';
import { MapScreen } from './ui/MapScreen';
import { KetDemoScreen } from './ui/KetDemoScreen';
import { BrazierScreen } from './ui/BrazierScreen';
import { installProbe } from './game/probe';
import { FollowTrail } from './game/follow';
import { planRecovery } from './game/recovery';
import { storyToast } from './game/story';
import type { StoryToast } from './game/story';
import { defaultSpawn } from './game/spawns';
import { HeroSelect } from './ui/HeroSelect';
import { LoadErrorScreen } from './ui/LoadErrorScreen';
import { SaveErrorBanner } from './ui/SaveErrorBanner';
import { showToast } from './ui/Toast';
import type { BattleState } from './core/combat/types';
import type { GameCommand, GameState, HeroBody, HeroCalling, PersistentState } from './core/state/types';
import { GAME_DATA } from './core/data/game-data';
import { dungeonRegionView, progressOf, roomOf } from './core/state/dungeon';
import { REGIONS } from './core/data/regions';
import { ENCOUNTERS } from './core/data/encounters';
import { SPECIES } from './core/data/species';
import { getOwn } from './core/util/record';
import { VFX } from './render/vfx-defs';
import type { OutfitId } from './core/data/outfits';
import { heroOutfit, outfitRows } from './core/state/outfit';
import type { Interactable } from './core/world/region';
import { groundHeight } from './core/world/ground';
import { HERO_RADIUS, HERO_RUN_SPEED, HERO_WALK_SPEED, inputToDir, stepHero } from './core/world/move';
import type { Vec2 } from './core/world/move';
import { AssetCache } from './render/AssetCache';
import { BattleStage } from './render/BattleStage';
import { DuelStage } from './render/duel/DuelStage';
import { clampCenter } from './render/stage-layout';
import { CameraRig, DIST_MIN } from './render/CameraRig';
import { FollowerView } from './render/FollowerView';
import { HeroView } from './render/HeroView';
import { KeyInput, screenToWorldDir } from './render/Input';
import { OcclusionFader } from './render/OcclusionFader';
import { Renderer } from './render/Renderer';
import { RegionScene } from './render/RegionScene';
import { VfxLayer } from './render/Vfx';
import { setStill, stillFromSearch } from './render/still';
import { PixelHang } from './pixel-hang';

setStill(stillFromSearch(window.location.search));
const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const cache = new AssetCache();
const scene = new Scene();
scene.background = new Color(0xffd9bd); // trời kem-đào (T-091 v2 A); viền tối đọc rõ trên nền sáng

const rig = new CameraRig(canvas);
renderer.scene = scene;
renderer.camera = rig.camera;
renderer.rig = rig;
// T-112: hiệu ứng chiêu (billboard sprite). Một lớp cho cả cảnh khám phá và sân trận.
const vfx = new VfxLayer(cache);
vfx.preload();
scene.add(vfx.group);
const e2e = parseE2eParams(window.location.search, (id) => Object.hasOwn(VFX, id));
const input = new KeyInput();
const fader = new OcclusionFader();
const hero = new HeroView(cache);
if (e2e.gaitFrame !== null) hero.pinFrame(e2e.gaitFrame);
hero.idleBob = true; // T-124: nhún nhẹ theo khung Đứng yên khi không đi (cờ still tắt)
scene.add(hero.group);

// T-059: pet đi theo. Vệt luôn cập nhật khi đang khám phá; mô hình chỉ có khi followerUid && followerVisible.
const trail = new FollowTrail({ x: 0, z: 0 });
let followerView: FollowerView | null = null;
let followerMoving = false;

function syncFollower(): void {
  const p = session?.getState().persistent;
  const pet = p && p.followerUid !== null && p.followerVisible ? p.pets.find((x) => x.uid === p.followerUid) : undefined;
  const want = pet && current ? pet.speciesId : null;
  if (followerView && followerView.speciesId !== want) {
    followerView.dispose();
    followerView = null;
  }
  if (want && !followerView) {
    followerView = new FollowerView(cache, want);
    followerView.idleBob = true;
    if (e2e.gaitFrame !== null) followerView.pinFrame(e2e.gaitFrame);
    scene.add(followerView.group);
  }
  if (followerView) followerView.group.visible = !battleScreen && !tamingScreen; // ẩn khi vào trận/thuần hóa
}

let current: RegionScene | null = null;
/** Điểm gặp của pet vừa thuần hóa; dải Thuần hóa phát khi màn thuần hóa đóng (màn DOM che cảnh). */
let tameFxAt: { x: number; z: number } | null = null;
// Vị trí từng khung chỉ ở render, không đi qua session và không lưu (ARCHITECTURE mục 7).
let pos: Vec2 = { x: 0, z: 0 };
const chest = { x: 0, y: 0, z: 0 };
// T-128: độ cao đang hiển thị của nhân vật và pet đi theo (trên gờ đá). Trượt mượt tới độ cao mặt đứng, chỉ ở render.
let heroY = 0;
let followerY = 0;
const HEIGHT_K = 16; // 1/s
const easeY = (cur: number, target: number, dt: number): number => (Math.abs(target - cur) < 1e-3 ? target : cur + (target - cur) * (1 - Math.exp(-HEIGHT_K * dt)));

function loadRegion(id: string, spawn = 'bat-dau'): void {
  const def = REGIONS[id];
  if (!def) return;
  nearest = null; // không để phím E gửi cổng/vật của vùng cũ trước khi tick đầu của vùng mới chạy
  closeStage(); // sân trận nằm trên nền vùng cũ
  fader.reset(); // trả material gốc trước khi RegionScene dispose
  current?.dispose();
  const flags = session?.getState().persistent.flags ?? [];
  current = new RegionScene(def, cache, flags);
  current.setFlags(flags);
  current.setTraces(session?.getState().persistent.traces ?? []);
  syncDungeon(session?.getState().persistent);
  scene.add(current.group);
  hud.setRegion(def.name);
  const sp = def.spawns[spawn] ?? Object.values(def.spawns)[0];
  if (sp) {
    pos = { x: sp.x, z: sp.z };
    hero.setFacing(sp.facing ?? 0);
  }
  heroY = 0;
  followerY = 0;
  hero.setPosition(pos.x, pos.z);
  rig.snapTo(pos.x, pos.z);
  followerView?.dispose(); // dựng lại ở tick kế tiếp, vệt đặt cạnh spawn
  followerView = null;
  trail.reset(pos);
  hang.enter(def, sp?.facing ?? 0); // T-153: phòng hang vẽ bằng pixel 2D, vùng khác 3D
}
/** T-137: gai chặn cửa phòng hang, dấu điểm gặp đã xong, lửa Đài theo tiến trình hang (chỉ đọc). */
function syncDungeon(p: PersistentState | undefined): void {
  if (!current || !p) return;
  const room = roomOf(current.def.id, GAME_DATA.dungeons);
  const lit = room ? progressOf(p, room.dungeon.id).litBraziers : [];
  current.setDungeon(dungeonRegionView(current.def, p, GAME_DATA), lit);
}
// T-114: sân trận 3D. Chỉ hiển thị; dựng khi vào trận, gỡ sạch khi rời trận. Vị trí nhân vật khi chơi (`pos`) không đổi.
let stage: BattleStage | null = null;
let savedDist = rig.getDistance();

function openStage(battle: BattleState): void {
  closeStage();
  if (!current) return;
  if (getOwn(ENCOUNTERS, battle.encounterId)?.elementCounter === true) vfx.preloadGroup('hang'); // T-138: dải trận hang nạp theo vùng
  const anchor = current.def.interactables.find((i) => i.kind === 'encounter' && i.id === getOwn(ENCOUNTERS, battle.encounterId)?.anchorId);
  const c = clampCenter(anchor ?? pos, current.def.size);
  stage = new BattleStage(cache, c, rig.yaw, vfx);
  scene.add(stage.group);
  hero.setPosition(stage.layout.hero.x, stage.layout.hero.z);
  hero.setFacing(stage.layout.oursFacing);
  savedDist = rig.getDistance();
  rig.setDistance(DIST_MIN);
}

function encounterPoint(encounterId: string): { x: number; z: number } | null {
  const anchor = getOwn(ENCOUNTERS, encounterId)?.anchorId;
  const i = current?.def.interactables.find((x) => x.kind === 'encounter' && x.id === anchor);
  return i ? { x: i.x, z: i.z } : null;
}

function closeStage(): void {
  if (!stage) return;
  stage.dispose();
  stage = null;
  hero.setPosition(pos.x, pos.z, heroY);
  rig.setDistance(savedDist);
}

renderer.onTick((dt) => {
  syncFollower();
  const ph = session?.getState().persistent.hero ?? null;
  hero.setBody(ph?.body ?? 'nam', e2eOutfit ?? heroOutfit(ph)); // T-118/T-125: nam/nữ và bộ đang mặc theo bản lưu (không làm gì khi không đổi)
  vfx.update(dt, rig.camera, renderer.texelMeters());
  if (!current) return;
  if (stage) {
    current.update(dt);
    stage.update(dt);
    hero.update(dt, false);
    rig.update(stage.layout.focus.x, stage.layout.focus.z, dt);
    hero.chestPoint(chest);
    fader.update(rig.camera, current.group, chest, dt);
    return;
  }
  if (uiBlocking) {
    hero.update(dt, false);
    return;
  }
  const dir = screenToWorldDir(inputToDir(input.read()), hang.inputYaw(rig.yaw)); // phím theo màn hình -> hướng thế giới (T-109; phòng 2D: yaw 0)
  const persistent = session?.getState().persistent;
  const running = input.running();
  pos = stepHero(pos, dir, running ? HERO_RUN_SPEED : HERO_WALK_SPEED, dt * 1000, current.def, HERO_RADIUS, persistent?.flags ?? []);
  current.update(dt);
  hero.setPosition(pos.x, pos.z, heroY);
  const before = trail.position;
  trail.update(pos, dt * 1000, current.def, persistent?.flags ?? []);
  const fp = trail.position;
  followerMoving = Math.hypot(fp.x - before.x, fp.z - before.z) > 1e-4;
  const flags = persistent?.flags ?? [];
  heroY = easeY(heroY, groundHeight(current.def, pos.x, pos.z, flags), dt);
  followerY = easeY(followerY, groundHeight(current.def, fp.x, fp.z, flags), dt);
  followerView?.update(fp.x, fp.z, trail.facing, dt, e2e.heroGait ? e2e.heroGait !== 'idle' : followerMoving, dt > 0 ? Math.hypot(fp.x - before.x, fp.z - before.z) / dt : undefined); // heroGait (e2e) ép cả pet đi/đứng tại chỗ
  if (followerView) followerView.group.position.y = followerY;
  const walking = dir.x !== 0 || dir.z !== 0;
  if (walking) hero.setFacing(Math.atan2(dir.x, dir.z));
  // T-152: heroGait (e2e) ép nhịp đi/chạy/đứng yên tại chỗ để chụp từng khung.
  const forced = e2e.heroGait;
  hero.group.visible = !e2e.hideHero;
  hero.update(dt, forced ? forced !== 'idle' : walking, forced ? forced === 'chay' : walking && running);
  const found = persistent ? findInteractable(current.def, pos, persistent.claimedRewardIds, undefined, persistent) : null;
  nearest = found?.interactable ?? null;
  hud.setHint(found ? found.hint : null);
  rig.update(pos.x, pos.z, dt);
  hero.chestPoint(chest);
  if (!hang.shown2d) fader.update(rig.camera, current.group, chest, dt); // T-153: phòng 2D không vẽ 3D, bỏ dò vật che
});
// T-153: phòng Hang Rễ Gai vẽ bằng pixel 2D (src/pixel-hang.ts), đọc kết quả tick trên; `?hang3d=1` dùng lại 3D.
const hang = new PixelHang(renderer, canvas, {
  hero: () => pos,
  heroY: () => heroY,
  keys: () => input.read(),
  running: () => input.running(),
  exploring: () => !uiBlocking && !stage,
  battleStage: () => stage !== null,
  follower: () => (followerView?.group.visible ? { x: trail.position.x, z: trail.position.z, y: followerY, speciesId: followerView.speciesId } : null),
  persistent: () => session?.getState().persistent ?? null,
}, window.location.search);

const uiRoot = document.getElementById('ui') as HTMLElement;
let uiBlocking = true; // đang ở màn UI: chặn WASD
let nearest: Interactable | null = null;
let busy = false; // đang chờ dispatch: khóa phím E
const hud = new Hud();
const ITEM_NAMES: Record<string, string> = { 'hat-mua': 'Hạt Mưa', 'khau-phan': 'Khẩu Phần', 've-do-vet': 'Vé Dò Vết' };
let session: Session | null = null;
/** Màn trận đang mở: 1v1 (T-159) hoặc ba ô cũ (`?e2e=1&tran=cu`). */
let battleScreen: BattleScreen | DuelScreen | null = null;
/** Đổi vùng hiển thị hoãn tới khi màn kết quả trận đóng (T-130 G4). */
let pendingRegion: { id: string; spawn?: string } | null = null;
/** T-140: lời cốt truyện (cứu Nhạn) phát trong lúc màn trận còn mở; hiện khi màn kết quả đóng. */
const pendingStories: StoryToast[] = [];
let tamingScreen: TamingScreen | null = null;
let partyScreen: PartyScreen | null = null;
let outfitScreen: OutfitScreen | null = null;
let daiScreen: DaiDoVetScreen | null = null;
let mapScreen: MapScreen | null = null;
let ketDemo: KetDemoScreen | null = null;
let brazierScreen: BrazierScreen | null = null;
let heroSelect: HeroSelect | null = null;
let loadError: LoadErrorScreen | null = null;
const banner = new SaveErrorBanner({
  onRetry: () => void session?.retrySave(),
  onDiscard: () => session?.discardPending(),
});
uiRoot.append(hud.el, banner.el);
const store = new LocalStorageSaveStore();
// T-130 G5: mọi tham số e2e (seed, still, hero, outfit, fx, heroAct, heroGait, gaitFrame, hideHero) đọc ở một hàm thuần, chỉ có hiệu lực khi `?e2e=1`.
const e2eSeed = e2e.seed;
// `fx=<id dải>` phát lặp dải đó cạnh nhân vật, `heroAct=<danh|bi-danh|guc>` lặp động tác khung của nhân vật (chụp ảnh cảnh chưa có đường chơi thật, T-124).
if (e2e.fx) {
  const id = e2e.fx;
  window.setInterval(() => {
    if (!uiBlocking) vfx.play(id, { x: pos.x + 1.2, z: pos.z });
  }, 1400);
}
if (e2e.heroAct) {
  const a = e2e.heroAct;
  window.setInterval(() => {
    if (!uiBlocking) hero.play(a);
  }, 1500);
}
// `outfit=<id bộ>`: ép bộ trang phục ở render (xem thử bộ còn khóa như Trùm Rễ Đêm). Không ghi bản lưu.
const e2eOutfit: OutfitId | null = e2e.outfit;
const newRng = (): SeededRng => new SeededRng(e2eSeed ?? (Date.now() >>> 0)); // main được dùng đồng hồ
const nowIso = (): string => new Date().toISOString();

function closeHeroSelect(): void {
  heroSelect?.dispose();
  heroSelect = null;
}

function recoverScreen(): void {
  if (!session) return;
  const plan = planRecovery(session.getState(), { regionLoaded: current !== null, heroSelectOpen: heroSelect !== null });
  if (plan.kind === 'load-region') {
    closeHeroSelect();
    loadRegion(plan.regionId, plan.spawnId);
    uiBlocking = false;
    hud.setVisible(true);
    openTamingIfPending();
  } else if (plan.kind === 'hero-select') {
    showHeroSelect(session);
  }
}

function attach(s: Session): void {
  session = s;
  s.subscribe((n) => {
    if (n.type === 'save-failed') banner.show(n.reason);
    else if (n.type === 'applied' || n.type === 'pending-cleared') {
      banner.hide();
      if (n.type === 'pending-cleared') {
        heroSelect?.setBusy(false);
        recoverScreen(); // bỏ thao tác mà chưa có vùng nào: không để màn trống chặn input
      }
    }
    if (n.type === 'rejected' && !uiBlocking) showToast(uiRoot, n.reason);
    if (n.type !== 'applied') return;
    hud.setSeeds(n.state.persistent.inventory['hat-mua'] ?? 0);
    current?.setFlags(n.state.persistent.flags);
    current?.setTraces(n.state.persistent.traces);
    syncDungeon(n.state.persistent);
    for (const e of n.events) {
      if (e.kind === 'region-entered') {
        if (battleScreen) {
          // T-130 G4: thua trận về Trạm. Màn kết quả còn mở nên giữ sân 3D và vùng hiển thị để khung gục vòng cuối chiếu hết;
          // trạng thái core đã đổi, phần hiển thị đổi vùng khi màn kết quả đóng (onDone).
          pendingRegion = { id: e.regionId, spawn: e.spawnId };
        } else {
          loadRegion(e.regionId, e.spawnId);
          uiBlocking = false;
          hud.setVisible(true);
        }
      } else if (e.kind === 'reward-claimed') {
        showToast(uiRoot, `+${e.amount} ${ITEM_NAMES[e.itemId] ?? e.itemId}`);
      } else if (e.kind === 'npc-talked') {
        showToast(uiRoot, e.lines.join(' '), 4000 + 2500 * e.lines.length);
      } else if (e.kind === 'hero-chosen') {
        closeHeroSelect();
      } else if (e.kind === 'duel-started') {
        openDuel(n.state);
      } else if (e.kind === 'encounter-started') {
        openBattle(n.state);
      } else if (e.kind === 'field-ability-used' && e.abilityId === 'chi-cong') {
        vfx.play('chi-cong', trail.position);
        uiBlocking = true;
        hud.setHint(null);
        const st = n.state;
        window.setTimeout(() => openChiCongScene(st), VfxLayer.duration('chi-cong') + 80); // để dải Chỉ Cổng chạy hết rồi mới mở bản đồ
      } else if (e.kind === 'field-ability-used' && e.abilityId === 'che-mua') {
        vfx.play('che-mua', trail.position);
      } else if (e.kind === 'field-ability-used' && e.abilityId === 'dung-bac') {
        // T-124/T-128: Dựng Bậc của Ốc (dải T-120 B) tại chân bậc của Gờ Đá; bậc đá mọc lên cùng lúc (RegionScene.setFlags).
        const at = current?.def.interactables.find((i) => i.id === e.obstacleId);
        vfx.play('dung-bac-oc', at ?? trail.position);
      } else if (e.kind === 'pet-tamed') {
        tameFxAt = encounterPoint(e.encounterId);
      } else if (e.kind === 'loans-returned') {
        const names = [...new Set(e.speciesIds.map((id) => getOwn(SPECIES, id)?.name ?? id))];
        // T-154: pet sở hữu được đưa vào ô của pet mượn thì báo luôn, để người chơi biết đội mới.
        const joined = e.joinedUids.map((uid) => {
          const sp = n.state.persistent.pets.find((x) => x.uid === uid)?.speciesId;
          return (sp === undefined ? undefined : getOwn(SPECIES, sp)?.name) ?? uid;
        });
        const tail = joined.length > 0 ? ` ${joined.join(', ')} vào đội.` : '';
        showToast(uiRoot, `Đã trả ${names.join(', ')} cho Diệp.${tail}`, joined.length > 0 ? 6000 : 4000);
      } else if (e.kind === 'pet-upgraded' && e.lines) {
        showToast(uiRoot, e.lines.join(' '), 4000 + 2500 * e.lines.length);
      } else if (e.kind === 'npc-rescued') {
        // T-140 (M6 §5): móc sau boss đã cứu Nhạn. Màn trận (nào cũng vậy) còn mở thì để sau khi đóng.
        const t = storyToast(e);
        if (t && battleScreen) pendingStories.push(t);
        else if (t) showToast(uiRoot, t.text, t.ms);
      } else if (e.kind === 'dungeon-entered' && e.lines.length > 0) {
        // T-137 (M6 §1): lần đầu vào hang, một câu của Nhà Chinh Phục về dấu khắc của Nhạn; bộ Trùm Rễ Đêm mở theo cờ.
        showToast(uiRoot, `${e.lines.join(' ')} (Mở bộ Trùm Rễ Đêm trong Tủ đồ.)`, 4000 + 2500 * e.lines.length);
      }
    }
    battleScreen?.update(n.state, n.events);
    tamingScreen?.update(n.state, n.events);
    partyScreen?.update(n.state, n.events);
    outfitScreen?.update(n.state, n.events);
    daiScreen?.update(n.state, n.events);
    brazierScreen?.update(n.state, n.events);
    if (battleScreen || tamingScreen || partyScreen || outfitScreen || daiScreen || mapScreen || ketDemo || brazierScreen) {
      uiBlocking = true; // region-entered (thua về Trạm) vừa mở khóa: màn trận vẫn đang chờ người chơi
      hud.setHint(null);
    }
  });
}

function showHeroSelect(s: Session): void {
  uiBlocking = true;
  hud.setVisible(false);
  const e2eBody: HeroBody | null = e2e.hero; // T-118: e2e chọn sẵn
  const hs = new HeroSelect({
    ...(e2eBody ? { initialBody: e2eBody } : {}),
    onStart: (body: HeroBody, calling: HeroCalling) => {
      hs.setBusy(true);
      hs.setMessage('');
      void s.dispatch({ kind: 'ChooseHero', body, calling }).then((o) => {
        if (o.status === 'rejected') {
          hs.setMessage(o.reason);
          hs.setBusy(false);
        }
      });
    },
  });
  heroSelect = hs;
  uiRoot.append(hs.el);
}

function startNew(): void {
  loadError?.dispose();
  loadError = null;
  const s = createSession({ store, rng: newRng(), now: nowIso });
  attach(s);
  showHeroSelect(s);
}

const plan = planBoot(loadGame(store));
if (plan.screen === 'load-error') {
  loadError = new LoadErrorScreen({ reason: plan.reason, canStartNew: plan.canStartNew, onStartNew: startNew });
  uiRoot.append(loadError.el);
} else if (plan.screen === 'hero-select') {
  const s = createSession({ store, rng: newRng(), now: nowIso, ...(plan.initial ? { initial: plan.initial } : {}) });
  attach(s);
  showHeroSelect(s);
  if (plan.toast) showToast(uiRoot, plan.toast);
} else {
  const s = createSession({ store, rng: newRng(), now: nowIso, initial: plan.state });
  attach(s);
  loadRegion(plan.regionId, plan.spawnId);
  uiBlocking = false;
  hud.setSeeds(plan.state.persistent.inventory['hat-mua'] ?? 0);
  hud.setVisible(true);
  openTamingIfPending(); // tải lại giữa lúc chờ thuần hóa: về lại màn thuần hóa
  if (plan.toast) showToast(uiRoot, plan.toast);
  for (const t of plan.stories ?? []) showToast(uiRoot, t.text, t.ms); // T-140: bản lưu cũ được bù móc sau boss
}

function dispatchCmd(cmd: GameCommand): ReturnType<Session['dispatch']> {
  return (session as Session).dispatch(cmd);
}

function openBattle(state: GameState): void {
  const battle = state.session.battle;
  if (!battle || battleScreen) return;
  uiBlocking = true;
  hud.setHint(null);
  openStage(battle);
  const screen = new BattleScreen(battle, {
    dispatch: dispatchCmd,
    onView: (v) => stage?.setView(v),
    onRound: (events) => stage?.play(events),
    stageBusy: () => stage?.busy ?? false,
    onFastForward: () => stage?.fastForward(),
    onDone: battleClosed,
  });
  battleScreen = screen;
  uiRoot.append(screen.el);
}

/** Màn trận vừa đóng: gỡ sân, đổi vùng đã hoãn, phát lời còn chờ, rồi mở thuần hóa nếu có. */
function battleClosed(): void {
  closeStage();
  battleScreen = null;
  uiBlocking = false;
  if (pendingRegion) {
    const r = pendingRegion;
    pendingRegion = null;
    loadRegion(r.id, r.spawn);
    hud.setVisible(true);
  }
  for (const t of pendingStories.splice(0)) showToast(uiRoot, t.text, t.ms);
  openTamingIfPending();
}

/** T-159. Trận 1v1: sân 2D phủ kín cảnh, nên cảnh 3D ngừng vẽ tới khi trận đóng. */
function openDuel(state: GameState): void {
  const duel = state.session.duel;
  if (!duel || battleScreen) return;
  uiBlocking = true;
  hud.setHint(null);
  const inCave = roomOf(getOwn(ENCOUNTERS, duel.encounterId)?.regionId ?? '', GAME_DATA.dungeons) !== undefined;
  const scene = inCave ? 'hang' : 'ngoai';
  const screen = new DuelScreen(duel, {
    dispatch: dispatchCmd,
    stage: new DuelStage(duel, scene),
    scene,
    onDone: () => {
      renderer.start();
      battleClosed();
    },
  });
  renderer.stop();
  battleScreen = screen;
  uiRoot.append(screen.el);
}

function openTamingIfPending(): void {
  if (!session || tamingScreen || battleScreen) return;
  const state = session.getState();
  if (!state.persistent.pendingTaming) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new TamingScreen(state, {
    dispatch: dispatchCmd,
    onDone: () => {
      tamingScreen = null;
      uiBlocking = false;
      if (tameFxAt) vfx.play('thuan-hoa', tameFxAt);
      tameFxAt = null;
    },
    onArrange: () => openParty('doi'),
    overlayOpen: () => partyScreen !== null,
  });
  tamingScreen = screen;
  uiRoot.append(screen.el);
}

/** Mở menu Đội ('doi') hoặc bàn chăm pet ('cham'). Khi mở từ màn thuần hóa, đóng xong vẫn ở màn đó. */
function openParty(mode: 'doi' | 'cham'): void {
  if (!session || partyScreen || outfitScreen || battleScreen || !session.getState().persistent.hero) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new PartyScreen(session.getState(), {
    mode,
    dispatch: dispatchCmd,
    onClose: () => {
      partyScreen = null;
      uiBlocking = battleScreen !== null || tamingScreen !== null;
    },
  });
  partyScreen = screen;
  uiRoot.append(screen.el);
}

/** Tủ đồ (phím T): đổi trang phục, ngoài trận và ngoài các màn khác. */
function openOutfit(): void {
  if (!session || outfitScreen || uiBlocking || busy || !session.getState().persistent.hero) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new OutfitScreen(session.getState(), {
    dispatch: dispatchCmd,
    onClose: () => {
      outfitScreen = null;
      uiBlocking = false;
    },
  });
  outfitScreen = screen;
  uiRoot.append(screen.el);
}

/** Màn Đài Dò Vết (E ở `dai-do-vet`). */
function openDai(): void {
  if (!session || daiScreen || mapScreen || ketDemo || battleScreen || tamingScreen || partyScreen || outfitScreen || !session.getState().persistent.hero) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new DaiDoVetScreen(session.getState(), {
    dispatch: dispatchCmd,
    onOpenMap: () => {
      daiScreen = null;
      uiBlocking = false;
      openMap();
    },
    onClose: () => {
      daiScreen = null;
      uiBlocking = false;
    },
  });
  daiScreen = screen;
  uiRoot.append(screen.el);
}

/** Menu Đài Lửa Tinh (E ở `brazier`, T-137): thắp/nghỉ (hồi đầy, lưu), về cửa hang. */
function openBrazier(brazierId: string): void {
  if (!session || brazierScreen || uiBlocking || busy || !session.getState().persistent.hero) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new BrazierScreen(session.getState(), brazierId, {
    dispatch: dispatchCmd,
    onClose: () => {
      brazierScreen = null;
      uiBlocking = false;
    },
  });
  brazierScreen = screen;
  uiRoot.append(screen.el);
}

/** Bản đồ M, ngoài trận và ngoài các màn khác. */
function openMap(): void {
  if (!session || daiScreen || mapScreen || ketDemo || uiBlocking || battleScreen || tamingScreen || partyScreen || outfitScreen || !session.getState().persistent.hero) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new MapScreen(session.getState(), {
    onClose: () => {
      mapScreen = null;
      uiBlocking = false;
    },
  });
  mapScreen = screen;
  uiRoot.append(screen.el);
}

/** Chỉ Cổng vừa dùng (T-081): cảnh mở bản đồ tạm, rồi màn kết demo. Tải lại không phát lại (chỉ chạy theo sự kiện). */
function openChiCongScene(state: GameState): void {
  if (mapScreen || ketDemo) return;
  uiBlocking = true;
  hud.setHint(null);
  const screen = new MapScreen(state, {
    onClose: () => undefined,
    reveal: {
      onContinue: () => {
        mapScreen = null;
        const k = new KetDemoScreen(session?.getState() ?? state, {
          onContinue: () => {
            ketDemo = null;
            uiBlocking = false;
          },
        });
        ketDemo = k;
        uiRoot.append(k.el);
      },
    },
  });
  mapScreen = screen;
  uiRoot.append(screen.el);
}

// Phím P mở/đóng menu Đội, R gọi/thu pet đi theo (chỉ ngoài menu, không khi đang trận/thuần hóa).
window.addEventListener('keydown', (e) => {
  if (e.repeat || !session) return;
  if (e.code === 'KeyM') {
    if (mapScreen && !mapScreen.isScene) mapScreen.close();
    else if (daiScreen) daiScreen.openMap();
    else if (!uiBlocking && !busy) openMap();
  } else if (e.code === 'KeyP') {
    if (partyScreen) partyScreen.close();
    else if (!uiBlocking && !busy) openParty('doi');
  } else if (e.code === 'KeyT') {
    if (outfitScreen) outfitScreen.close();
    else openOutfit();
  } else if (e.code === 'KeyR' && !uiBlocking && !busy) {
    busy = true;
    void dispatchCmd({ kind: 'ToggleFollower' }).finally(() => {
      busy = false;
    });
  }
});

// Phím E: tương tác với vật gần nhất. Bỏ qua phím giữ (repeat) và khóa khi lệnh trước chưa xong.
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyE' || e.repeat || busy || uiBlocking || !session || !nearest) return;
  if (nearest.kind === 'care-bench') {
    openParty('cham');
    return;
  }
  if (nearest.kind === 'trace-shrine') {
    openDai();
    return;
  }
  if (nearest.kind === 'brazier') {
    openBrazier(nearest.id);
    return;
  }
  const cmd: GameCommand | null =
    nearest.kind === 'encounter' && current
      ? { kind: 'StartEncounter', encounterId: encounterIdAt(current.def, nearest.id), mode: e2e.oldBattle ? 'ba-o' : 'mot-mot' }
      : commandFor(nearest, session.getState().persistent, current ? { region: current.def, pos } : undefined);
  if (!cmd) return;
  busy = true;
  void session.dispatch(cmd).finally(() => {
    busy = false;
  });
});

installProbe(window, window.location.search, {
  regionId: () => current?.def.id ?? null,
  hero: () => pos,
  heroY: () => heroY,
  nearest: () => nearest?.id ?? null,
  uiBlocking: () => uiBlocking,
  follower: () => (followerView ? { x: trail.position.x, z: trail.position.z, visible: followerView.group.visible } : null),
  heroBody: () => session?.getState().persistent.hero?.body ?? null,
  heroModel: () => hero.bodyId,
  outfit: () => {
    const p = session?.getState().persistent;
    return { worn: p?.hero ? heroOutfit(p.hero) : null, model: hero.outfitId, unlocked: p ? outfitRows(p).filter((r) => r.unlocked).map((r) => r.id) : [] };
  },
  stage: () => stage?.info() ?? null,
  duel: () => (battleScreen instanceof DuelScreen ? battleScreen.info() : null),
  vfx: () => ({ active: vfx.active(), played: [...vfx.history()], held: vfx.heldKeys() }),
  gait: () => ({ hero: hero.gait, follower: followerView?.gait ?? null, heroShown: hero.group.visible }),
  npcs: () => current?.visibleNpcs() ?? [],
  npcGround: () => current?.npcGroundColors() ?? {},
  screen: () => (brazierScreen ? 'dai-lua' : ketDemo ? 'ket-demo' : outfitScreen ? 'tu-do' : mapScreen ? 'ban-do' : daiScreen ? 'dai-do-vet' : partyScreen ? 'doi' : battleScreen ? 'tran' : tamingScreen ? 'thuan-hoa' : 'kham-pha'),
  rendererInfo: () => ({
    geometries: renderer.gl.info.memory.geometries,
    textures: renderer.gl.info.memory.textures,
    programs: renderer.gl.info.programs?.length ?? 0,
  }),
});

if (import.meta.env.DEV) {
  (window as unknown as { __dcvg: unknown }).__dcvg = {
    renderer,
    cache,
    loadRegion,
    get session() {
      return session;
    },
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
