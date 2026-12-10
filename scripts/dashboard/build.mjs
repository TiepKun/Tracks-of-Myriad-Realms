#!/usr/bin/env node
// Gom trạng thái repo thành dữ liệu cho dashboard (dashboard/src/data.json).
// Trang được dựng bằng Astryx + React trong thư mục dashboard/: `cd dashboard && npm ci && npm run build`
// ra một file dashboard/dist/index.html tự chứa.
// Cách dùng: node scripts/dashboard/build.mjs --data <file.json>
// Đọc: docs/TODO.md, docs/dashboard/activity/*.jsonl, docs/dashboard/codex.tsv,
//      docs/art/proposals/*/proposal.json, docs/art/CHOSEN.md, docs/art/PET-GUIDE.md.
// Không cần thư viện ngoài (Node 18+).
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const dataOut = args.includes("--data") ? path.resolve(args[args.indexOf("--data") + 1]) : path.join(root, "dashboard/src/data.json");
const rd = (p) => { try { return fs.readFileSync(path.join(root, p), "utf8"); } catch { return ""; } };

const MODELS = {
  pm: "Opus 5.5 · high", scout: "Haiku 5.5", docs: "Haiku 5.5", dev: "Sonnet 5.5 · medium",
  tester: "Sonnet 5.5 · medium", artist: "Sonnet 5.5 · medium + Codex", "dev-high": "Sonnet 5.5 · high",
  "dev-opus": "Opus 5.5 · high", reviewer: "Opus 5.5 · high", user: "Bạn quyết",
};
const ROLE_ORDER = Object.keys(MODELS);

