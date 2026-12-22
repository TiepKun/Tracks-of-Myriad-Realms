#!/usr/bin/env bash
# Gọi Codex không tương tác theo tầng model khai báo trong scripts/codex/tiers.conf.
# Cách dùng:
#   scripts/codex/run.sh <tầng> <read-only|workspace-write> <file-đề-bài> <ID-việc> [ảnh ...]
#   scripts/codex/run.sh --list        # in các tầng hiện có
# Tầng có "cần PM duyệt = co" chỉ chạy khi dòng <ID-việc> trong docs/TODO.md có "codex:<tầng>".
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
conf="$root/scripts/codex/tiers.conf"

tiers() { grep -v '^[[:space:]]*#' "$conf" | grep '|' | awk -F'|' '{for(i=1;i<=NF;i++){gsub(/^[ \t]+|[ \t]+$/,"",$i)}; print $1"|"$2"|"$3"|"$4"|"$5}'; }

if [ "${1:-}" = "--list" ]; then
  tiers | awk -F'|' '{printf "%-13s %-16s suy-luận:%-6s duyệt:%-6s %s\n",$1,$2,($5==""?"mặc-định":$5),$3,$4}'; exit 0
fi
if [ "$#" -lt 4 ]; then sed -n '2,7p' "$0"; exit 2; fi

tier="$1"; sandbox="$2"; task_file="$3"; task_id="$4"; shift 4
line="$(tiers | awk -F'|' -v t="$tier" '$1==t' | head -n1)"
[ -n "$line" ] || { echo "Tầng không có trong tiers.conf: $tier" >&2; tiers | cut -d'|' -f1 >&2; exit 2; }
model="$(printf '%s' "$line" | cut -d'|' -f2)"
need="$(printf '%s' "$line" | cut -d'|' -f3)"
effort="$(printf '%s' "$line" | cut -d'|' -f5)"
effort_args=()
[ -n "$effort" ] && effort_args=(-c "model_reasoning_effort=\"$effort\"")

if [ "$need" = "co" ]; then
  if ! grep -F "$task_id ·" "$root/docs/TODO.md" | grep -q "codex:$tier"; then
    echo "Từ chối: $task_id chưa được PM duyệt dùng $tier (thiếu 'codex:$tier' trong docs/TODO.md)." >&2
    exit 3
  fi
fi

case "$sandbox" in read-only|workspace-write) ;; *)
  echo "Sandbox phải là read-only hoặc workspace-write" >&2; exit 2 ;; esac
[ -f "$task_file" ] || { echo "Không thấy file đề bài: $task_file" >&2; exit 2; }

img_args=()
for img in "$@"; do img_args+=(-i "$img"); done

mkdir -p "$root/.codex-tasks"
start="$(date +%Y-%m-%dT%H:%M:%S)"
stamp="$(date +%Y%m%d-%H%M%S)-$$"
events="$root/.codex-tasks/$task_id-$stamp.jsonl"
last_msg="$root/.codex-tasks/$task_id-$stamp.last.md"
set +e
# --json: sự kiện JSONL (có số token ở turn.completed) lưu vào .codex-tasks/; in câu trả lời cuối ra màn hình.
codex exec --json -o "$last_msg" -C "$root" -m "$model" ${effort_args[@]+"${effort_args[@]}"} -s "$sandbox" ${img_args[@]+"${img_args[@]}"} -- "$(cat "$task_file")" < /dev/null > "$events"
code=$?
set -e
[ -f "$last_msg" ] && cat "$last_msg"
# Cộng usage của mọi turn.completed: vào, vào từ cache, ra.
read -r tok_in tok_cache tok_out <<<"$(python3 - "$events" <<'PY' 2>/dev/null || echo "0 0 0"
import json, sys
i = c = o = 0
for line in open(sys.argv[1], encoding="utf-8", errors="replace"):
    try:
        e = json.loads(line)
    except Exception:
        continue
    if e.get("type") == "turn.completed":
        u = e.get("usage") or {}
        i += int(u.get("input_tokens") or 0)
        c += int(u.get("cached_input_tokens") or 0)
        o += int(u.get("output_tokens") or 0)
print(i, c, o)
PY
)"
echo "Token Codex: vào $tok_in (cache $tok_cache), ra $tok_out" >&2
printf '%s\t%s\t%s\t%s\t%s\texit=%s\n' "$start" "$task_id" "$tier${effort:+@$effort}" "$model" "$task_file" "$code" >> "$root/.codex-tasks/log.tsv"
# Bản sao cho dashboard (được commit): docs/dashboard/codex.tsv
mkdir -p "$root/docs/dashboard"
tsv="$root/docs/dashboard/codex.tsv"
[ -f "$tsv" ] || printf 'bat_dau\tket_thuc\tviec\ttang\tmodel\tde_bai\tma_thoat\ttok_vao\ttok_cache\ttok_ra\n' > "$tsv"
# File cũ có 7 cột: thêm tên 3 cột token vào dòng đầu (dòng cũ để trống token).
head -n1 "$tsv" | grep -q tok_vao || { { printf 'bat_dau\tket_thuc\tviec\ttang\tmodel\tde_bai\tma_thoat\ttok_vao\ttok_cache\ttok_ra\n'; tail -n +2 "$tsv"; } > "$tsv.tmp" && mv "$tsv.tmp" "$tsv"; }
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$start" "$(date +%Y-%m-%dT%H:%M:%S)" "$task_id" "$tier${effort:+@$effort}" "$model" "$task_file" "$code" "$tok_in" "$tok_cache" "$tok_out" >> "$tsv"
exit "$code"
