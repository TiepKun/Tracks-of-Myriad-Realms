import { button, h } from './dom';

export interface SaveErrorBannerOptions {
  onRetry: () => void;
  onDiscard: () => void;
}

/** Hiện khi ghi bản lưu lỗi. "Bỏ thay đổi" cần bấm hai lần để xác nhận. */
export class SaveErrorBanner {
  readonly el = h('div', 'dc-banner');
  private readonly text = h('span');
  private readonly retry: HTMLButtonElement;
  private readonly discard: HTMLButtonElement;
  private confirming = false;

  constructor(opts: SaveErrorBannerOptions) {
    this.el.hidden = true;
    this.el.setAttribute('role', 'alert');
    this.retry = button('Thử lại', 'dc-btn', opts.onRetry);
    this.discard = button('Bỏ thay đổi', 'dc-btn danger', () => {
      if (!this.confirming) {
        this.confirming = true;
        this.discard.textContent = 'Chắc chắn bỏ?';
        return;
      }
      this.reset();
      opts.onDiscard();
    });
    this.el.append(this.text, this.retry, this.discard);
  }

  show(reason: string): void {
    this.text.textContent = `Chưa lưu được tiến độ: ${reason}`;
    this.reset();
    this.el.hidden = false;
  }

  hide(): void {
    this.reset();
    this.el.hidden = true;
  }

  private reset(): void {
    this.confirming = false;
    this.discard.textContent = 'Bỏ thay đổi';
  }
}