// ---- TODO ----
const todo = rd("docs/TODO.md");
const milestone = (todo.match(/\*\*Mốc hiện tại\*\*\s*·\s*(.+)/) || [])[1] || "";
const tasks = [];
let section = "";
for (const line of todo.split("\n")) {
  const h = line.match(/^#{2,3}\s+(.+)/);
  if (h) { section = h[1].trim(); continue; }
  const m = line.match(/^- \[( |~|x|!)\]\s+(T-\d+)\s+·\s+@(\S+)\s+·\s+(.*)$/);
  if (!m) continue;
  const parts = m[4].split(" · ");
  const t = { state: m[1], id: m[2], owner: m[3], section, tier: "", ms: "", title: "", accept: "", done: "", blocked: "" };
  const rest = [];
  for (const p of parts) {
    if (/^(tier|codex):/.test(p)) t.tier = p;
    else if (/^M\d$/.test(p)) t.ms = p;
    else if (p.startsWith("nghiệm thu:")) t.accept = p.slice(11).trim();
    else if (p.startsWith("xong:")) t.done = p.slice(5).trim();
    else if (p.startsWith("chặn:")) t.blocked = p.slice(5).trim();
    else rest.push(p);
  }
  t.title = rest.join(" · ");
  tasks.push(t);
}

// ---- Nhật ký lệnh ----
const actDir = path.join(root, "docs/dashboard/activity");
let activity = [];
if (fs.existsSync(actDir)) {
  for (const f of fs.readdirSync(actDir).filter((f) => f.endsWith(".jsonl")).sort()) {
    for (const l of fs.readFileSync(path.join(actDir, f), "utf8").split("\n")) {
      if (!l.trim()) continue;
      try { activity.push(JSON.parse(l)); } catch {}
    }
  }
}
activity.sort((a, b) => String(a.t).localeCompare(String(b.t)));
const lastSeen = {}, cmdCount = {};
for (const a of activity) {
  const who = a.agent || "pm";
  lastSeen[who] = a.t;
  if (a.tool === "Bash") cmdCount[who] = (cmdCount[who] || 0) + 1;
}
const usage = activity.filter((a) => a.ev === "usage");
const limitsLog = activity.filter((a) => a.ev === "limits");
const limits = limitsLog.length ? limitsLog[limitsLog.length - 1] : null;
const allActivity = activity.filter((a) => a.ev !== "usage" && a.ev !== "limits");
activity = allActivity.filter((a) => a.ev !== "Stop").slice(-600);

// ---- Codex ----
const codex = rd("docs/dashboard/codex.tsv").split("\n").slice(1).filter(Boolean).map((l) => {
  const [start, end, id, tier, model, task, code, tin, tcache, tout] = l.split("\t");
  return { start, end, id, tier, model, task, code, in: +tin || 0, cached: +tcache || 0, out: +tout || 0 };
});

// ---- Đề xuất hình ảnh ----
const MIME = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };
const MAX_IMG = 1.5 * 1024 * 1024;
const images = {};
let imgN = 0;
function embed(abs) {
  const ext = path.extname(abs).toLowerCase();
  if (!MIME[ext] || !fs.existsSync(abs)) return null;
  const buf = fs.readFileSync(abs);
  if (buf.length > MAX_IMG) return { tooBig: true, rel: path.relative(root, abs) };
  const key = "i" + imgN++;
  images[key] = `data:${MIME[ext]};base64,${buf.toString("base64")}`;
  return key;
}
const chosen = {};
for (const l of rd("docs/art/CHOSEN.md").split("\n")) {
  const c = l.split("|").map((s) => s.trim());
  if (c.length >= 5 && /^T-\d+/.test(c[1])) chosen[c[1]] = { option: c[2], date: c[3], why: c[4] };
}
// ---- Câu trả lời từ dashboard (nút Gửi) ----
// Nằm ở nhánh claude/approvals, file approvals/<khóa>.json. Khóa = thư mục đề xuất hoặc khóa câu hỏi.
const approvals = {};
try {
  try { execSync("git fetch -q origin claude/approvals:refs/remotes/origin/claude/approvals", { cwd: root, stdio: "ignore" }); } catch {}
  const names = execSync("git ls-tree --name-only refs/remotes/origin/claude/approvals approvals/", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().split("\n").filter((n) => n.endsWith(".json"));
  for (const n of names) {
    try { const a = JSON.parse(execSync(`git show refs/remotes/origin/claude/approvals:${n}`, { cwd: root }).toString()); approvals[a.key || path.basename(n, ".json")] = a; } catch {}
  }
} catch {}
// ---- Câu hỏi của PM (scripts/approvals/ask.sh) ----
const questions = [];
const qDir = path.join(root, "docs/dashboard/questions");
if (fs.existsSync(qDir)) for (const f of fs.readdirSync(qDir).filter((f) => f.endsWith(".json")).sort()) {
  try { const q = JSON.parse(fs.readFileSync(path.join(qDir, f), "utf8")); q.key ||= path.basename(f, ".json"); q.answer = approvals[q.key] || null; questions.push(q); } catch {}
}
const proposals = [];
const propDir = path.join(root, "docs/art/proposals");
if (fs.existsSync(propDir)) {
  for (const d of fs.readdirSync(propDir).sort()) {
    const dir = path.join(propDir, d);
    if (!fs.statSync(dir).isDirectory()) continue;
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(path.join(dir, "proposal.json"), "utf8")); } catch {}
    const id = meta.id || (d.match(/^T-\d+/) || [d])[0];
    let options = Array.isArray(meta.options) ? meta.options : [];
    if (!options.length) {
      const files = fs.readdirSync(dir).filter((f) => MIME[path.extname(f).toLowerCase()]).sort();
      options = files.map((f, i) => ({ key: String.fromCharCode(65 + i), name: f, images: [f] }));
    }
    options = options.map((o) => ({ ...o, imgs: (o.images || []).map((f) => embed(path.join(dir, f))).filter(Boolean) }));
    // Bốn pet T-006 dùng chung ID: lựa chọn ghi theo tên thư mục; dòng theo ID chỉ dùng khi ID là duy nhất.
    const sameId = fs.readdirSync(propDir).filter((x) => (x.match(/^T-\d+/) || [x])[0] === id).length;
    const round = meta.round || 1;
    const ans = approvals[d] && (approvals[d].round || 1) >= round ? approvals[d] : null;
    let pick = chosen[d] || (sameId <= 1 ? chosen[id] : undefined) ||
      (ans ? { option: ans.option === "khac" ? "Làm lại" : `${ans.option} · ${ans.label || ""}`, date: String(ans.at || "").slice(0, 10), why: ans.note || "chọn trên dashboard" } : undefined);
    if (pick && /làm lại/i.test(pick.option) && round > 1 && !(ans && ans.option !== "khac")) pick = undefined;
    proposals.push({
      dir: d, id, title: meta.title || d, stage: meta.stage || (tasks.find((t) => t.id === id) || {}).ms || "M0",
      kind: meta.kind || "khac", tier: meta.tier || "", summary: meta.summary || "", recommended: meta.recommended || "",
      round, options, status: pick ? (/làm lại/i.test(pick.option) ? "redo" : "chosen") : "waiting", pick: pick || null,
    });
  }
}
// Vòng cũ của cùng ID (có vòng mới hơn) coi như đã thay thế: vào lưu trữ, không hiện.
for (const p of proposals) {
  if (p.status === "waiting" && proposals.some((q) => q.id === p.id && q.round > p.round && q.dir !== p.dir && q.kind === p.kind)) p.status = "superseded";
}
const ref = embed(path.join(root, "docs/reference/dau-chan-van-gioi-demo-ui.png"));
const petGuide = rd("docs/art/PET-GUIDE.md");

