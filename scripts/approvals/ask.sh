#!/usr/bin/env bash
# PM hỏi người dùng qua dashboard. Người dùng chọn rồi bấm Gửi trên dashboard;
# câu trả lời về nhánh origin/claude/approvals. Đọc bằng scripts/approvals/wait.sh.
#
# Cách dùng:
#   scripts/approvals/ask.sh <khóa> "<câu hỏi>" "<A>|<nhãn A>|<giải thích>" "<B>|<nhãn B>|<giải thích>" ... [--de-xuat A]
# Ví dụ:
#   scripts/approvals/ask.sh T-040-combat "Chọn nhịp combat?" "A|Nhanh|1 vòng 3 giây" "B|Chậm|1 vòng 6 giây" --de-xuat A
# Dashboard luôn thêm lựa chọn "Phương án khác" kèm ô góp ý. Câu hỏi đề xuất hình ảnh
# (docs/art/proposals/*/proposal.json) tự hiện trên dashboard, không cần ask.sh.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"; cd "$root"
[ "$#" -ge 3 ] || { sed -n '2,9p' "$0"; exit 2; }
key="$1"; question="$2"; shift 2
case "$key" in *[!A-Za-z0-9._-]*) echo "Khóa chỉ gồm chữ, số, . _ -" >&2; exit 2 ;; esac
python3 - "$key" "$question" "$@" <<'PY'
import json, sys, datetime, os
key, q, rest = sys.argv[1], sys.argv[2], sys.argv[3:]
rec, opts = None, []
i = 0
while i < len(rest):
    a = rest[i]
    if a == "--de-xuat" and i + 1 < len(rest):
        rec = rest[i + 1]; i += 2; continue
    parts = (a.split("|") + ["", ""])[:3]
    opts.append({"key": parts[0].strip(), "label": parts[1].strip() or parts[0].strip(), "detail": parts[2].strip()})
    i += 1
out = {"key": key, "question": q, "options": opts, "recommended": rec,
       "asked": datetime.datetime.now().astimezone().isoformat(timespec="seconds")}
os.makedirs("docs/dashboard/questions", exist_ok=True)
json.dump(out, open(f"docs/dashboard/questions/{key}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"Đã ghi câu hỏi {key}.")
PY
scripts/dashboard/publish.sh
echo "Chờ trả lời: scripts/approvals/wait.sh $key (chạy nền)."
