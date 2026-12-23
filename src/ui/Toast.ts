import { h } from './dom';

// T-160: mọi toast của một khung giao diện nằm trong một hộp chung xếp dọc (cái mới ở dưới cái cũ).
// Cái hết hạn bị gỡ thì các cái còn lại dồn lên; hộp trống thì bỏ. Hộp không bắt chuột và có chiều cao tối đa
// để không chạm dòng gợi ý phím dưới đáy.
const MAX_TOASTS = 3; // đầy thì gỡ cái hết hạn sớm nhất (không gỡ lời cứu 16,5 s)
const stacks = new WeakMap<HTMLElement, HTMLElement>();

function stackOf(root: HTMLElement): HTMLElement {
  const found = stacks.get(root);
  if (found && found.parentNode === root) return found;
  const stack = h('div', 'dc-toasts');
  root.append(stack);
  stacks.set(root, stack);
  return stack;
}

const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/** Cái hết hạn sớm nhất trong hộp, bỏ qua `keep` (toast vừa thêm). */
function soonest(stack: HTMLElement, keep?: HTMLElement): HTMLElement | null {
  let best: HTMLElement | null = null;
  for (const c of Array.from(stack.children) as HTMLElement[]) {
    if (c === keep) continue;
    if (!best || Number(c.dataset.deadline) < Number(best.dataset.deadline)) best = c;
  }
  return best;
}

function drop(stack: HTMLElement, t: HTMLElement): void {
  const timer = timers.get(t);
  if (timer !== undefined) clearTimeout(timer);
  t.remove();
}

function arm(root: HTMLElement, stack: HTMLElement, t: HTMLElement, ms: number): void {
  const old = timers.get(t);
  if (old !== undefined) clearTimeout(old);
  const now = Date.now();
  const prev = Number(t.dataset.deadline);
  const deadline = Number.isFinite(prev) && t.dataset.deadline !== undefined ? Math.max(prev, now + ms) : now + ms; // gia hạn không rút ngắn
  t.dataset.deadline = String(deadline);
  timers.set(
    t,
    setTimeout(() => {
      t.remove(); // đã bị gỡ sớm thì no-op
      if (stack.children.length === 0) {
        stack.remove();
        if (stacks.get(root) === stack) stacks.delete(root);
      }
    }, deadline - now),
  );
}

export function showToast(root: HTMLElement, text: string, ms = 4000): void {
  const stack = stackOf(root);
  const same = (Array.from(stack.children) as HTMLElement[]).find((c) => c.textContent === text);
  if (same) {
    arm(root, stack, same, ms); // trùng chữ: gia hạn, không nhân bản
    return;
  }
  while (stack.children.length >= MAX_TOASTS) {
    const victim = soonest(stack);
    if (!victim) break;
    drop(stack, victim);
  }
  const t = h('div', 'dc-toast', text);
  stack.append(t);
  arm(root, stack, t, ms);
  // Hộp có chiều cao tối đa: quá thì gỡ dần cái hết hạn sớm nhất, giữ ít nhất cái mới nhất.
  while (stack.children.length > 1 && stack.scrollHeight > stack.clientHeight + 1) {
    const victim = soonest(stack, t);
    if (!victim) break;
    drop(stack, victim);
  }
}
