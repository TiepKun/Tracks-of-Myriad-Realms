import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';
import {themes} from './astryx-themes';

// Sáng, tươi, ấm: vàng nắng, san hô, hồng. Tránh tông xanh lam chủ đạo.
export const colorModes = ['light'];

export const realmTheme = defineTheme({
  name: 'van-gioi',
  extends: themes.neutral,
  palette: themePalette({
    accent: '#f2552c',
    neutral: '#8c7a68',
    success: '#2b8a3e',
    warning: '#e8890c',
    danger: '#d6336c',
    vibrancy: 85,
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    scale: {base: 15, ratio: 1.22},
    body: {family: 'Be Vietnam Pro', fallbacks: 'system-ui, sans-serif'},
    heading: {family: 'Plus Jakarta Sans', fallbacks: 'Be Vietnam Pro, system-ui, sans-serif'},
  },
  radius: {base: 10, multiplier: 1.2},
  tokens: {
    '--color-background-body': ['#fff8ef', '#fff8ef'],
    '--color-background-surface': ['#ffffff', '#ffffff'],
  },
  localTokens: {
    '--realm-sky': ['linear-gradient(120deg,#ffd36b 0%,#ff9a62 38%,#ff6f91 72%,#c86dd7 100%)', 'linear-gradient(120deg,#ffd36b 0%,#ff9a62 38%,#ff6f91 72%,#c86dd7 100%)'],
    '--realm-ink-on-sky': ['#3a1626', '#3a1626'],
  },
});

// Màu họ model, đã kiểm bằng validate_palette (nền trắng, CVD đạt).
export const FAMILY_COLOR: Record<string, string> = {
  Opus: '#d6336c',
  Sonnet: '#c96a00',
  Codex: '#7048e8',
  Haiku: '#2b8a3e',
};
export const FAMILIES = ['Opus', 'Sonnet', 'Codex', 'Haiku'] as const;
