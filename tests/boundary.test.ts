import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const IMPORT_RE = /(?:from\s+|import\s*\(?\s*|import\s+)['"]([^'"]+)['"]/g;

function listTs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listTs(p));
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}

function forbidden(spec: string): boolean {
  if (spec === 'three' || spec.startsWith('three/')) return true;
  return /(^|\/)(render|ui|platform)(\/|$)/.test(spec) && spec.startsWith('.');
}

describe('ranh giới core/game', () => {
  for (const layer of ['core', 'game']) {
    const files = listTs(join(root, 'src', layer));
    it(`src/${layer} không import three, render, ui, platform`, () => {
      const bad: string[] = [];
      for (const f of files) {
        const text = readFileSync(f, 'utf8');
        for (const m of text.matchAll(IMPORT_RE)) {
          if (forbidden(m[1] as string)) bad.push(`${f}: ${m[1]}`);
        }
      }
      expect(bad).toEqual([]);
    });
  }
});
