#!/usr/bin/env bash
# Kiểm đồng bộ giữa máy, GitHub và dashboard trước khi PM báo cáo.
# Chỉ đọc: kéo main, đọc nhánh claude/approvals, so với docs/art/CHOSEN.md và TODO.
# In ra: commit main ở máy/remote, câu trả lời dashboard chưa ghi về CHOSEN.md,
# đề xuất đang chờ duyệt, việc @user còn mở.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
cd "$root"

git pull -q --rebase --autostash origin main >/dev/null 2>&1 || echo "! git pull lỗi: kiểm bằng tay"
git fetch -q origin claude/approvals >/dev/null 2>&1 || true

echo "main máy:   $(git rev-parse --short HEAD)"
echo "main remote: $(git rev-parse --short origin/main)"
ahead="$(git rev-list --count origin/main..HEAD)"
[ "$ahead" != "0" ] && echo "! $ahead commit ở máy chưa đẩy lên GitHub"

echo
echo "== Câu trả lời trên dashboard (nhánh claude/approvals) chưa có trong CHOSEN.md"
missing=0
for f in $(git ls-tree --name-only origin/claude/approvals approvals/ 2>/dev/null | grep '\.json$' || true); do
  key="$(basename "$f" .json)"
  if ! grep -q "| $key |" docs/art/CHOSEN.md; then
    echo "  - $key"
    missing=1
  fi
done
[ "$missing" = "0" ] && echo "  (không có)"

echo
echo "== Đề xuất đang chờ duyệt (có proposal.json, chưa có trong CHOSEN.md)"
pending=0
for d in docs/art/proposals/*/; do
  key="$(basename "$d")"
  [ -f "$d/proposal.json" ] || continue
  if ! grep -q "| $key |" docs/art/CHOSEN.md; then
    echo "  - $key"
    pending=1
  fi
done
[ "$pending" = "0" ] && echo "  (không có)"

echo
echo "== Việc @user còn mở trong docs/TODO.md"
grep -E '^- \[( |~|!)\] T-[0-9]+ · @user' docs/TODO.md | sed -E 's/^- \[(.)\] (T-[0-9]+) · @user · [^·]* · ([^·]*).*/  - \2 [\1] \3/' || echo "  (không có)"

echo
echo "== Câu hỏi ask.sh chưa có trả lời trên dashboard"
waiting=0
for q in docs/dashboard/questions/*.json; do
  [ -f "$q" ] || continue
  key="$(basename "$q" .json)"
  if ! git cat-file -e "origin/claude/approvals:approvals/$key.json" 2>/dev/null; then
    echo "  - $key"
    waiting=1
  fi
done
[ "$waiting" = "0" ] && echo "  (không có)"

echo
echo "== Hộp thư đến: việc chưa xong trong mục 'Hộp thư đến' của TODO và đề bài ở docs/team/inbox/"
awk '/^## Hộp thư đến/{on=1; next} /^## /{on=0} on && /^- \[( |~|!)\] T-[0-9]+/' docs/TODO.md \
  | sed -E 's/^- \[(.)\] (T-[0-9]+) · (@[a-z-]+) · [^·]* · [^·]* · ([^·]{0,90}).*/  - \2 [\1] \3 \4/' || true
for f in docs/team/inbox/*.md; do
  [ -f "$f" ] || continue
  id="$(basename "$f" | grep -oE '^T-[0-9]+' || true)"
  if [ -n "$id" ] && grep -qE "^- \[x\] $id " docs/TODO.md; then continue; fi
  echo "  đề bài: $f"
done