let commit = "";
try { commit = execSync("git log -1 --format=%h·%cI·%s", { cwd: root }).toString().trim(); } catch {}

// ---- Thống kê ----
const FAMILY = { pm: "Opus", "dev-opus": "Opus", reviewer: "Opus", dev: "Sonnet", tester: "Sonnet", artist: "Sonnet", "dev-high": "Sonnet", scout: "Haiku", docs: "Haiku" };
const fam = (a) => FAMILY[a] || "Opus";
const dayKey = (t) => String(t || "").slice(0, 10);
const today = new Date();
const days = [];
for (let i = 13; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }

function stats(acts, cdx) {
  const perDay = days.map((d) => ({ day: d, Opus: 0, Sonnet: 0, Haiku: 0, Codex: 0 }));
  const idx = Object.fromEntries(days.map((d, i) => [d, i]));
  const agents = {};
  const A = (name) => (agents[name] ||= { agent: name, family: name === "codex" ? "Codex" : fam(name), model: MODELS[name] || "", cmds: 0, errors: 0, files: 0, delegated: 0, last: "" });
  for (const a of acts) {
    const who = a.agent || "pm"; const r = A(who);
    if (a.t > r.last) r.last = a.t;
    if (a.tool === "Bash") { r.cmds++; if (a.ok === false) r.errors++; const k = idx[dayKey(a.t)]; if (k !== undefined) perDay[k][fam(who)]++; }
    else if (a.tool === "Agent" || a.tool === "Task") { A(a.to || "general-purpose").delegated++; }
    else if (a.file !== undefined) r.files++;
  }
  const byTier = {};
  for (const c of cdx) { const k = idx[dayKey(c.start)]; if (k !== undefined) perDay[k].Codex++; byTier[c.tier] = (byTier[c.tier] || 0) + 1; }
  for (const t of tasks) { const r = A(t.owner); r.tasks = r.tasks || { todo: 0, doing: 0, done: 0, blocked: 0 }; }
  for (const r of Object.values(agents)) {
    r.tasks = { todo: 0, doing: 0, done: 0, blocked: 0 };
    for (const t of tasks.filter((t) => t.owner === r.agent)) r.tasks[{ " ": "todo", "~": "doing", x: "done", "!": "blocked" }[t.state]]++;
  }
  return { perDay, agents: Object.values(agents).filter((r) => r.agent !== "user").sort((a, b) => ROLE_ORDER.indexOf(a.agent) - ROLE_ORDER.indexOf(b.agent)), byTier };
}

// ---- Mức dùng 5 giờ / tuần (dòng ev=limits do hook ghi) ----

