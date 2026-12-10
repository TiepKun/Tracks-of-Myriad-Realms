import { h } from './dom';

export function showToast(root: HTMLElement, text: string, ms = 4000): void {
  const t = h('div', 'dc-toast', text);
  root.append(t);
  setTimeout(() => t.remove(), ms);
}
