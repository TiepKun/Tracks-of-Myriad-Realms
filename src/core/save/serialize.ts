import type { GameState, PersistentState } from '../state/types';
import { LATEST_VERSION, type SaveLatest } from './types';

/** `savedAt` (ISO) do tầng ngoài truyền vào: core không đọc đồng hồ. */
export function toSave(state: GameState, savedAt: string): SaveLatest {
  return { version: LATEST_VERSION, savedAt, ...state.persistent };
}

export function serialize(save: SaveLatest): string {
  return JSON.stringify(save);
}

/** Bỏ `version` và `savedAt`, giữ phần bền. */
export function fromSave(save: SaveLatest): PersistentState {
  const { version: _v, savedAt: _s, ...persistent } = save;
  return persistent;
}
