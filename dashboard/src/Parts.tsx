import {useEffect, useRef, useState, type ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Table} from '@astryxdesign/core/Table';

// ---------- Sơ đồ tỉ lệ pet ----------
// Khối hình định hướng, không phải concept. Màu nhấn là phần đặc điểm chính của từng pet.
const PETS = [
  {name: 'Nhà Chinh Phục', r: 1, kind: 'hero', body: '#ffe1c2', accent: '#f2552c'},
  {name: 'Cú La Bàn', r: 0.8, kind: 'owl', body: '#c9a7ff', accent: '#ffd23f'},
  {name: 'Ốc Bậc Thang', r: 0.6, kind: 'snail', body: '#ffb38a', accent: '#ff6f91'},
  {name: 'Nấm Ô', r: 0.5, kind: 'shroom', body: '#ffd9e4', accent: '#ff5d8f'},
  {name: 'Bọ Đèn', r: 0.4, kind: 'bug', body: '#b7e892', accent: '#ffe66d'},
] as const;

export function PetScale() {
  const ref = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(900);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 900));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 320, g = H - 56, narrow = w < 560;
  const u = Math.min(H * 0.7, (w / 6) * 1.5);
  const step = w / (PETS.length + 0.2);
  const shapes: ReactNode[] = [];
  PETS.forEach((p, i) => {
    const cx = step * (i + 0.6), h = u * p.r, wd = h * 0.75, top = g - h;
    const k = p.name;
    if (p.kind === 'hero') shapes.push(
      <g key={k}><rect x={cx - h * 0.16} y={top + h * 0.22} width={h * 0.32} height={h * 0.78} rx={h * 0.12} fill={p.body} />
        <path d={`M${cx - h * 0.2},${top + h * 0.3} L${cx},${top + h * 0.22} L${cx + h * 0.2},${top + h * 0.3} L${cx + h * 0.26},${top + h * 0.7} L${cx - h * 0.26},${top + h * 0.7}Z`} fill={p.accent} opacity={0.9} />
        <circle cx={cx} cy={top + h * 0.11} r={h * 0.11} fill={p.body} /></g>);
    if (p.kind === 'owl') shapes.push(
      <g key={k}><path d={`M${cx - wd * 0.45},${g} L${cx - wd * 0.38},${top + h * 0.25} L${cx - wd * 0.2},${top} L${cx},${top + h * 0.14} L${cx + wd * 0.2},${top} L${cx + wd * 0.38},${top + h * 0.25} L${cx + wd * 0.45},${g}Z`} fill={p.body} />
        <circle cx={cx} cy={top + h * 0.52} r={h * 0.14} fill="#fff" stroke={p.accent} strokeWidth={4} />
        <path d={`M${cx},${top + h * 0.41} L${cx + h * 0.045},${top + h * 0.52} L${cx},${top + h * 0.63} L${cx - h * 0.045},${top + h * 0.52}Z`} fill={p.accent} /></g>);
    if (p.kind === 'snail') shapes.push(
      <g key={k}><rect x={cx - wd * 0.62} y={g - h * 0.22} width={wd * 0.45} height={h * 0.22} rx={h * 0.1} fill={p.body} />
        {[0, 1, 2, 3].map(j => <rect key={j} x={cx - (wd * (1 - j * 0.2)) / 2 + wd * 0.1} y={g - (h / 4) * (j + 1)} width={wd * (1 - j * 0.2)} height={h / 4 - 3} rx={5} fill={j % 2 ? p.accent : p.body} />)}</g>);
    if (p.kind === 'shroom') shapes.push(
      <g key={k}><ellipse cx={cx} cy={g - h * 0.25} rx={wd * 0.42} ry={h * 0.25} fill="#c98b5e" />
        <path d={`M${cx - wd * 0.78},${top + h * 0.45} Q${cx},${top - h * 0.3} ${cx + wd * 0.78},${top + h * 0.45}Z`} fill={p.accent} />
        {[-0.45, -0.15, 0.15, 0.45].map(d => <circle key={d} cx={cx + wd * d} cy={top + h * 0.53} r={h * 0.05} fill="#7fd6ff" />)}</g>);
    if (p.kind === 'bug') shapes.push(
      <g key={k}><path d={`M${cx},${top} C${cx + wd * 0.55},${top + h * 0.35} ${cx + wd * 0.5},${g} ${cx},${g} C${cx - wd * 0.5},${g} ${cx - wd * 0.55},${top + h * 0.35} ${cx},${top}Z`} fill={p.body} />
        <circle cx={cx} cy={g - h * 0.3} r={h * 0.22} fill={p.accent} /></g>);
    shapes.push(
      <g key={k + 't'}>
        <text x={cx} y={g + 22} textAnchor="middle" fontSize={narrow ? 11 : 14} fontWeight={700} fill="var(--color-text-primary)">{narrow ? k.split(' ').pop() : k}</text>
        <text x={cx} y={g + 40} textAnchor="middle" fontSize={12} fill="var(--color-text-secondary)">{p.r === 1 ? '1,0' : String(p.r).replace('.', ',')} lần</text>
      </g>);
  });
  return (
    <Card padding={0} variant="yellow">
      <svg ref={ref} width="100%" height={H} role="img" aria-label="Sơ đồ tỉ lệ bốn pet demo so với Nhà Chinh Phục">
        <line x1={12} x2={w - 12} y1={g} y2={g} stroke="var(--color-border)" strokeWidth={2} />
        {shapes}
      </svg>
    </Card>
  );
}

