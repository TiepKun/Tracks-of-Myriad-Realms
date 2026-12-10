import {useMemo, useState, type ReactNode} from 'react';
import {VStack, HStack, Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Table} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Divider} from '@astryxdesign/core/Divider';
import {Button} from '@astryxdesign/core/Button';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {Lightbox} from '@astryxdesign/core/Lightbox';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {AnswerBox, useSentAnswers, type Choice} from './Answer';
import {
  LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList,
} from 'recharts';
import raw from './data.json';
import {FAMILY_COLOR, FAMILIES} from './theme';
import {PetScale, Markdown} from './Parts';

// ---------- dữ liệu ----------
type Task = {state: string; id: string; owner: string; tier: string; ms: string; title: string; blocked: string; done: string};
type Agent = {agent: string; family: string; model: string; cmds: number; errors: number; files: number; delegated: number; last: string;
  tasks: {todo: number; doing: number; done: number; blocked: number}};
type Act = {t: string; ev: string; agent: string; tool?: string; cmd?: string; desc?: string; to?: string; task?: string; file?: string; ok?: boolean};
type Opt = {key: string; name: string; imgs: (string | {tooBig: true; rel: string})[]; pros?: string; cons?: string};
type Proposal = {dir: string; id: string; title: string; stage: string; kind: string; tier: string; summary: string; recommended: string;
  round: number; options: Opt[]; status: 'waiting' | 'chosen' | 'redo'; pick: null | {option: string; date: string; why: string}};
const D = raw as unknown as {
  built: string; commit: string; milestone: string; sample: boolean; tasks: Task[]; agents: Agent[]; activity: Act[];
  perDay: Record<string, number | string>[]; byTier: Record<string, number>; codex: {start: string; id: string; tier: string; model: string; code: string}[];
  proposals: Proposal[]; ref: string | null; petGuide: string; images: Record<string, string>;
  tokens: Tokens;
  questions: Question[];
  limits: null | {t: string; h5?: number; h5_reset?: number; d7?: number; d7_reset?: number};
};
type Question = {key: string; question: string; options: Choice[]; recommended?: string | null; asked: string; answer: null | {option: string; label: string; note?: string; at: string}};
type Tok = {in: number; out: number; cw: number; cr: number; total: number; cost: number; priced: boolean; n: number};
type Tokens = {has: boolean; total: Tok; byFamily: Record<string, Tok & {family: string}>; agents: (Tok & {agent: string; family: string; model: string})[];
  tiers: (Tok & {tier: string; model: string})[]; perDay: Record<string, number | string>[]; perHour: Record<string, number | string>[]; activeDays: number};
const IMG = (k: unknown) => (typeof k === 'string' ? D.images[k] : undefined);

const fmt = (s: string) => {
  if (!s) return '';
  const d = new Date(s);
  return isNaN(+d) ? s : d.toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
};
const dayLabel = (s: string) => {
  if (s.includes('T')) return `${Number(s.slice(11, 13))}h ${Number(s.slice(8, 10))}/${Number(s.slice(5, 7))}`;
  const [, m, d] = s.split('-');
  return `${Number(d)}/${Number(m)}`;
};
const num = (n: number) => n >= 1e9 ? (n / 1e9).toLocaleString('vi-VN', {maximumFractionDigits: 1}) + ' tỉ'
  : n >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', {maximumFractionDigits: 1}) + ' tr'
  : n >= 1e3 ? (n / 1e3).toLocaleString('vi-VN', {maximumFractionDigits: 1}) + ' k' : String(n);
const usd = (n: number) => '$' + n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const STATE_TEXT: Record<string, string> = {' ': 'Chưa làm', '~': 'Đang làm', x: 'Xong', '!': 'Bị chặn'};
const STATE_BADGE: Record<string, 'neutral' | 'warning' | 'success' | 'error'> = {' ': 'neutral', '~': 'warning', x: 'success', '!': 'error'};
const AXIS = {fontSize: 12, fill: 'var(--color-text-secondary)'};

// ---------- khối nhỏ ----------
function Stat({label, value, note, tone}: {label: string; value: ReactNode; note?: string; tone?: 'hot'}) {
  return (
    <Card padding={4} elevation="low" variant={tone === 'hot' ? 'orange' : 'default'}>
      <VStack gap={1}>
        <Text type="supporting" color="secondary">{label}</Text>
        <Heading level={1} accessibilityLevel={3}>{value}</Heading>
        {note ? <Text type="supporting" color="secondary">{note}</Text> : null}
      </VStack>
    </Card>
  );
}

function Legend() {
  return (
    <HStack gap={4} wrap="wrap">
      {FAMILIES.map(f => (
        <HStack key={f} gap={1.5} vAlign="center">
          <svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="3" fill={FAMILY_COLOR[f]} /></svg>
          <Text type="supporting">{f}</Text>
        </HStack>
      ))}
    </HStack>
  );
}

