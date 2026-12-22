#!/usr/bin/env python3
"""Chặn việc mới khi mức dùng 5 giờ hoặc tuần đạt 95%, cho tới khi người dùng chọn.

Đọc .claude/usage-limits.json (do .claude/statusline.py ghi). Với mỗi cửa sổ >= 95%:
- chưa có trả lời: chặn (thoát 2) và bảo PM hỏi người dùng trong chat, rồi ghi
  lựa chọn bằng scripts/approvals/answer-usage.sh;
- người dùng chọn "chay-het": cho chạy tới khi cửa sổ reset;
- người dùng chọn "tam-dung": chặn tới giờ reset (PM chạy scripts/approvals/sleep-until.sh).
Lệnh scripts/approvals/* và scripts/team/push.sh luôn được chạy.
Lỗi gì cũng cho qua (thoát 0) để không làm kẹt phiên.
"""
import json, os, sys, time, datetime

THRESHOLD = 95
NAMES = {"five_hour": ("5 giờ", "reset 5 giờ"), "seven_day": ("tuần", "reset tuần")}


def main():
    data = json.load(sys.stdin)
    root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    cmd = str((data.get("tool_input") or {}).get("command") or "")
    if data.get("tool_name") == "Bash" and any(s in cmd for s in ("scripts/approvals/", "scripts/team/push.sh", "git pull", "git fetch")):
        return 0
    try:
        lim = json.load(open(os.path.join(root, ".claude", "usage-limits.json"), encoding="utf-8"))
    except Exception:
        return 0
    now = time.time()
    if now - lim.get("at", 0) > 3 * 3600:  # số cũ, không tin
        return 0
    for win, (label, reset_word) in NAMES.items():
        w = lim.get(win) or {}
        pct, reset = w.get("used_percentage"), int(w.get("resets_at") or 0)
        if pct is None or pct < THRESHOLD or reset <= now:
            continue
        key = f"usage-{win}-{reset}"
        ans_path = os.path.join(root, ".claude", "approvals", key + ".json")
        when = datetime.datetime.fromtimestamp(reset).astimezone().strftime("%H:%M %d/%m")
        try:
            ans = json.load(open(ans_path, encoding="utf-8"))
        except Exception:
            ans = None
        if ans and ans.get("option") == "chay-het":
            continue
        if ans and ans.get("option") == "tam-dung":
            print(f"Người dùng chọn tạm dừng tới {reset_word} ({when}). Chạy nền: scripts/approvals/sleep-until.sh {reset}, rồi làm tiếp.", file=sys.stderr)
            return 2
        print(f"Dừng: mức dùng {label} đã {round(pct)}% (ngưỡng {THRESHOLD}%, reset lúc {when}). "
              f"Ghi việc đang dở vào docs/TODO.md, rồi hỏi người dùng trong chat (CLAUDE.md, mục 'Báo kết quả và duyệt trong chat'): "
              f"'Chạy hết usage' hay 'Tạm dừng đợi {reset_word}' (khuyên tạm dừng). Dừng và chờ trả lời, không tự chọn. "
              f"Khi người dùng đã trả lời: scripts/approvals/answer-usage.sh {key} <chay-het|tam-dung>. "
              f"Nếu trả lời khác, làm theo lời họ.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    try:
        code = main()
    except Exception:
        code = 0
    sys.exit(code)
