#!/usr/bin/env bash
# Gọi Codex không tương tác theo tầng model.
# Cách dùng:
#   scripts/codex/run.sh <tầng> <read-only|workspace-write> <file-đề-bài> <ID-việc> [ảnh ...]
# Tầng: dot | sol61 | sol62 | astra
# astra chỉ chạy khi dòng <ID-việc> trong docs/TODO.md có "codex:astra" (PM đã duyệt).
set -euo pipefail

if [ "$#" -lt 4 ]; then
  sed -n '2,7p' "$0"; exit 2
fi

tier="$1"; sandbox="$2"; task_file="$3"; task_id="$4"; shift 4
root="$(git rev-parse --show-toplevel)"
# shellcheck source=/dev/null
. "$root/scripts/codex/models.env"

case "$tier" in
  dot)   model="$CODEX_MODEL_DOT" ;;
  sol61) model="$CODEX_MODEL_SOL61" ;;
  sol62) model="$CODEX_MODEL_SOL62" ;;
  astra)
    model="$CODEX_MODEL_ASTRA"
    if ! grep -F "$task_id ·" "$root/docs/TODO.md" | grep -q "codex:astra"; then
      echo "Từ chối: $task_id chưa được PM duyệt dùng astra (thiếu 'codex:astra' trong docs/TODO.md)." >&2
      exit 3
    fi ;;
  *) echo "Tầng không hợp lệ: $tier (dot|sol61|sol62|astra)" >&2; exit 2 ;;
esac

case "$sandbox" in read-only|workspace-write) ;; *)
  echo "Sandbox phải là read-only hoặc workspace-write" >&2; exit 2 ;; esac

[ -f "$task_file" ] || { echo "Không thấy file đề bài: $task_file" >&2; exit 2; }

img_args=()
for img in "$@"; do img_args+=(-i "$img"); done

mkdir -p "$root/.codex-tasks"
start="$(date +%Y-%m-%dT%H:%M:%S)"
set +e
codex exec -C "$root" -m "$model" -s "$sandbox" ${img_args[@]+"${img_args[@]}"} "$(cat "$task_file")" < /dev/null
code=$?
set -e
printf '%s\t%s\t%s\t%s\t%s\texit=%s\n' "$start" "$task_id" "$tier" "$model" "$task_file" "$code" >> "$root/.codex-tasks/log.tsv"
exit "$code"
