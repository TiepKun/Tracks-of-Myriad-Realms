#!/usr/bin/env bash
# Chờ câu trả lời người dùng gửi từ dashboard cho một khóa (câu hỏi ask.sh hoặc thư mục đề xuất).
# Câu trả lời nằm ở origin/claude/approvals:approvals/<khóa>.json, bản sao ở .claude/approvals/.
#
# Cách dùng:  scripts/approvals/wait.sh <khóa> [số-phút-tối-đa, mặc định 480]
# Thoát 0 và in JSON khi có trả lời; thoát 3 khi hết giờ chờ. Chạy nền (run_in_background)
# để PM được báo khi có trả lời. PM không làm tiếp phần phụ thuộc câu hỏi trước khi có trả lời.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"; cd "$root"
key="${1:?thiếu khóa}"; max="${2:-480}"
cache="$root/.claude/approvals"; mkdir -p "$cache"
deadline=$(( $(date +%s) + max * 60 ))
while :; do
  if [ -s "$cache/$key.json" ]; then cat "$cache/$key.json"; echo; exit 0; fi
  if git fetch -q origin claude/approvals 2>/dev/null && \
     git cat-file -e "FETCH_HEAD:approvals/$key.json" 2>/dev/null; then
    git show "FETCH_HEAD:approvals/$key.json" > "$cache/$key.json"
    cat "$cache/$key.json"; echo; exit 0
  fi
  [ "$(date +%s)" -lt "$deadline" ] || { echo "Chưa có trả lời cho $key sau $max phút." >&2; exit 3; }
  sleep 60
done