function ChartTip({active, payload, label, big}: {active?: boolean; payload?: {name: string; value: number; color: string}[]; label?: string; big?: boolean}) {
  if (!active || !payload?.length) return null;
  return (
    <Card padding={3} elevation="med">
      <VStack gap={1}>
        <Text type="supporting" color="secondary">{label && label.includes('-') ? dayLabel(label) : label}</Text>
        {payload.map(p => (
          <HStack key={p.name} gap={2} vAlign="center">
            <svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="2" fill={p.color} /></svg>
            <Text type="supporting">{p.name}: {big ? num(p.value) : p.value}</Text>
          </HStack>
        ))}
      </VStack>
    </Card>
  );
}

// Dòng đã xong hoặc OK: gọn trong 1–2 dòng, bấm để xem đủ.
function Clamp({text, lines = 1, code}: {text: string; lines?: number; code?: boolean}) {
  const [open, setOpen] = useState(false);
  const long = text.length > (lines === 1 ? 90 : 180);
  return (
    <VStack gap={0.5}>
      <section style={open || !long ? undefined : {display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}>
        <Text type={code ? 'code' : 'body'}>{text}</Text>
      </section>
      {long ? <Button label={open ? 'Thu gọn' : 'Xem đủ'} variant="ghost" size="sm" onClick={() => setOpen(!open)} /> : null}
    </VStack>
  );
}

function Section({id, title, lead, children}: {id: string; title: string; lead?: string; children: ReactNode}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={2} accessibilityLevel={2} id={`${id}-h`}>{title}</Heading>
          {lead ? <Text color="secondary">{lead}</Text> : null}
        </VStack>
        {children}
      </VStack>
    </section>
  );
}

