#!/usr/bin/env python3
"""Ghi lệnh và việc giao subagent vào docs/dashboard/activity/<YYYY-MM>.jsonl.

Claude Code gọi script này qua hook (xem .claude/settings.json). Script đọc JSON
từ stdin và không bao giờ chặn công cụ: lỗi gì cũng thoát 0.
Repo là public: lệnh được che các chuỗi giống khóa/token trước khi ghi.

Token: khi Stop (phiên chính) và SubagentStop (subagent), script đọc phần mới của
transcript, cộng message.usage theo model (bỏ dòng lặp cùng message.id) và ghi
một dòng {"ev": "usage", ...} cho mỗi model. Vị trí đã đọc lưu ở
.claude/usage-state.json (không commit) để không đếm hai lần.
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


STATE_FILE = os.path.join(".claude", "usage-state.json")


def find_agent_transcript(data):
    """Transcript của subagent: lấy từ hook nếu có, không thì đoán theo thư mục phiên."""
    p = data.get("agent_transcript_path")
    if p and os.path.isfile(p):
        return p
    main_t, aid = data.get("transcript_path") or "", data.get("agent_id") or ""
    if main_t and aid:
        base = os.path.splitext(main_t)[0]
        for cand in (os.path.join(base, "subagents", "agent-%s.jsonl" % aid),
                     os.path.join(os.path.dirname(main_t), "agent-%s.jsonl" % aid)):
            if os.path.isfile(cand):
                return cand
    return ""


def read_usage(path, root, skip_sidechain):
    """Cộng usage ở phần transcript chưa đọc. Trả về {model: {...}}."""
    state_path = os.path.join(root, STATE_FILE)
    try:
        state = json.load(open(state_path, encoding="utf-8"))
    except Exception:
        state = {}
    st = state.get(path) or {}
    offset, seen = int(st.get("offset", 0)), list(st.get("ids", []))
    try:
        size = os.path.getsize(path)
    except OSError:
        return {}
    if size < offset:  # transcript bị viết lại: đọc lại từ đầu
        offset, seen = 0, []
    totals = {}
    with open(path, "rb") as f:
        f.seek(offset)
        chunk = f.read()
    end = chunk.rfind(b"\n") + 1  # chỉ xử lý dòng đã ghi xong
    seen_set = set(seen)
    for raw in chunk[:end].splitlines():
        try:
            d = json.loads(raw)
        except Exception:
            continue
        if d.get("type") != "assistant" or (skip_sidechain and d.get("isSidechain")):
            continue
        m = d.get("message") or {}
        u = m.get("usage") or {}
        mid = m.get("id") or d.get("requestId") or d.get("uuid")
        if not u or not mid or mid in seen_set:
            continue
        seen_set.add(mid)
        seen.append(mid)
        model = str(m.get("model") or "?")
        if model.startswith("<"):  # tin nhắn tổng hợp, không tốn token
            continue
        t = totals.setdefault(model, {"in": 0, "out": 0, "cw": 0, "cr": 0, "n": 0})
        t["in"] += int(u.get("input_tokens") or 0)
        t["out"] += int(u.get("output_tokens") or 0)
        t["cw"] += int(u.get("cache_creation_input_tokens") or 0)
        t["cr"] += int(u.get("cache_read_input_tokens") or 0)
        t["n"] += 1
    state[path] = {"offset": offset + end, "ids": seen[-50:]}
    if len(state) > 400:  # giữ file trạng thái nhỏ
        state = dict(list(state.items())[-200:])
    try:
        os.makedirs(os.path.dirname(state_path), exist_ok=True)
        tmp = state_path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(state, f)
        os.replace(tmp, state_path)
    except Exception:
        pass
    return totals


def read_limits(root):
    """Mức dùng 5 giờ / tuần do .claude/statusline.py lưu. Chỉ trả về khi đổi so với lần ghi trước."""
    try:
        lim = json.load(open(os.path.join(root, ".claude", "usage-limits.json"), encoding="utf-8"))
    except Exception:
        return None
    out = {}
    for k, short in (("five_hour", "h5"), ("seven_day", "d7")):
        w = lim.get(k) or {}
        if w.get("used_percentage") is not None:
            out[short] = round(float(w["used_percentage"]), 1)
            out[short + "_reset"] = int(w.get("resets_at") or 0)
    if not out:
        return None
    state_path = os.path.join(root, STATE_FILE)
    try:
        state = json.load(open(state_path, encoding="utf-8"))
    except Exception:
        state = {}
    if state.get("_limits") == out:
        return None
    state["_limits"] = out
    try:
        with open(state_path + ".tmp", "w", encoding="utf-8") as f:
            json.dump(state, f)
        os.replace(state_path + ".tmp", state_path)
    except Exception:
        pass
    return out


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
    lines = [] if event == "Stop" else [rec]
    if event in ("Stop", "SubagentStop"):
        try:
            if event == "Stop":
                tpath, who = data.get("transcript_path") or "", "pm"
            else:
                tpath, who = find_agent_transcript(data), agent
            if tpath:
                for model, t in read_usage(tpath, root, event == "Stop").items():
                    if t["in"] + t["out"] + t["cw"] + t["cr"] == 0:
                        continue
                    u = {"t": rec["t"], "ev": "usage", "agent": who, "session": rec["session"], "model": clean(model, 60)}
                    u.update(t)
                    lines.append(u)
        except Exception:
            pass
    if event == "Stop":
        lim = read_limits(root)
        if lim:
            lines.append({"t": rec["t"], "ev": "limits", "agent": "pm", "session": rec["session"], **lim})
    if not lines:
        return
    month = datetime.date.today().strftime("%Y-%m")
    out_dir = os.path.join(root, "docs", "dashboard", "activity")
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, month + ".jsonl"), "a", encoding="utf-8") as f:
        for line in lines:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
