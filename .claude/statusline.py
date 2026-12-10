#!/usr/bin/env python3
"""Dòng trạng thái của Claude Code: in model, ngữ cảnh và mức dùng 5 giờ / 7 ngày.

Claude Code gửi JSON phiên vào stdin (có rate_limits với gói Pro/Max/Ultra).
Script lưu mức dùng vào .claude/usage-limits.json (không commit) để hook
usage_guard.py và log_activity.py đọc. Không bao giờ lỗi: thiếu dữ liệu thì in gọn.
"""
import json, os, sys, time

try:
    d = json.load(sys.stdin)
except Exception:
    d = {}
root = os.environ.get("CLAUDE_PROJECT_DIR") or (d.get("workspace") or {}).get("project_dir") or d.get("cwd") or os.getcwd()
rl = d.get("rate_limits") or {}
parts = [str((d.get("model") or {}).get("display_name") or "")]
ctx = (d.get("context_window") or {}).get("used_percentage")
if ctx is not None:
    parts.append(f"ngữ cảnh {round(ctx)}%")
names = {"five_hour": "5 giờ", "seven_day": "tuần"}
for k, label in names.items():
    w = rl.get(k) or {}
    p = w.get("used_percentage")
    if p is None:
        continue
    left = max(0, int(w.get("resets_at") or 0) - int(time.time()))
    reset = f"{left // 3600}g{left % 3600 // 60:02d}" if left else "?"
    warn = " ⚠" if p >= 95 else ""
    parts.append(f"{label} {round(p)}%{warn} (reset sau {reset})")
if rl:
    try:
        path = os.path.join(root, ".claude", "usage-limits.json")
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"at": int(time.time()), **{k: rl[k] for k in names if k in rl}}, f)
        os.replace(tmp, path)
    except Exception:
        pass
print(" · ".join(p for p in parts if p))
