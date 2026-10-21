/** @type {import('tailwindcss').Config} */

// Every color reads a CSS variable from src/assets/styles/theme.css, so the
// dark color scheme can swap them all at once.
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const scale = (family: string) =>
  Object.fromEntries(STEPS.map((step) => [step, v(`${family}-${step}`)]));
// A status colour's four roles: tinted background, text/icon, ring/edge, dots/bars.
const status = (name: string) => ({
  soft: v(`${name}-soft`),
  fg: v(`${name}-fg`),
  line: v(`${name}-line`),
  solid: v(`${name}-solid`),
});

// The raw Tailwind palette: for charts, the 3D scene and illustrations only.
// UI code uses the tokens below (`npm run lint:colors` checks it).
const palette = {
  transparent: 'transparent',
  current: 'currentColor',
  inherit: 'inherit',
  white: v('white'),
  black: v('black'),
  blue: scale('blue'),
  red: scale('red'),
  amber: scale('amber'),
  emerald: scale('emerald'),
  violet: scale('violet'),
  green: scale('green'),
  teal: scale('teal'),
  orange: scale('orange'),
  indigo: scale('indigo'),
  fuchsia: scale('fuchsia'),
  gray: scale('gray'),
  yellow: scale('yellow'),
  sky: scale('sky'),
  cyan: scale('cyan'),
  rose: scale('rose'),
  lime: scale('lime'),
  purple: scale('purple'),
  pink: scale('pink'),
  slate: scale('slate'),
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Mantine puts the active scheme on <html>; `dark:` follows it too.
  darkMode: ['selector', '[data-mantine-color-scheme="dark"]'],
  theme: {
    colors: palette,
    extend: {
      colors: {
        // ---- Design tokens (theme.css; guide: src/components/common/README.md)
        primary: {
          DEFAULT: v('primary'),
          hover: v('primary-hover'),
          soft: v('primary-soft'),
          fg: v('primary-fg'),
        },
        'on-primary': v('on-primary'),
        navy: {
          DEFAULT: v('navy'),
          fg: v('navy-fg'),
          muted: v('navy-muted'),
          hover: v('navy-hover'),
        },
        'on-navy': v('on-navy'),
        accent: {
          DEFAULT: v('accent'),
          soft: v('accent-soft'),
          fg: v('accent-fg'),
        },
        'on-accent': v('on-accent'),
        canvas: v('canvas'),
        surface: {
          DEFAULT: v('surface'),
          muted: v('surface-muted'),
          hover: v('surface-hover'),
        },
        line: {
          DEFAULT: v('line'),
          strong: v('line-strong'),
        },
        // Text: headings/body, descriptions, non-essential hints only.
        default: v('text-default'),
        secondary: v('text-secondary'),
        tertiary: v('text-tertiary'),
        success: status('success'),
        warning: status('warning'),
        danger: status('danger'),
        info: status('info'),
        neutral: status('neutral'),
      },
      letterSpacing: {
        tightest: '-0.02em', // -2%
      },
      boxShadow: {
        // Hover lift of an interactive Card.
        raised: '0 12px 36px rgb(16 21 69 / 0.09)',
        // The resting card: barely there, so white floats on the paper.
        card: '0 1px 2px rgb(16 21 69 / 0.04), 0 6px 20px rgb(16 21 69 / 0.04)',
      },
    },
  },
  plugins: [],
};
