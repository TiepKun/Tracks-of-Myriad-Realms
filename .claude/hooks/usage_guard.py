#!/usr/bin/env python3
"""Chặn việc mới khi mức dùng 5 giờ hoặc tuần đạt 95%, cho tới khi người dùng chọn.

Đọc .claude/usage-limits.json (do .claude/statusline.py ghi). Với mỗi cửa sổ >= 95%:
- chưa hỏi: chặn (thoát 2) và bảo PM hỏi bằng scripts/approvals/ask.sh rồi chờ wait.sh;
- người dùng chọn "chay-het": cho chạy tới khi cửa sổ reset;
- người dùng chọn "tam-dung": chặn tới giờ reset (PM chạy scripts/approvals/sleep-until.sh).
Lệnh scripts/approvals/* và scripts/dashboard/publish.sh luôn được chạy.
Lỗi gì cũng cho qua (thoát 0) để không làm kẹt phiên.
"""
import json, os, sys, time, datetime

THRESHOLD = 95
NAMES = {"five_hour": ("5 giờ", "reset 5 giờ"), "seven_day": ("tuần", "reset tuần")}


def main():
    data = json.load(sys.stdin)
    root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    cmd = str((data.get("tool_input") or {}).get("command") or "")
    if data.get("tool_name") == "Bash" and any(s in cmd for s in ("scripts/approvals/", "scripts/dashboard/publish.sh", "git pull", "git fetch")):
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
        asked = os.path.exists(os.path.join(root, "docs", "dashboard", "questions", key + ".json"))
        step = "" if asked else (
            f'scripts/approvals/ask.sh {key} "Mức dùng {label} đã {round(pct)}% (reset lúc {when}). Làm gì tiếp?" '
            f'"chay-het|Chạy hết usage|Làm tiếp tới khi hết" "tam-dung|Tạm dừng đợi {reset_word}|Dừng tới {when} rồi chạy tiếp" --de-xuat tam-dung ; ')
        print(f"Dừng: mức dùng {label} đã {round(pct)}% (ngưỡng {THRESHOLD}%). "
              f"Ghi lại việc đang dở vào docs/TODO.md, rồi chạy {step}scripts/approvals/wait.sh {key} (chạy nền) và chờ người dùng chọn trên dashboard. "
              f"Nếu người dùng trả lời \"khac\", đọc ghi chú và làm theo.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    try:
        code = main()
    except Exception:
        code = 0
    sys.exit(code)
