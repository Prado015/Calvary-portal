import { DepartmentAppearance } from '../services/department.service';

// ───────── small colour helpers ─────────
type RGB = [number, number, number];
export const hexToRgb = (hex: string): RGB => { const h = hex.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
export const rgbToHex = ([r, g, b]: RGB): string => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, t: number): string => { const x = hexToRgb(a), y = hexToRgb(b); return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); };
const channels = (hex: string): string => hexToRgb(hex).join(' ');
const luminance = (hex: string): number => {
  const f = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const [r, g, b] = hexToRgb(hex); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
/** Portal pages are light-on-dark, so a chosen background that is too light is darkened until text stays readable. */
const keepDark = (hex: string): string => { let c = hex; for (let i = 0; i < 12 && luminance(c) > 0.12; i++) c = mix(c, '#000000', 0.2); return c; };
/** Buttons use dark text on the accent colour, so an accent that is too dark is lightened. */
const keepBright = (hex: string): string => { let c = hex; for (let i = 0; i < 12 && luminance(c) < 0.22; i++) c = mix(c, '#ffffff', 0.15); return c; };

// ───────── presets (defaults only — administrators can override every value) ─────────
export interface ThemePreset {
  key: 'classic' | 'youth' | 'lm' | 'amm'; label: string;
  background: string; surface: string; primary: string; accent: string;
  heroTitle: string; heroSubtitle: string;
}
export const THEME_PRESETS: Record<ThemePreset['key'], ThemePreset> = {
  classic: { key: 'classic', label: 'Calvary classic', background: '#0d1525', surface: '#13213a', primary: '#2563eb', accent: '#c9922a', heroTitle: '', heroSubtitle: '' },
  youth: { key: 'youth', label: 'Youth Ministries', background: '#0B1428', surface: '#142746', primary: '#2563EB', accent: '#EABF50', heroTitle: 'Discipling the Next Generation', heroSubtitle: 'Knowing Christ · Growing in Faith · Serving His Kingdom' },
  lm: { key: 'lm', label: 'LM Department', background: '#211320', surface: '#382235', primary: '#9B5570', accent: '#DBA18D', heroTitle: 'Nurturing People, Equipping Disciples', heroSubtitle: 'Know Christ · Grow in Maturity · Serve in Ministry' },
  amm: { key: 'amm', label: 'AMM Department', background: '#0D1117', surface: '#1C2430', primary: '#95642E', accent: '#D4A54F', heroTitle: 'Developing Christlike Leaders', heroSubtitle: 'Serving · Equipping · Leading · Discipling' }
};

/** Which preset a department starts from: a preset an administrator picked, otherwise chosen automatically from its slug / name.
 *  ('default' and 'custom' both mean "no explicit preset", so Youth / LM / AMM get their own palettes out of the box.) */
export function presetFor(dept: { slug: string; name?: string }, saved?: string): ThemePreset {
  if (saved && saved in THEME_PRESETS) return THEME_PRESETS[saved as ThemePreset['key']];
  const key = `${dept.slug} ${dept.name || ''}`.toLowerCase();
  if (/\byouth\b|ctym/.test(key)) return THEME_PRESETS.youth;
  if (/\blm\b|ladies/.test(key)) return THEME_PRESETS.lm;
  if (/\bamm\b|adult men/.test(key)) return THEME_PRESETS.amm;
  return THEME_PRESETS.classic;
}

const GRADIENTS: Record<string, string> = {
  dusk: 'linear-gradient(160deg, #1b1f4b 0%, #4a2c5e 55%, #b4546a 100%)',
  dawn: 'linear-gradient(160deg, #1f3a5f 0%, #7a5a7a 55%, #e0875a 100%)',
  forest: 'linear-gradient(160deg, #0f2a22 0%, #1f4a3a 55%, #3f7a5e 100%)',
  ember: 'linear-gradient(160deg, #2a1410 0%, #6a2c1a 55%, #c2622a 100%)'
};

export interface ResolvedTheme {
  preset: ThemePreset;
  vars: Record<string, string>;            // CSS variables to put on the portal root element
  background: { type: string; css: string; fallback: string; imageUrl: string; position: string; size: string; overlay: number; blur: number; scope: string };
  hero: { enabled: boolean; eyebrow: string; title: string; subtitle: string; description: string; imageUrl: string; position: string; overlay: number; };
  logoUrl: string; tagline: string; initials: string;
  colors: { background: string; surface: string; primary: string; accent: string };
}

export const DEFAULT_TAGLINE = "It's All About Jesus.";

export function resolveTheme(dept: { name: string; slug: string; description?: string; appearance?: Partial<DepartmentAppearance> | null }): ResolvedTheme {
  const a: any = dept.appearance || {};
  const bgA: any = a.background || {};
  const heroA: any = a.hero || {};
  const preset = presetFor(dept, a.themePreset);

  const bg = keepDark(isHex(a.backgroundColor) ? a.backgroundColor : preset.background);
  const surface = keepDark(isHex(a.surfaceColor) ? a.surfaceColor : isHex(a.backgroundColor) ? mix(bg, '#ffffff', 0.07) : preset.surface);
  const primary = isHex(a.primaryColor) ? a.primaryColor : preset.primary;
  const accent = keepBright(isHex(a.accentColor) ? a.accentColor : preset.accent);
  const accentLight = mix(accent, '#ffffff', 0.22);
  const input = mix(bg, '#000000', 0.18);
  const text = '#F8FAFC';
  const muted = '#94A3B8'; // AA on every allowed background

  const overlay = Math.min(90, Math.max(0, Number(bgA.overlayOpacity ?? 65)));
  const blur = Math.min(20, Math.max(0, Number(bgA.blur ?? 0)));
  const type = bgA.type || 'default';
  const defaultCss = `radial-gradient(900px 420px at 90% -5%, ${hexAlpha(accent, 0.14)}, transparent 62%), radial-gradient(800px 500px at -5% 105%, ${hexAlpha(primary, 0.16)}, transparent 60%)`;
  let css = '';
  if (type === 'color' && isHex(bgA.color)) css = keepDark(bgA.color);
  else if (type === 'gradient' && GRADIENTS[bgA.gradientPreset]) css = GRADIENTS[bgA.gradientPreset];
  else if (type === 'default') css = defaultCss;

  const vars: Record<string, string> = {
    '--c-bg': channels(bg), '--c-surface': channels(surface), '--c-input': channels(input),
    '--c-accent': channels(accent), '--c-accent-light': channels(accentLight), '--c-primary': channels(primary),
    '--c-text': channels(text), '--c-muted': channels(muted),
    '--accent-gradient': `linear-gradient(135deg, ${accentLight} 0%, ${accent} 100%)`,
    // names from the design spec
    '--portal-background': bg, '--portal-surface': surface, '--portal-primary': primary, '--portal-accent': accent,
    '--portal-border': 'rgba(255,255,255,0.08)', '--portal-text-primary': text, '--portal-text-secondary': muted,
    '--portal-background-image': bgA.imageUrl && type === 'image' ? `url("${bgA.imageUrl}")` : 'none',
    '--portal-background-overlay': String(overlay / 100), '--portal-background-blur': `${blur}px`
  };

  const eyebrow = dept.name.toUpperCase();
  return {
    preset, vars, colors: { background: bg, surface, primary, accent },
    background: { type, css, fallback: defaultCss, imageUrl: type === 'image' ? bgA.imageUrl || '' : '', position: bgA.position || '50% 50%', size: bgA.size || 'cover', overlay, blur, scope: bgA.scope || 'dashboard' },
    hero: {
      enabled: heroA.enabled !== false, eyebrow,
      title: heroA.title || preset.heroTitle || dept.name,
      subtitle: heroA.subtitle || preset.heroSubtitle,
      description: heroA.description || dept.description || '',
      imageUrl: heroA.imageUrl || '', position: heroA.position || '50% 50%',
      overlay: Math.min(90, Math.max(0, Number(heroA.overlayOpacity ?? 50)))
    },
    logoUrl: a.logoUrl || '', tagline: a.tagline || DEFAULT_TAGLINE,
    initials: dept.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  };
}

function hexAlpha(hex: string, a: number): string { const [r, g, b] = hexToRgb(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; }