// ---------- Markdown tối giản cho PET-GUIDE ----------
function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    out.push(m[1] ? <b key={i++}>{m[1]}</b> : <Text key={i++} type="code">{m[2]}</Text>);
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export function Markdown({src}: {src: string}) {
  if (!src) return <Text color="secondary">Chưa có docs/art/PET-GUIDE.md.</Text>;
  const L = src.split('\n');
  const out: ReactNode[] = [];
  let i = 0, k = 0;
  while (i < L.length) {
    const l = L[i];
    if (/^#\s/.test(l)) { i++; continue; }
    if (/^#{2,3}\s/.test(l)) { out.push(<Heading key={k++} level={3} accessibilityLevel={3}>{l.replace(/^#+\s/, '')}</Heading>); i++; continue; }
    if (/^\|/.test(l)) {
      const rows: string[] = [];
      while (i < L.length && /^\|/.test(L[i])) rows.push(L[i++]);
      const cells = (r: string) => r.split('|').slice(1, -1).map(c => c.trim());
      const head = cells(rows[0]);
      const data = rows.slice(2).map((r, ri) => ({id: String(ri), ...Object.fromEntries(cells(r).map((c, ci) => ['c' + ci, c]))}));
      out.push(<Card key={k++} padding={2}><Table data={data} idKey="id" density="compact" verticalAlign="top"
        columns={head.map((h, ci) => ({key: 'c' + ci, header: h, renderCell: (row: Record<string, string>) => <Text>{inline(row['c' + ci] ?? '')}</Text>}))} /></Card>);
      continue;
    }
    if (/^(-|\d+\.)\s/.test(l)) {
      const ordered = /^\d/.test(l);
      const items: string[] = [];
      while (i < L.length && /^(-|\d+\.)\s/.test(L[i])) items.push(L[i++].replace(/^(-|\d+\.)\s/, ''));
      const Tag = ordered ? 'ol' : 'ul';
      out.push(<Tag key={k++} style={{margin: 0, paddingInlineStart: '1.4em', listStyle: ordered ? 'decimal' : 'disc'}}>{items.map((x, j) => <li key={j}><Text>{inline(x)}</Text></li>)}</Tag>);
      continue;
    }
    if (l.trim()) {
      const p: string[] = [];
      while (i < L.length && L[i].trim() && !/^(#|\||-\s|\d+\.\s)/.test(L[i])) p.push(L[i++]);
      out.push(<Text key={k++}>{inline(p.join(' '))}</Text>);
      continue;
    }
    i++;
  }
  return <VStack gap={3}>{out}</VStack>;
}
