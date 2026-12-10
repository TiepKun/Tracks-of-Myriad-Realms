import { button, h } from './dom';

export interface LoadErrorOptions {
  reason: string;
  canStartNew: boolean;
  onStartNew: () => void;
}

/** Hiện khi không nạp được bản lưu. Bắt đầu mới cần xác nhận lần hai. */
export class LoadErrorScreen {
  readonly el = h('div', 'dc-screen');

  constructor(opts: LoadErrorOptions) {
    const panel = h('div', 'dc-panel');
    panel.append(h('h1', '', 'Không nạp được bản lưu'), h('p', 'dc-sub', opts.reason));
    const actions = h('div', 'dc-actions');
    const note = h('div', 'dc-msg');
    if (opts.canStartNew) {
      let confirming = false;
      const b = button('Bắt đầu phiên mới', 'dc-btn danger', () => {
        if (!confirming) {
          confirming = true;
          b.textContent = 'Xác nhận bắt đầu phiên mới';
          note.textContent = 'Bản lưu cũ đã được giữ ở bản sao dự phòng.';
          return;
        }
        b.disabled = true;
        opts.onStartNew();
      });
      actions.append(b);
    } else {
      note.textContent = 'Hãy tải lại trang. Nếu vẫn lỗi, kiểm tra quyền lưu trữ của trình duyệt; bản lưu cũ chưa bị đụng tới.';
    }
    panel.append(actions, note);
    this.el.append(panel);
  }

  dispose(): void {
    this.el.remove();
  }
}
