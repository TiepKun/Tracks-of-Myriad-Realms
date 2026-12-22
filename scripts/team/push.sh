#!/usr/bin/env bash
# Đẩy trạng thái đội lên GitHub: TODO, PROGRESS và đề xuất hình ảnh.
# Không đụng tới code hay file khác đang sửa dở.
#
# Cách dùng:  scripts/team/push.sh            # commit + push ngay
#             scripts/team/push.sh --dry-run  # chỉ in những gì sẽ commit
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
cd "$root"

paths=(docs/TODO.md docs/PROGRESS.md docs/art)
existing=()
for p in "${paths[@]}"; do [ -e "$p" ] && existing+=("$p"); done

# Thư mục đề xuất chưa có proposal.json là việc artist đang làm dở: không đẩy lên.
excludes=()
for d in docs/art/proposals/*/; do
  [ -d "$d" ] || continue
  [ -f "$d/proposal.json" ] || excludes+=(":(exclude)${d%/}")
done
excludes+=(":(exclude)docs/art/proposals/*/.codex-tasks")
existing+=("${excludes[@]}")

changes="$(git status --porcelain -- "${existing[@]}")"
if [ -z "$changes" ]; then echo "Không có gì mới."; exit 0; fi

if [ "${1:-}" = "--dry-run" ]; then printf '%s\n' "$changes"; exit 0; fi

branch="$(git rev-parse --abbrev-ref HEAD)"
git add -- "${existing[@]}"
git commit -q -m "trạng thái: cập nhật $(date '+%Y-%m-%d %H:%M')" -- "${existing[@]}"

if ! git push -q origin "$branch" 2>/dev/null; then
  # Nhánh xa có commit mới: kéo về rồi đẩy lại.
  git pull -q --rebase --autostash origin "$branch"
  git push -q origin "$branch"
fi
echo "Đã đẩy lên $branch ($(git rev-parse --short HEAD))."
