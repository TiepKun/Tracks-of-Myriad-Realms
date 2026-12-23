import { h } from './dom';

// T-160: mọi toast của một khung giao diện nằm trong một hộp chung xếp dọc (cái mới ở dưới cái cũ).
// Cái hết hạn bị gỡ thì các cái còn lại dồn lên; hộp trống thì bỏ. Hộp không bắt chuột và có chiều cao tối đa
// để không chạm dòng gợi ý phím dưới đáy.
const MAX_TOASTS = 3; // đầy thì gỡ cái cũ nhất để cái mới không bị cắt
const stacks = new WeakMap<HTMLElement, HTMLElement>();

function stackOf(root: HTMLElement): HTMLElement {
  const found = stacks.get(root);
  if (found && found.parentNode === root) return found;
  const stack = h('div', 'dc-toasts');
  root.append(stack);
  stacks.set(root, stack);
  return stack;
}

export function showToast(root: HTMLElement, text: string, ms = 4000): void {
  const stack = stackOf(root);
  while (stack.children.length >= MAX_TOASTS) stack.firstElementChild?.remove();
  const t = h('div', 'dc-toast', text);
  stack.append(t);
  setTimeout(() => {
    t.remove(); // đã bị gỡ sớm thì no-op
    if (stack.children.length === 0) {
      stack.remove();
      if (stacks.get(root) === stack) stacks.delete(root);
    }
  }, ms);
}
