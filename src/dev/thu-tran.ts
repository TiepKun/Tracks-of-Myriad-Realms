import '../ui/duel.css';
import './thu-tran.css';
import { ENCOUNTERS } from '../core/data/encounters';
import { GAME_DATA } from '../core/data/game-data';
import { SPECIES } from '../core/data/species';
import { createDuel, foeDefsOf, resolveTurn, TEAM_MAX } from '../core/duel';
import type { DuelState } from '../core/duel';
import { createInitialState } from '../core/state/initial';
import type { GameEvent, GameState } from '../core/state/types';
import { duelView } from '../game/pixel-view';
import type { DispatchOutcome } from '../game/session';
import { DuelStage } from '../render/duel/DuelStage';
import { DuelScreen } from '../ui/DuelScreen';
import { button, h } from '../ui/dom';
import { foeName } from '../ui/duel-model';

// T-159. Trang thử trận 1v1 (thu-tran.html): chọn đội và đối thủ rồi đánh ngay, không cần đi tới điểm gặp, không đụng bản lưu.
// Dùng đúng luật, sân và màn trận của game. `?tran=<điểm gặp>&doi=<loài,loài>` vào thẳng trận.

const root = document.getElementById('ui') as HTMLElement;
const PETS = Object.values(SPECIES).filter((s) => s.skillId !== undefined);
const FIGHTS = Object.values(ENCOUNTERS);
const faces = import.meta.glob<string>('../assets/duel-px/mat-*.png', { query: '?url', import: 'default', eager: true });

const params = new URLSearchParams(window.location.search);
let team = (params.get('doi') ?? 'cu-la-ban,nam-o,oc-bac-thang').split(',').filter((id) => PETS.some((p) => p.id === id)).slice(0, TEAM_MAX);
let fight = FIGHTS.find((e) => e.id === params.get('tran'))?.id ?? FIGHTS[0]!.id;

function start(): void {
  const enc = ENCOUNTERS[fight]!;
  const made = createDuel(enc, team.map((id) => {
    const sp = SPECIES[id]!;
    return { uid: id, speciesId: id, level: sp.hpByLevel.length, hp: sp.hpByLevel[sp.hpByLevel.length - 1]! };
  }), GAME_DATA);
  if (!made.ok) throw new Error(made.reason);
  let duel: DuelState = made.duel;
  const base = createInitialState();
  const scene = enc.elementCounter === true ? 'hang' : 'ngoai';
  const screen: DuelScreen = new DuelScreen(duel, {
    scene,
    stage: new DuelStage(duel, scene),
    dispatch: async (cmd): Promise<DispatchOutcome> => {
      if (cmd.kind !== 'SubmitTurn') return { status: 'rejected', reason: 'Trang thử chỉ nhận lệnh trận.' };
      const r = resolveTurn(duel, cmd.plan, GAME_DATA);
      if (!r.ok) return { status: 'rejected', reason: r.reason };
      const turn = duel.turn;
      duel = r.duel;
      const over = duel.phase === 'thang' || duel.phase === 'thua' ? duel.phase : null;
      const state: GameState = { ...base, session: { ...base.session, duel: over ? null : duel } };
      const events: GameEvent[] = [{ kind: 'turn-resolved', turn, events: r.events }];
      if (over) events.push({ kind: 'battle-ended', encounterId: enc.id, result: over });
      screen.update(state, events);
      return { status: 'applied', state, events } as DispatchOutcome;
    },
    onDone: pick,
  });
  root.replaceChildren(screen.el);
}

function pick(): void {
  const box = h('div', 'tt-box');
  const pets = h('div', 'tt-grid');
  const go = button('Vào trận', 'dcd-btn is-moves is-hot', start);
  const paint = (): void => {
    pets.replaceChildren(...PETS.map((p) => {
      const at = team.indexOf(p.id);
      const b = button('', 'tt-card', () => {
        team = at >= 0 ? team.filter((x) => x !== p.id) : [...team, p.id].slice(-TEAM_MAX);
        paint();
      });
      const img = h('img');
      img.src = faces[`../assets/duel-px/mat-${p.id}.png`] ?? '';
      img.alt = '';
      b.append(img, h('b', '', p.name), h('small', '', at < 0 ? 'Để ở nhà' : at === 0 ? 'Ra sân trước' : `Thứ ${at + 1}`));
      b.classList.toggle('is-on', at >= 0);
      b.setAttribute('aria-pressed', String(at >= 0));
      return b;
    }));
    go.disabled = team.length === 0;
    foes.replaceChildren(...FIGHTS.map((e) => {
      const defs = foeDefsOf(e);
      const names = defs.map((d) => foeName({ speciesId: d.speciesId, variant: d.variant ?? 'thuong' } as Parameters<typeof foeName>[0]));
      const b = button(names.join(', '), 'tt-foe', () => { fight = e.id; paint(); });
      b.append(h('small', '', e.elementCounter === true ? 'Hang Rễ Gai' : 'Ngoài trời'));
      b.classList.toggle('is-on', e.id === fight);
      b.setAttribute('aria-pressed', String(e.id === fight));
      return b;
    }));
  };
  const foes = h('div', 'tt-foes');
  box.append(h('h1', '', 'Thử trận 1v1'), h('h2', '', `Chọn tối đa ${TEAM_MAX} pet`), pets, h('h2', '', 'Chọn đối thủ'), foes, go);
  const page = h('div', 'dcd-screen tt-page');
  const fit = (): void => {
    const v = duelView();
    page.style.setProperty('--px', `${v.k / v.dpr}px`);
  };
  fit();
  window.onresize = fit;
  page.append(box);
  paint();
  root.replaceChildren(page);
}

if (params.has('tran')) start();
else pick();
