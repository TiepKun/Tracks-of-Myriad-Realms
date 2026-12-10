import type { Rng } from '../core/rng';
import { serialize, toSave } from '../core/save/serialize';
import { SAVE_KEY, type SaveStore } from '../core/save/types';
import { createInitialState } from '../core/state/initial';
import { applyCommand } from '../core/state/apply';
import type { CommandResult, GameCommand, GameEvent, GameState } from '../core/state/types';

export type SessionNotice =
  | { type: 'applied'; command: GameCommand; state: GameState; events: GameEvent[] }
  | { type: 'rejected'; command: GameCommand; reason: string }
  | { type: 'save-failed'; command: GameCommand; reason: string }
  | { type: 'pending-cleared'; command: GameCommand };

export type DispatchOutcome =
  | { status: 'applied'; events: GameEvent[] }
  | { status: 'rejected'; reason: string }
  | { status: 'save-failed'; reason: string };

export interface PendingSave {
  command: GameCommand;
  reason: string;
}

export interface SessionOptions {
  store: SaveStore;
  rng: Rng;
  /** Trả chuỗi ISO. Tiêm từ ngoài để game/ không phụ thuộc đồng hồ. */
  now: () => string;
  initial?: GameState;
}

export interface Session {
  getState(): GameState;
  /** Lệnh ghi lỗi đang chờ Thử lại hoặc bỏ, null nếu không có. */
  getPendingSave(): PendingSave | null;
  dispatch(cmd: GameCommand): Promise<DispatchOutcome>;
  retrySave(): Promise<DispatchOutcome>;
  /** Bỏ kết quả chưa ghi được; state giữ nguyên bản cũ. */
  discardPending(): void;
  subscribe(listener: (n: SessionNotice) => void): () => void;
}

export const PENDING_REJECT_REASON = 'Chưa ghi được bản lưu. Hãy Thử lại hoặc bỏ thao tác trước.';

type PersistedOk = Extract<CommandResult, { ok: true }>;

export function createSession(opts: SessionOptions): Session {
  const { store, rng, now } = opts;
  let state: GameState = opts.initial ?? createInitialState();
  let pending: { command: GameCommand; result: PersistedOk; reason: string } | null = null;
  const listeners = new Set<(n: SessionNotice) => void>();

  // Mỗi listener chạy trong try/catch riêng: một listener lỗi không chặn listener khác, và không làm
  // dispatch reject khi lệnh đã ghi + áp thành công (state đã đổi, báo lỗi sai sẽ khiến UI Thử lại nhầm).
  const emit = (n: SessionNotice): void => {
    for (const l of [...listeners]) {
      try {
        l(n);
      } catch (e) {
        console.error('[session] listener ném lỗi khi nhận thông báo', n.type, e);
      }
    }
  };

  // Hàng đợi tuần tự: một việc xong hẳn (kể cả phát sự kiện) mới tới việc sau.
  // Lệnh gửi từ trong listener cũng vào cuối hàng, không chạy chồng lên.
  const queue: Array<() => void> = [];
  let draining = false;
  const enqueue = <T>(job: () => T): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      queue.push(() => {
        try {
          resolve(job());
        } catch (e) {
          reject(e);
        }
      });
      if (draining) return;
      draining = true;
      try {
        for (let next = queue.shift(); next; next = queue.shift()) next();
      } finally {
        draining = false;
      }
    });

  const commit = (command: GameCommand, result: PersistedOk): DispatchOutcome => {
    state = result.state;
    emit({ type: 'applied', command, state, events: result.events });
    return { status: 'applied', events: result.events };
  };

  /** Ghi `result` rồi mới áp. Lỗi ghi: giữ state cũ, nhớ kết quả này để Thử lại. */
  const persistAndCommit = (command: GameCommand, result: PersistedOk): DispatchOutcome => {
    const w = store.write(SAVE_KEY, serialize(toSave(result.state, now())));
    if (!w.ok) {
      pending = { command, result, reason: w.reason };
      emit({ type: 'save-failed', command, reason: w.reason });
      return { status: 'save-failed', reason: w.reason };
    }
    pending = null;
    return commit(command, result);
  };

  const reject = (command: GameCommand, reason: string): DispatchOutcome => {
    emit({ type: 'rejected', command, reason });
    return { status: 'rejected', reason };
  };

  const run = (command: GameCommand): DispatchOutcome => {
    if (pending) return reject(command, PENDING_REJECT_REASON);
    const result = applyCommand(state, command, { rng });
    if (!result.ok) return reject(command, result.reason);
    return result.persist ? persistAndCommit(command, result) : commit(command, result);
  };

  return {
    getState: () => state,
    getPendingSave: () => (pending ? { command: pending.command, reason: pending.reason } : null),
    dispatch: (cmd) => enqueue(() => run(cmd)),
    retrySave: () =>
      enqueue((): DispatchOutcome => {
        if (!pending) return { status: 'rejected', reason: 'Không có bản lưu nào đang chờ ghi lại.' };
        // Ghi lại đúng kết quả đã tính: không gọi applyCommand, không chạm rng.
        return persistAndCommit(pending.command, pending.result);
      }),
    discardPending: () => {
      void enqueue(() => {
        if (!pending) return;
        const { command } = pending;
        pending = null;
        emit({ type: 'pending-cleared', command });
      });
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}
