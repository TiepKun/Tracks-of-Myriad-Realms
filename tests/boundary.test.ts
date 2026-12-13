import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const IMPORT_RE = /(?:from\s+|import\s*\(?\s*|import\s+)['"]([^'"]+)['"]/g;
const SOURCE_RE = /\.(ts|tsx|mts)$/;

export type Layer = 'core' | 'game';

// Bỏ comment // (cả cuối dòng) và khối /* */ đơn giản, không cần parser.
function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|\s)\/\/.*$/, '$1'))
    .join('\n');
}

function badImport(spec: string, layer: Layer): string | null {
  if (spec === 'three' || spec.startsWith('three/')) return `import ${spec}`;
  const local = spec.startsWith('.') || spec.startsWith('@/') || spec.startsWith('/src/');
  if (!local) return null;
  const segs = spec.split('/');
  for (const s of segs) {
    if (s === 'render' || s === 'ui' || s === 'platform') return `import ${spec}`;
    if (layer === 'core' && s === 'game') return `import ${spec}`;
  }
  return null;
}

const CORE_PATTERNS: [RegExp, string][] = [
  [/\bMath\.random\b/, 'Math.random'],
  [/\bnew\s+Date\b|\bDate\s*\.\s*\w+|\bDate\s*\(/, 'Date'],
  [/\bcrypto\s*\.\s*(?:getRandomValues|randomUUID)\b/, 'crypto ngẫu nhiên'],
  [/\bperformance\b/, 'performance'],
  [/\bsetTimeout\b/, 'setTimeout'],
  [/\bsetInterval\b/, 'setInterval'],
];

/** Trả về danh sách vi phạm (rỗng nếu hợp lệ). */
export function findViolations(fileText: string, layer: Layer): string[] {
  const text = stripComments(fileText);
  const out: string[] = [];
  for (const m of text.matchAll(IMPORT_RE)) {
    const v = badImport(m[1] as string, layer);
    if (v) out.push(v);
  }
  if (layer === 'core') {
    for (const [re, name] of CORE_PATTERNS) if (re.test(text)) out.push(`dùng ${name}`);
  }
  return out;
}

function listSources(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listSources(p));
    else if (SOURCE_RE.test(p)) out.push(p);
  }
  return out;
}

describe('ranh giới core/game', () => {
  for (const layer of ['core', 'game'] as const) {
    it(`src/${layer} không vi phạm ranh giới`, () => {
      const bad: string[] = [];
      for (const f of listSources(join(root, 'src', layer))) {
        for (const v of findViolations(readFileSync(f, 'utf8'), layer)) bad.push(`${f}: ${v}`);
      }
      expect(bad).toEqual([]);
    });
  }
});

// T-130 G1. render và ui ngang hàng: không import nhau (kiểu dùng chung nằm ở src/game).
describe('ranh giới render/ui', () => {
  const crossImports = (text: string, other: 'render' | 'ui'): string[] =>
    [...stripComments(text).matchAll(IMPORT_RE)].map((m) => m[1] as string).filter((spec) => spec.startsWith('.') && spec.split('/').includes(other));
  for (const [dir, other] of [['render', 'ui'], ['ui', 'render']] as const) {
    it(`src/${dir} không import src/${other}`, () => {
      const bad: string[] = [];
      for (const f of listSources(join(root, 'src', dir))) for (const v of crossImports(readFileSync(f, 'utf8'), other)) bad.push(`${f}: ${v}`);
      expect(bad).toEqual([]);
    });
  }
  it('bắt import chéo (test âm)', () => {
    expect(crossImports(`import type { X } from '../ui/battle-model';`, 'ui')).toEqual(['../ui/battle-model']);
    expect(crossImports(`import type { X } from '../game/stage-view';`, 'ui')).toEqual([]);
  });
});