// ---- Token ----
// Claude: dòng {ev:"usage"} do hook ghi khi Stop/SubagentStop. Codex: cột token trong codex.tsv.
// Chi phí chỉ là ước tính theo giá API trong docs/dashboard/prices.json.
let prices = { claude: {}, codex: {} };
try { prices = JSON.parse(rd("docs/dashboard/prices.json") || "{}"); } catch {}
const famOfModel = (m, who) => /opus/i.test(m) ? "Opus" : /sonnet/i.test(m) ? "Sonnet" : /haiku/i.test(m) ? "Haiku" : fam(who);
function tokenStats(us, cdx) {
  const T0 = () => ({ in: 0, out: 0, cw: 0, cr: 0, total: 0, cost: 0, priced: true, n: 0 });
  const add = (r, u, cost) => { r.in += u.in; r.out += u.out; r.cw += u.cw; r.cr += u.cr; r.total += u.in + u.out + u.cw + u.cr; r.n += u.n || 1; if (cost === null) r.priced = false; else r.cost += cost; };
  const perDay = days.map((d) => ({ day: d, Opus: 0, Sonnet: 0, Haiku: 0, Codex: 0 }));
  const idx = Object.fromEntries(days.map((d, i) => [d, i]));
  const byAgent = {}, byFamily = {}, byTier = {}, total = T0();
  const hourKey = (t) => String(t || "").slice(0, 13);
  const pts = [];
  for (const u0 of us) {
    const who = u0.agent || "pm", f = famOfModel(u0.model || "", who);
    const u = { in: +u0.in || 0, out: +u0.out || 0, cw: +u0.cw || 0, cr: +u0.cr || 0, n: +u0.n || 1 };
    const p = prices.claude?.[f.toLowerCase()];
    const cost = p ? (u.in * p.vao + u.out * p.ra + u.cw * p.cache_ghi + u.cr * p.cache_doc) / 1e6 : null;
    const r = (byAgent[who] ||= { agent: who, family: f, model: u0.model || "", ...T0() });
    add(r, u, cost); add((byFamily[f] ||= { family: f, ...T0() }), u, cost); add(total, u, cost);
    pts.push({ t: u0.t, f, v: u.in + u.out + u.cw + u.cr });
  }
  for (const c of cdx) {
    if (!(c.in || c.out)) continue;
    // OpenAI tính cached_input_tokens nằm trong input_tokens.
    const u = { in: Math.max(0, c.in - c.cached), out: c.out, cw: 0, cr: c.cached, n: 1 };
    const p = prices.codex?.[c.tier];
    const cost = p ? (u.in * p.vao + u.out * p.ra + u.cr * (p.cache_doc ?? p.vao)) / 1e6 : null;
    add((byTier[c.tier] ||= { tier: c.tier, model: c.model, ...T0() }), u, cost); add((byFamily.Codex ||= { family: "Codex", ...T0() }), u, cost); add(total, u, cost);
    pts.push({ t: c.start, f: "Codex", v: u.in + u.out + u.cr });
  }
  for (const p of pts) { const k = idx[dayKey(p.t)]; if (k !== undefined) perDay[k][p.f] += p.v; }
  const lastHour = pts.map((p) => hourKey(p.t)).filter((h) => h.length === 13).sort().pop();
  const perHour = [];
  if (lastHour) {
    const end = new Date(lastHour + ":00:00Z");
    for (let i = 23; i >= 0; i--) { const d = new Date(end); d.setUTCHours(d.getUTCHours() - i); perHour.push({ day: d.toISOString().slice(0, 13), Opus: 0, Sonnet: 0, Haiku: 0, Codex: 0 }); }
    const hi = Object.fromEntries(perHour.map((h, i) => [h.day, i]));
    for (const p of pts) if (hi[hourKey(p.t)] !== undefined) perHour[hi[hourKey(p.t)]][p.f] += p.v;
    const firstHot = perHour.findIndex((h) => h.Opus + h.Sonnet + h.Haiku + h.Codex > 0);
    if (firstHot > 0) perHour.splice(0, Math.min(firstHot - 1, perHour.length - 6));
  }
  const activeDays = perDay.filter((d) => d.Opus + d.Sonnet + d.Haiku + d.Codex > 0).length;
  const agents = Object.values(byAgent).sort((a, b) => ROLE_ORDER.indexOf(a.agent) - ROLE_ORDER.indexOf(b.agent));
  return { has: pts.length > 0, total, byFamily, agents, tiers: Object.values(byTier), perDay, perHour, activeDays };
}
const tokens = tokenStats(usage, codex);

// Khi chưa có nhật ký thật: dữ liệu mẫu, có cờ sample để trang ghi rõ.
let sample = false, sActs = allActivity, sCodex = codex;
if (!allActivity.some((a) => a.tool === "Bash")) {
  sample = true; sActs = []; sCodex = [];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const base = { pm: 6, scout: 5, docs: 3, dev: 14, tester: 8, artist: 4, "dev-high": 3, "dev-opus": 0.5, reviewer: 0.6 };
  days.forEach((d, i) => {
    const ramp = 0.4 + i / 13;
    for (const [ag, b] of Object.entries(base)) {
      const n = Math.round(b * ramp * (0.6 + rnd() * 0.8));
      for (let j = 0; j < n; j++) sActs.push({ t: `${d}T${String(9 + Math.floor(rnd() * 10)).padStart(2, "0")}:00:00`, agent: ag, tool: "Bash", ok: rnd() > 0.06 });
    }
    const cx = Math.round(rnd() * 3 * ramp);
    for (let j = 0; j < cx; j++) sCodex.push({ start: `${d}T14:00:00`, tier: rnd() > 0.75 ? "sol62" : rnd() > 0.3 ? "sol61" : "dot", id: "T-006", code: "0" });
  });
}
const st = stats(sActs, sCodex);

const data = {
  built: new Date().toISOString(), commit, milestone, models: MODELS, roleOrder: ROLE_ORDER,
  tasks, activity, lastSeen, cmdCount, codex, proposals, chosen, ref, petGuide,
  sample, days, perDay: st.perDay, agents: st.agents, byTier: st.byTier, images, tokens, questions, approvals, limits,
};
fs.mkdirSync(path.dirname(dataOut), { recursive: true });
fs.writeFileSync(dataOut, JSON.stringify(data));
console.log(`Dữ liệu dashboard: ${path.relative(process.cwd(), dataOut)} · ${tasks.length} việc, ${allActivity.length} dòng nhật ký${sample ? " (đang dùng số liệu mẫu cho biểu đồ)" : ""}, ${usage.length} dòng token, ${proposals.length} đề xuất, ${Object.keys(images).length} ảnh`);
