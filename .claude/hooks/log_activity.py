#!/usr/bin/env python3
"""Ghi lệnh và việc giao subagent vào docs/dashboard/activity/<YYYY-MM>.jsonl.

Claude Code gọi script này qua hook (xem .claude/settings.json). Script đọc JSON
từ stdin và không bao giờ chặn công cụ: lỗi gì cũng thoát 0.
Repo là public: lệnh được che các chuỗi giống khóa/token trước khi ghi.
"""
import json, os, re, sys, datetime

MAX_CMD = 400
SECRET_PATTERNS = [
    (re.compile(r"(sk|pk|rk)-[A-Za-z0-9_\-]{12,}"), "***"),
    (re.compile(r"gh[pousr]_[A-Za-z0-9]{20,}"), "***"),
    (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "***"),
    (re.compile(r"AKIA[0-9A-Z]{16}"), "***"),
    (re.compile(r"(?i)(bearer\s+)[A-Za-z0-9._\-]{12,}"), r"\1***"),
    (re.compile(r"(?i)([A-Z0-9_]*(KEY|TOKEN|SECRET|PASSWORD|PASS)[A-Z0-9_]*\s*=\s*)(\"[^\"]*\"|'[^']*'|\S+)"), r"\1***"),
    (re.compile(r"(?i)(--?(api-?key|token|password|secret)[= ]+)\S+"), r"\1***"),
    (re.compile(r"(https?://)[^/\s:@]+:[^/\s@]+@"), r"\1***@"),
    (re.compile(r"(?i)\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}"), "***"),
    (re.compile(r"AIza[0-9A-Za-z_\-]{20,}"), "***"),
    (re.compile(r"xox[abeoprs]-[A-Za-z0-9\-]{8,}"), "***"),
    (re.compile(r"npm_[A-Za-z0-9]{16,}"), "***"),
    (re.compile(r"(?i)(x-api-key\s*[:=]\s*)[^\s\"']+"), r"\1***"),
    (re.compile(r"(?i)(authorization\s*:\s*(?:basic|bearer|token)?\s*)[^\s\"']{6,}"), r"\1***"),
    (re.compile(r"(?i)\b(basic\s+)[A-Za-z0-9+/=]{8,}"), r"\1***"),
    (re.compile(r"(\s(?:-u|--user)[= ]?)(?:\"[^\"]*:[^\"]*\"|'[^']*:[^']*'|[^\s:\"']+:[^\s\"']+)"), r"\1***"),
    (re.compile(r"(?i)(\\?[\"'](?:api[_-]?key|access[_-]?token|auth[_-]?token|token|password|passwd|secret|client[_-]?secret)\\?[\"']\s*:\s*)\\?[\"'][^\"'\\]*\\?[\"']"), r'\1"***"'),
    (re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"), "<email>"),
]


HOME = os.path.expanduser("~")
USER = os.path.basename(HOME.rstrip("/"))


def scrub_paths(text):
    """Bỏ đường dẫn máy và tên người dùng (T-025): repo public."""
    root = os.environ.get("CLAUDE_PROJECT_DIR") or ""
    if root:
        text = text.replace(root, ".")
    text = re.sub(r"/(private/)?tmp/claude-\d+/\S*", "<tmp>", text)
    if HOME and HOME != "/":
        text = text.replace(HOME, "~")
    if len(USER) >= 3:
        text = re.sub(re.escape(USER), "<user>", text, flags=re.I)
    return text


def clean(text, limit=MAX_CMD):
    text = " ".join(str(text or "").split())
    for pat, rep in SECRET_PATTERNS:
        text = pat.sub(rep, text)
    text = scrub_paths(text)
    return text[:limit] + ("…" if len(text) > limit else "")


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return
    event = data.get("hook_event_name", "")
    agent = data.get("agent_type") or ("pm" if not data.get("agent_id") else "subagent")
    rec = {
        "t": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "ev": event,
        "agent": agent,
        "session": str(data.get("session_id", ""))[:8],
    }
    tool = data.get("tool_name", "")
    tin = data.get("tool_input") or {}
    tres = data.get("tool_response")

    if event in ("PostToolUse", "PostToolUseFailure"):
        rec["tool"] = tool
        ok = event == "PostToolUse"
        if tool == "Bash":
            rec["cmd"] = clean(tin.get("command"))
            if tin.get("description"):
                rec["desc"] = clean(tin.get("description"), 160)
            if isinstance(tres, dict) and (tres.get("interrupted") or tres.get("exit_code") not in (None, 0)):
                ok = False
        elif tool in ("Task", "Agent"):
            rec["to"] = clean(tin.get("subagent_type") or "general-purpose", 60)
            rec["desc"] = clean(tin.get("description"), 160)
            rec["task"] = clean(tin.get("prompt"), 300)
        elif tool in ("Write", "Edit", "MultiEdit"):
            path = tin.get("file_path", "")
            root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or ""
            if root and path.startswith(root.rstrip("/") + "/"):
                path = path[len(root):].lstrip("/")
            if path.startswith("docs/dashboard/activity/"):
                return
            rec["file"] = clean(path, 200)
        else:
            return
        rec["ok"] = ok
    elif event in ("SubagentStart", "SubagentStop", "Stop"):
        pass
    else:
        return

    root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    month = datetime.date.today().strftime("%Y-%m")
    out_dir = os.path.join(root, "docs", "dashboard", "activity")
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, month + ".jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