describe('findViolations (test âm)', () => {
  it('bắt import three', () => {
    expect(findViolations(`import * as T from 'three';`, 'core')).not.toEqual([]);
    expect(findViolations(`import { x } from 'three/examples/x';`, 'game')).not.toEqual([]);
    expect(findViolations(`import { x } from './three-utils';`, 'game')).toEqual([]);
  });
  it('bắt import render/ui/platform mọi dạng', () => {
    for (const layer of ['core', 'game'] as const) {
      expect(findViolations(`import a from '../render';`, layer)).not.toEqual([]);
      expect(findViolations(`import a from '../../render/x';`, layer)).not.toEqual([]);
      expect(findViolations(`import a from '@/ui/hud';`, layer)).not.toEqual([]);
      expect(findViolations(`const a = await import('../platform/dom');`, layer)).not.toEqual([]);
      expect(findViolations(`import a from './rendering';`, layer)).toEqual([]);
    }
  });
  it('bắt import tuyệt đối kiểu Vite /src/...', () => {
    expect(findViolations(`import x from '/src/render/x'`, 'core')).not.toEqual([]);
    expect(findViolations(`import x from '/src/ui/hud';`, 'game')).not.toEqual([]);
    expect(findViolations(`import x from '/src/game/x';`, 'core')).not.toEqual([]);
    expect(findViolations(`import x from '/src/core/x';`, 'game')).toEqual([]);
  });
  it('core cấm import game, game thì được', () => {
    expect(findViolations(`import a from '../game/x';`, 'core')).not.toEqual([]);
    expect(findViolations(`import a from '@/game';`, 'core')).not.toEqual([]);
    expect(findViolations(`import a from '../core/x';`, 'game')).toEqual([]);
    expect(findViolations(`import a from '../world/x';`, 'core')).toEqual([]);
  });
  it('core cấm Math.random', () => {
    expect(findViolations(`const x = Math.random();`, 'core')).not.toEqual([]);
    expect(findViolations(`const x = rng.next();`, 'core')).toEqual([]);
    expect(findViolations(`const x = Math.random();`, 'game')).toEqual([]);
  });
  it('core cấm Date', () => {
    expect(findViolations(`const t = new Date();`, 'core')).not.toEqual([]);
    expect(findViolations(`const t = Date.now();`, 'core')).not.toEqual([]);
    expect(findViolations(`const t = Date();`, 'core')).not.toEqual([]);
    expect(findViolations(`const t = String(Date ());`, 'core')).not.toEqual([]);
    expect(findViolations(`const updated = 1;`, 'core')).toEqual([]);
    expect(findViolations(`const d = getDate(x); const u = update(1);`, 'core')).toEqual([]);
    expect(findViolations(`const t = Date();`, 'game')).toEqual([]);
  });
  it('core cấm crypto ngẫu nhiên', () => {
    expect(findViolations(`const a = crypto.getRandomValues(new Uint8Array(4));`, 'core')).not.toEqual([]);
    expect(findViolations(`const id = crypto.randomUUID();`, 'core')).not.toEqual([]);
    expect(findViolations(`const id = globalThis.crypto.randomUUID();`, 'core')).not.toEqual([]);
    expect(findViolations(`const id = crypto . randomUUID ();`, 'core')).not.toEqual([]);
    expect(findViolations(`const c = cryptography.randomUUIDish;`, 'core')).toEqual([]);
    expect(findViolations(`const id = crypto.randomUUID();`, 'game')).toEqual([]);
  });
  it('core cấm performance', () => {
    expect(findViolations(`const t = performance.now();`, 'core')).not.toEqual([]);
    expect(findViolations(`const perf = 1;`, 'core')).toEqual([]);
  });
  it('core cấm setTimeout và setInterval', () => {
    expect(findViolations(`setTimeout(() => {}, 1);`, 'core')).not.toEqual([]);
    expect(findViolations(`setInterval(f, 1);`, 'core')).not.toEqual([]);
    expect(findViolations(`const timeoutMs = 5;`, 'core')).toEqual([]);
  });
  it('bỏ qua comment', () => {
    expect(findViolations(`// không dùng Math.random\nconst a = 1;`, 'core')).toEqual([]);
    expect(findViolations(`const a = 1; // Date.now không dùng`, 'core')).toEqual([]);
    expect(findViolations(`// import x from '../render';`, 'core')).toEqual([]);
  });
});