// ---------- trang ----------
export default function App() {
  const T = D.tasks, P = D.proposals;
  // Đã gửi (trên trang hoặc đã về GitHub) thì vào kho lưu trữ; chỉ mục mới hiện ra.
  const sentLive = useSentAnswers();
  const isSent = (k: string, round = 1) => !!sentLive[k] && (sentLive[k].round ?? 1) >= round;
  const waiting = P.filter(p => p.status === 'waiting' && !isSent(p.dir, p.round));
  const openQs = (D.questions ?? []).filter(q => !q.answer && !isSent(q.key));
  const archive = [
    ...P.filter(p => p.status !== 'waiting' || isSent(p.dir, p.round)).map(p => ({
      key: p.dir, title: `${p.id} · ${p.title}`,
      choice: isSent(p.dir, p.round) ? sentLive[p.dir] : p.pick ? {option: p.pick.option, label: '', note: p.pick.why, at: p.pick.date} : null})),
    ...(D.questions ?? []).filter(q => q.answer || isSent(q.key)).map(q => ({key: q.key, title: q.question, choice: sentLive[q.key] ?? q.answer})),
  ];
  const L = D.limits;
  const cnt = (s: string) => T.filter(t => t.state === s).length;
  const now = Date.now();
  const cmd24 = D.activity.filter(a => a.tool === 'Bash' && now - +new Date(a.t) < 864e5).length;
  const totalCmds = D.agents.reduce((s, a) => s + a.cmds, 0);
  const codexTotal = Object.values(D.byTier).reduce((s, v) => s + v, 0);
  const [box, setBox] = useState<{media: {src: string; alt: string}[]; index: number} | null>(null);

  const barData = useMemo(() => [
    ...D.agents.filter(a => a.cmds > 0 || T.some(t => t.owner === a.agent)).map(a => ({name: '@' + a.agent, value: a.cmds, family: a.family})),
    ...Object.entries(D.byTier).map(([k, v]) => ({name: 'codex ' + k, value: v, family: 'Codex'})),
  ], [T]);

  const K = D.tokens;
  const tokHourly = K.activeDays <= 2 && K.perHour.length > 0;
  const tokBar = useMemo(() => [
    ...K.agents.map(a => ({name: '@' + a.agent, value: a.total, family: a.family})),
    ...K.tiers.map(t => ({name: 'codex ' + t.tier, value: t.total, family: 'Codex'})),
  ], [K]);
  const tokRows = [
    ...K.agents.map(a => ({...a, id: a.agent, label: '@' + a.agent})),
    ...K.tiers.map(t => ({...t, id: 'codex-' + t.tier, label: 'codex ' + t.tier, family: 'Codex'})),
  ];
  const cacheShare = K.total.total ? Math.round(100 * K.total.cr / K.total.total) : 0;

  // bộ lọc nhật ký
  const [who, setWho] = useState('all');
  const [kind, setKind] = useState('all');
  const [q, setQ] = useState('');
  const kindOf = (a: Act) => a.tool === 'Bash' ? 'cmd' : a.tool === 'Agent' || a.tool === 'Task' ? 'agent' : a.file !== undefined ? 'file' : 'sub';
  const rows = useMemo(() => D.activity
    .filter(a => (who === 'all' || a.agent === who) && (kind === 'all' || kindOf(a) === kind) && (!q || JSON.stringify(a).toLowerCase().includes(q.toLowerCase())))
    .slice(-150).reverse().map((a, i) => ({...a, id: String(i)})), [who, kind, q]);
  const agentsInLog = [...new Set(D.activity.map(a => a.agent))];

  const modelCols: TableColumn<Agent & {id: string}>[] = [
    {key: 'agent', header: 'Model', renderCell: a => (
      <VStack gap={0.5}><Text weight="semibold">@{a.agent}</Text><Text type="supporting" color="secondary">{a.model}</Text></VStack>)},
    {key: 'family', header: 'Họ', renderCell: a => (
      <HStack gap={1.5} vAlign="center"><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="2" fill={FAMILY_COLOR[a.family]} /></svg><Text>{a.family}</Text></HStack>)},
    {key: 'tasks', header: 'Việc xong', renderCell: a => {
      const tot = a.tasks.todo + a.tasks.doing + a.tasks.done + a.tasks.blocked;
      return tot ? <ProgressBar label={`Việc xong của ${a.agent}`} value={a.tasks.done} max={tot} isLabelHidden hasValueLabel formatValueLabel={(v, m) => `${v}/${m}`} variant="success" /> : <Text color="secondary">–</Text>;
    }},
    {key: 'doing', header: 'Đang làm', align: 'end', renderCell: a => <Text>{a.tasks.doing}</Text>},
    {key: 'blocked', header: 'Chặn', align: 'end', renderCell: a => a.tasks.blocked ? <Badge variant="error" label={String(a.tasks.blocked)} /> : <Text color="secondary">0</Text>},
    {key: 'cmds', header: 'Lệnh', align: 'end', renderCell: a => <Text>{a.cmds}</Text>},
    {key: 'errors', header: 'Lỗi', align: 'end', renderCell: a => a.errors ? <Badge variant="error" label={String(a.errors)} /> : <Text color="secondary">0</Text>},
    {key: 'last', header: 'Hoạt động cuối', renderCell: a => <Text type="supporting" color="secondary">{a.last ? fmt(a.last) : 'chưa có'}</Text>},
  ];

  type TokRow = Tok & {id: string; label: string; family: string; model: string};
  const tokCols: TableColumn<TokRow>[] = [
    {key: 'label', header: 'Model', renderCell: r => (
      <VStack gap={0.5}><Text weight="semibold">{r.label}</Text><Text type="supporting" color="secondary">{r.model}</Text></VStack>)},
    {key: 'family', header: 'Họ', renderCell: r => (
      <HStack gap={1.5} vAlign="center"><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="2" fill={FAMILY_COLOR[r.family]} /></svg><Text>{r.family}</Text></HStack>)},
    {key: 'in', header: 'Vào', align: 'end', renderCell: r => <Text>{num(r.in)}</Text>},
    {key: 'cw', header: 'Ghi cache', align: 'end', renderCell: r => <Text>{num(r.cw)}</Text>},
    {key: 'cr', header: 'Đọc cache', align: 'end', renderCell: r => <Text>{num(r.cr)}</Text>},
    {key: 'out', header: 'Ra', align: 'end', renderCell: r => <Text>{num(r.out)}</Text>},
    {key: 'total', header: 'Tổng', align: 'end', renderCell: r => <Text weight="semibold">{num(r.total)}</Text>},
    {key: 'share', header: 'Tỉ lệ', renderCell: r => <ProgressBar label={`Tỉ lệ token của ${r.label}`} value={r.total} max={K.total.total || 1} isLabelHidden hasValueLabel formatValueLabel={(v, m) => `${Math.round(100 * v / m)}%`} />},
    {key: 'cost', header: 'Chi phí ước tính', align: 'end', renderCell: r => r.priced ? <Text>{usd(r.cost)}</Text> : <Text color="secondary">chưa có giá</Text>},
  ];

  const taskCols: TableColumn<Task & {key: string}>[] = [
    {key: 'id', header: 'Việc', width: undefined, renderCell: t => <Text weight="semibold">{t.id}</Text>},
    {key: 'owner', header: 'Chủ', renderCell: t => <Text>@{t.owner}</Text>},
    {key: 'title', header: 'Nội dung', renderCell: t => (
      <VStack gap={0.5}>{t.state === 'x' ? <Clamp text={t.title} lines={2} /> : <Text>{t.title}</Text>}<Text type="supporting" color="secondary">{[t.ms, t.tier, t.blocked && 'chặn: ' + t.blocked, t.done && 'xong ' + t.done].filter(Boolean).join(' · ')}</Text></VStack>)},
    {key: 'state', header: 'Trạng thái', renderCell: t => <Badge variant={STATE_BADGE[t.state]} label={STATE_TEXT[t.state]} />},
  ];

  const actCols: TableColumn<Act & {id: string}>[] = [
    {key: 't', header: 'Giờ', renderCell: a => <Text type="supporting" color="secondary">{fmt(a.t)}</Text>},
    {key: 'agent', header: 'Model', renderCell: a => <Text weight="semibold">@{a.agent}</Text>},
    {key: 'detail', header: 'Chi tiết', renderCell: a => (
      <VStack gap={0.5}>
        {a.desc ? <Text type="supporting" color="secondary">{a.desc}</Text> : null}
        {(() => {
          const t = a.tool === 'Bash' ? a.cmd ?? '' : a.to ? `giao @${a.to}: ${a.task}` : a.file !== undefined ? `sửa ${a.file}` : a.ev === 'SubagentStart' ? 'bắt đầu' : 'xong lượt';
          return a.ok === false ? <Text type="code">{t}</Text> : <Clamp text={t} lines={1} code />;
        })()}
      </VStack>)},
    {key: 'ok', header: 'Kết quả', renderCell: a => a.ok === false ? <Badge variant="error" label="Lỗi" /> : a.tool === 'Bash' ? <Badge variant="success" label="OK" /> : null},
  ];

  const open = (srcs: string[], index: number, alt: string) => setBox({media: srcs.map(src => ({src, alt})), index});

  return (
    <Layout
      height="auto"
      content={
        <LayoutContent role="main" padding={0}>
          {/* Dải đầu: trời hoàng hôn của Vạn Giới */}
          <header style={{background: 'var(--realm-sky)', color: 'var(--realm-ink-on-sky)', padding: 'clamp(24px,4vw,48px) max(5vw,16px)'}}>
            <VStack gap={5}>
              <VStack gap={2}>
                <Text type="supporting">Cập nhật {fmt(D.built)} · {D.milestone} · commit {D.commit.split('·')[0]}</Text>
                <Heading level={1} accessibilityLevel={1}>Dấu Chân Vạn Giới · bảng điều hành đội</Heading>
                <Text>{waiting.length ? `${waiting.length} thiết kế đang chờ bạn chọn.` : 'Chưa có thiết kế nào chờ duyệt.'} {cnt('~')} việc đang làm, {cnt('!')} việc bị chặn.</Text>
              </VStack>
              <Grid columns={{minWidth: 150, max: 6, repeat: 'fit'}} gap={3}>
                <Stat label="Chờ bạn" value={waiting.length + openQs.length} note={`${waiting.length} thiết kế, ${openQs.length} câu hỏi`} tone={waiting.length + openQs.length ? 'hot' : undefined} />
                <Stat label="Đang làm" value={cnt('~')} note={`${cnt(' ')} chưa bắt đầu`} />
                <Stat label="Đã xong" value={`${cnt('x')}/${T.length}`} note="việc trên bảng" />
                <Stat label="Lệnh 24 giờ" value={D.sample ? '–' : cmd24} note={`${D.sample ? 'chưa có nhật ký' : totalCmds + ' tổng'}`} />
                <Stat label="Gọi Codex" value={D.sample ? '–' : codexTotal} note="mọi tầng" />
                <Stat label="Token" value={K.has ? num(K.total.total) : '–'} note={K.has ? `≈ ${usd(K.total.cost)} theo giá API` : 'chưa có số liệu'} />
              </Grid>
              <HStack gap={2} wrap="wrap">
                {[['thong-ke', 'Thống kê'], ['token', 'Token'], ['duyet', 'Chờ duyệt'], ['viec', 'Việc'], ['lenh', 'Lệnh'], ['anh', 'Ảnh theo giai đoạn'], ['pet', 'Thiết kế pet']].map(([h, l]) => (
                  <Button key={h} href={`#${h}`} label={l} variant="secondary" size="sm" />
                ))}
              </HStack>
            </VStack>
          </header>

          <VStack gap={10} padding={6}>
            {L && Math.max(L.h5 ?? 0, L.d7 ?? 0) >= 95 ? (
              <Banner status={Math.max(L.h5 ?? 0, L.d7 ?? 0) >= 100 ? 'error' : 'warning'}
                title={Math.max(L.h5 ?? 0, L.d7 ?? 0) >= 100 ? 'Đã hết mức dùng Claude' : 'Mức dùng Claude đã qua 95%'}
                description={`5 giờ: ${Math.round(L.h5 ?? 0)}%, tuần: ${Math.round(L.d7 ?? 0)}%. ${(L.h5 ?? 0) >= 100 || (L.d7 ?? 0) >= 100 ? 'Đội dừng tới giờ reset.' : 'Trả lời câu hỏi của PM ở mục Chờ duyệt: chạy hết hay đợi reset.'}`} collapsible={false} />
            ) : null}
            {D.sample ? (
              <Banner status="warning" title="Biểu đồ đang dùng số liệu mẫu"
                description="Đội ở máy chưa đẩy nhật ký lên. Khi PM chạy scripts/dashboard/publish.sh, số liệu thật sẽ thay vào ở lượt cập nhật kế tiếp." collapsible={false} />
            ) : null}

            <Section id="thong-ke" title="Lệnh theo từng model" lead="14 ngày gần nhất. Mỗi màu là một họ model: Opus, Sonnet, Codex, Haiku.">
              <Grid columns={{minWidth: 340, max: 2, repeat: 'fit'}} gap={4}>
                <Card padding={5}>
                  <VStack gap={3}>
                    <Heading level={4} accessibilityLevel={3}>Lệnh mỗi ngày theo họ model</Heading>
                    <ResponsiveContainer width="100%" height={Math.max(280, barData.length * 30)}>
                      <LineChart data={D.perDay} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                        <CartesianGrid vertical={false} stroke="var(--color-border)" />
                        <XAxis dataKey="day" tickFormatter={dayLabel} tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
                        <Tooltip content={<ChartTip />} cursor={{stroke: 'var(--color-border)'}} />
                        {FAMILIES.map(f => <Line key={f} dataKey={f} name={f} stroke={FAMILY_COLOR[f]} strokeWidth={2} dot={false} activeDot={{r: 5}} type="monotone" />)}
                      </LineChart>
                    </ResponsiveContainer>
                    <Legend />
                  </VStack>
                </Card>
                <Card padding={5}>
                  <VStack gap={3}>
                    <Heading level={4} accessibilityLevel={3}>Tổng lệnh của từng model (14 ngày)</Heading>
                    <ResponsiveContainer width="100%" height={Math.max(280, barData.length * 30)}>
                      <BarChart data={barData} layout="vertical" margin={{top: 0, right: 36, left: 0, bottom: 0}} barCategoryGap={6}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" tick={AXIS} axisLine={false} tickLine={false} width={104} />
                        <Tooltip content={<ChartTip />} cursor={{fill: 'var(--color-background-muted, rgba(0,0,0,.04))'}} />
                        <Bar dataKey="value" name="Lệnh" radius={[0, 4, 4, 0]} maxBarSize={18}>
                          {barData.map(d => <Cell key={d.name} fill={FAMILY_COLOR[d.family]} />)}
                          <LabelList dataKey="value" position="right" style={{fontSize: 12, fill: 'var(--color-text-secondary)'}} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <Legend />
                  </VStack>
                </Card>
              </Grid>
              <Card padding={2}>
                <section style={{overflowX: "auto", position: "relative"}}><section style={{minWidth: 720}}>
                <Table data={D.agents.map(a => ({...a, id: a.agent}))} columns={modelCols} idKey="id" density="balanced" hasHover />
                </section></section>
              </Card>
            </Section>

            <Divider />

            <Section id="token" title="Token theo từng model"
              lead="Claude: hook đọc transcript khi mỗi lượt và mỗi subagent kết thúc. Codex: số token cuối mỗi lần gọi scripts/codex/run.sh. Chi phí là ước tính theo giá API công bố, không phải hóa đơn gói thuê bao.">
              <Card padding={5}>
                <VStack gap={3}>
                  <Heading level={4} accessibilityLevel={3}>Mức dùng gói Claude</Heading>
                  {L && (L.h5 !== undefined || L.d7 !== undefined) ? (
                    <Grid columns={{minWidth: 260, max: 2, repeat: 'fit'}} gap={4}>
                      {([['5 giờ', L.h5, L.h5_reset], ['Tuần', L.d7, L.d7_reset]] as const).map(([name, v, r]) => v === undefined ? null : (
                        <VStack key={name} gap={1}>
                          <ProgressBar label={`Mức dùng ${name}`} value={Math.min(100, v)} max={100} hasValueLabel formatValueLabel={x => `${Math.round(x)}%`}
                            variant={v >= 95 ? 'error' : v >= 80 ? 'warning' : 'success'} />
                          <Text type="supporting" color="secondary">
                            {v >= 100 ? 'Đã hết. ' : v >= 95 ? 'Quá ngưỡng 95%: PM dừng và hỏi bạn. ' : ''}Reset lúc {r ? fmt(new Date(r * 1000).toISOString()) : '?'}
                          </Text>
                        </VStack>
                      ))}
                    </Grid>
                  ) : <Text color="secondary">Chưa có số liệu. Thanh trạng thái của Claude Code ở máy ghi mức dùng sau lượt đầu tiên (gói Pro, Max, Ultra).</Text>}
                  {L ? <Text type="supporting" color="secondary">Số đo lúc {fmt(L.t)}. Ở 95% PM dừng và hỏi bạn: chạy hết hay đợi reset.</Text> : null}
                </VStack>
              </Card>
              {!K.has ? (
                <EmptyState title="Chưa có số token" description="Số liệu xuất hiện sau khi đội ở máy kéo bản hook mới (git pull), chạy thêm một lượt, rồi PM chạy scripts/dashboard/publish.sh." />
              ) : (
                <>
                  <Grid columns={{minWidth: 160, max: 4, repeat: 'fit'}} gap={3}>
                    <Stat label="Tổng token" value={num(K.total.total)} note={`${K.total.n} lượt gọi model`} />
                    <Stat label="Chi phí ước tính" value={usd(K.total.cost)} note={K.total.priced ? 'theo giá API' : 'chưa gồm tầng Codex chưa có giá'} tone="hot" />
                    <Stat label="Đọc từ cache" value={`${cacheShare}%`} note={`${num(K.total.cr)} token rẻ hơn`} />
                    <Stat label="Token ra" value={num(K.total.out)} note={`vào mới ${num(K.total.in + K.total.cw)}`} />
                  </Grid>
                  <Grid columns={{minWidth: 340, max: 2, repeat: 'fit'}} gap={4}>
                    <Card padding={5}>
                      <VStack gap={3}>
                        <Heading level={4} accessibilityLevel={3}>{tokHourly ? 'Token mỗi giờ theo họ model' : 'Token mỗi ngày theo họ model'}</Heading>
                        <ResponsiveContainer width="100%" height={Math.max(280, tokBar.length * 30)}>
                          <LineChart data={tokHourly ? K.perHour : K.perDay} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                            <CartesianGrid vertical={false} stroke="var(--color-border)" />
                            <XAxis dataKey="day" tickFormatter={dayLabel} tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                            <YAxis tick={AXIS} axisLine={false} tickLine={false} width={48} tickFormatter={num} />
                            <Tooltip content={<ChartTip big />} cursor={{stroke: 'var(--color-border)'}} />
                            {FAMILIES.map(f => <Line key={f} dataKey={f} name={f} stroke={FAMILY_COLOR[f]} strokeWidth={2} dot={false} activeDot={{r: 5}} type="linear" />)}
                          </LineChart>
                        </ResponsiveContainer>
                        <Legend />
                      </VStack>
                    </Card>
                    <Card padding={5}>
                      <VStack gap={3}>
                        <Heading level={4} accessibilityLevel={3}>Tổng token của từng model</Heading>
                        <ResponsiveContainer width="100%" height={Math.max(280, tokBar.length * 30)}>
                          <BarChart data={tokBar} layout="vertical" margin={{top: 0, right: 56, left: 0, bottom: 0}} barCategoryGap={6}>
                            <XAxis type="number" hide />
                            <YAxis type="category" dataKey="name" tick={AXIS} axisLine={false} tickLine={false} width={104} />
                            <Tooltip content={<ChartTip big />} cursor={{fill: 'var(--color-background-muted, rgba(0,0,0,.04))'}} />
                            <Bar dataKey="value" name="Token" radius={[0, 4, 4, 0]} maxBarSize={18}>
                              {tokBar.map(d => <Cell key={d.name} fill={FAMILY_COLOR[d.family]} />)}
                              <LabelList dataKey="value" position="right" formatter={(v: unknown) => num(Number(v))} style={{fontSize: 12, fill: 'var(--color-text-secondary)'}} />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                        <Legend />
                      </VStack>
                    </Card>
                  </Grid>
                  <Card padding={2}>
                    <section style={{overflowX: "auto", position: "relative"}}><section style={{minWidth: 820}}>
                    <Table data={tokRows} columns={tokCols} idKey="id" density="balanced" hasHover />
                    </section></section>
                  </Card>
                </>
              )}
            </Section>

            <Divider />

            <Section id="duyet" title="Thiết kế chờ bạn duyệt"
              lead="Xem ảnh, chọn một phương án hoặc “Phương án khác” kèm góp ý, rồi bấm Gửi. PM ở máy chờ câu trả lời này rồi mới làm tiếp.">
              {openQs.length ? (
                <VStack gap={4}>
                  <Heading level={3} accessibilityLevel={3}>Câu hỏi của PM</Heading>
                  {openQs.map(q => (
                    <Card key={q.key} padding={5} elevation="low">
                      <VStack gap={3}>
                        <VStack gap={0.5}>
                          <Text weight="semibold">{q.question}</Text>
                          <Text type="supporting" color="secondary">Hỏi lúc {fmt(q.asked)} · {q.key}</Text>
                        </VStack>
                        <AnswerBox k={q.key} title={q.question} options={q.options} recommended={q.recommended} />
                      </VStack>
                    </Card>
                  ))}
                </VStack>
              ) : null}
              {waiting.length === 0 ? (
                <EmptyState title="Không có thiết kế mới chờ duyệt" description="Mục đã gửi nằm trong Kho lưu trữ bên dưới." />
              ) : waiting.map(p => (
                <Card key={p.dir} padding={5} elevation="low">
                  <VStack gap={4}>
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                      <VStack gap={0.5}>
                        <Heading level={3} accessibilityLevel={3}>{p.id} · {p.title}</Heading>
                        <Text type="supporting" color="secondary">{p.stage} · {p.kind} · {p.tier} · vòng {p.round}</Text>
                      </VStack>
                      <Badge variant="warning" label="Chờ duyệt" />
                    </HStack>
                    {p.summary ? <Text>{p.summary}</Text> : null}
                    <Grid columns={{minWidth: 260, max: 3, repeat: 'fit'}} gap={4}>
                      {p.options.map(o => {
                        const srcs = o.imgs.map(IMG).filter(Boolean) as string[];
                        return (
                          <Card key={o.key} padding={4} variant={o.key === p.recommended ? 'orange' : 'muted'}>
                            <VStack gap={3}>
                              <HStack gap={2} vAlign="center" wrap="wrap">
                                <Heading level={4} accessibilityLevel={4}>{o.key} · {o.name}</Heading>
                                {o.key === p.recommended ? <Badge variant="orange" label="Artist khuyên chọn" /> : null}
                              </HStack>
                              <HStack gap={2} wrap="wrap">
                                {srcs.length ? srcs.map((s, i) => (
                                  <Thumbnail key={i} src={s} alt={`${p.title} ${o.key}`} label={`${p.id} ${o.key} ảnh ${i + 1}`} onClick={() => open(srcs, i, `${p.title} ${o.key}`)} style={{width: 120, height: 120}} />
                                )) : <Text color="secondary">Chưa có ảnh</Text>}
                              </HStack>
                              {o.pros ? <Text type="supporting"><b>Ưu:</b> {o.pros}</Text> : null}
                              {o.cons ? <Text type="supporting"><b>Nhược:</b> {o.cons}</Text> : null}
                            </VStack>
                          </Card>
                        );
                      })}
                    </Grid>
                    <Divider />
                    <AnswerBox k={p.dir} title={`${p.id} · ${p.title}`} round={p.round} recommended={p.recommended}
                      options={p.options.map(o => ({key: o.key, label: o.name, detail: o.pros}))} />
                  </VStack>
                </Card>
              ))}
              {archive.length ? (
                <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">Kho lưu trữ: đã gửi ({archive.length}) · bấm để mở</Text>}>
                  <Card padding={2}>
                    <section style={{overflowX: "auto", position: "relative"}}><section style={{minWidth: 560}}>
                    <Table data={archive.map(a => ({...a, id: a.key}))} idKey="id" density="compact" verticalAlign="top" columns={[
                      {key: 'title', header: 'Mục', renderCell: a => <Text weight="semibold">{a.title}</Text>},
                      {key: 'choice', header: 'Bạn đã chọn', renderCell: a => <Clamp lines={1} text={!a.choice ? '–' : a.choice.option === 'khac' ? `Phương án khác${a.choice.note ? ': ' + a.choice.note : ''}` : [a.choice.option, a.choice.label].filter(Boolean).join(' · ')} />},
                      {key: 'at', header: 'Lúc', renderCell: a => <Text type="supporting" color="secondary">{a.choice?.at ? fmt(a.choice.at) : ''}</Text>},
                    ]} />
                    </section></section>
                  </Card>
                </Collapsible>
              ) : null}
            </Section>

            <Divider />

            <Section id="viec" title="Việc trên bảng" lead="Theo docs/TODO.md. Việc đang làm và bị chặn lên đầu; việc đã xong thu gọn ở dưới.">
              <Card padding={2}>
                <section style={{overflowX: "auto", position: "relative"}}><section style={{minWidth: 720}}>
                <Table data={T.filter(t => t.state !== 'x').sort((a, b) => '~! '.indexOf(a.state) - '~! '.indexOf(b.state)).map(t => ({...t, key: t.id}))}
                  columns={taskCols} idKey="key" density="compact" hasHover verticalAlign="top"
                  emptyState={<EmptyState title="Không còn việc mở" description="Mọi việc trên bảng đã xong." isCompact />} />
                </section></section>
              </Card>
              <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">Việc đã xong ({cnt('x')}) · bấm để mở</Text>}>
                <Card padding={2}>
                  <section style={{overflowX: "auto", position: "relative"}}><section style={{minWidth: 720}}>
                  <Table data={T.filter(t => t.state === 'x').reverse().map(t => ({...t, key: t.id}))}
                    columns={taskCols} idKey="key" density="compact" hasHover verticalAlign="top" />
                  </section></section>
                </Card>
              </Collapsible>
            </Section>

            <Divider />

            <Section id="lenh" title="Mọi lệnh đã chạy" lead="Hook ở máy ghi lệnh Bash, việc giao subagent và file được sửa. Chuỗi giống khóa hay token đã được che.">
              <HStack gap={3} wrap="wrap" vAlign="end">
                <Selector label="Model" value={who} onChange={v => setWho(v ?? 'all')} width={200}
                  options={[{value: 'all', label: 'Mọi model'}, ...agentsInLog.map(a => ({value: a, label: '@' + a}))]} />
                <Selector label="Loại" value={kind} onChange={v => setKind(v ?? 'all')} width={200}
                  options={[{value: 'all', label: 'Mọi loại'}, {value: 'cmd', label: 'Lệnh'}, {value: 'agent', label: 'Giao việc'}, {value: 'file', label: 'Sửa file'}, {value: 'sub', label: 'Subagent'}]} />
                <TextInput label="Tìm" type="search" value={q} onChange={v => setQ(v)} placeholder="Tìm trong lệnh…" startIcon="search" hasClear width={280} />
              </HStack>
              <Card padding={2}>
                <section style={{overflowX: "auto", position: "relative"}}><section style={{minWidth: 720}}>
                <Table data={rows} columns={actCols} idKey="id" density="compact" hasHover verticalAlign="top"
                  emptyState={<EmptyState title="Chưa có lệnh nào" description="Nhật ký xuất hiện sau khi đội ở máy chạy với hook mới và PM đẩy lên." isCompact />} />
                </section></section>
              </Card>
              <Text type="supporting" color="secondary">Hiện {rows.length} dòng mới nhất trong {D.activity.length} dòng nhật ký.</Text>
            </Section>

            <Divider />

            <Section id="anh" title="Ảnh thiết kế theo giai đoạn" lead="Mọi ảnh đề xuất và ảnh đã chọn, xếp theo mốc.">
              {['M0', 'M1', 'M2', 'M3', 'M4', 'M5'].filter(s => s === 'M0' || P.some(p => p.stage === s)).map(s => {
                const items = P.filter(p => p.stage === s).flatMap(p => p.options.flatMap(o => o.imgs.map(IMG).filter(Boolean).map(src => ({src: src as string, cap: `${p.id} ${o.key} · ${p.title}`, chosen: !!p.pick && p.pick.option.startsWith(o.key)}))));
                if (s === 'M0' && IMG(D.ref)) items.unshift({src: IMG(D.ref)!, cap: 'Tham chiếu UI từ bộ kit', chosen: false});
                return (
                  <VStack key={s} gap={2}>
                    <HStack gap={2} vAlign="center"><Heading level={4} accessibilityLevel={3}>{s}</Heading><Text type="supporting" color="secondary">{items.length} ảnh</Text></HStack>
                    {items.length ? (
                      <HStack gap={3} wrap="wrap">
                        {items.map((it, i) => (
                          <VStack key={i} gap={1}>
                            <Thumbnail src={it.src} alt={it.cap} label={it.cap} onClick={() => open(items.map(x => x.src), i, it.cap)} style={{width: 150, height: 150}} />
                            <Text type="supporting" color="secondary">{it.cap}</Text>
                            {it.chosen ? <Badge variant="success" label="Đã chọn" /> : null}
                          </VStack>
                        ))}
                      </HStack>
                    ) : <Text type="supporting" color="secondary">Chưa có ảnh.</Text>}
                  </VStack>
                );
              })}
              {['M1', 'M2', 'M3', 'M4', 'M5'].some(s => !P.some(p => p.stage === s)) ? (
                <Text type="supporting" color="secondary">Chưa có ảnh ở: {['M1', 'M2', 'M3', 'M4', 'M5'].filter(s => !P.some(p => p.stage === s)).join(', ')}.</Text>
              ) : null}
            </Section>

            <Divider />

            <Section id="pet" title="Pet nên được thiết kế thế nào"
              lead="Tỉ lệ so với Nhà Chinh Phục và ngôn ngữ khối hình của bốn pet demo. Đây là sơ đồ khối để định hướng; concept thật do artist và Codex trình ở mục Chờ duyệt.">
              <PetScale />
              <Markdown src={D.petGuide} />
            </Section>
          </VStack>

          {box ? <Lightbox isOpen onOpenChange={o => !o && setBox(null)} media={box.media} index={box.index} onIndexChange={i => setBox({...box, index: i})} hasZoom /> : null}
        </LayoutContent>
      }
    />
  );
}
