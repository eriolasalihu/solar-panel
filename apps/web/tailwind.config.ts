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
        // The sidebar and the phone's bottom bar.
        sidebar: {
          DEFAULT: v('sidebar'),
          active: v('sidebar-active'),
          hover: v('sidebar-hover'),
          tile: v('sidebar-tile'),
          muted: v('sidebar-muted'),
        },
        'on-sidebar': v('on-sidebar'),
        accent: {
          DEFAULT: v('accent'),
          soft: v('accent-soft'),
          fg: v('accent-fg'),
        },
        'on-accent': v('on-accent'),
        canvas: v('canvas'),
        // The "Afatet e fazave" planner (Terreni U25).
        pl: {
          done: v('pl-done'),
          'done-line': v('pl-done-line'),
          'done-ink': v('pl-done-ink'),
          'late-bg': v('pl-late-bg'),
          'late-line': v('pl-late-line'),
          fill: v('pl-fill'),
          'plan-bg': v('pl-plan-bg'),
          'plan-line': v('pl-plan-line'),
          'plan-ink': v('pl-plan-ink'),
          'run-ink': v('pl-run-ink'),
          stripe: v('pl-stripe'),
          'pill-ring': v('pl-pill-ring'),
          muted: v('pl-muted'),
          hair: v('pl-hair'),
          week: v('pl-week'),
          month: v('pl-month'),
          today: v('pl-today'),
          'today-bg': v('pl-today-bg'),
          'today-ink': v('pl-today-ink'),
          'now-ink': v('pl-now-ink'),
          row: v('pl-row'),
          'cp-bg': v('pl-cp-bg'),
          'cp-line': v('pl-cp-line'),
          'cp-ink': v('pl-cp-ink'),
          'tip-bg': v('pl-tip-bg'),
          'tip-line': v('pl-tip-line'),
          'tip-label': v('pl-tip-label'),
          'tip-date': v('pl-tip-date'),
          'tip-ok': v('pl-tip-ok'),
          'tip-late': v('pl-tip-late'),
          'btn-line': v('pl-btn-line'),
          'tip-ink': v('pl-tip-ink'),
        },
        // Pushimet: one colour per kind of absence (profile board 4).
        leave: {
          annual: v('leave-annual'),
          'annual-soft': v('leave-annual-soft'),
          'annual-fg': v('leave-annual-fg'),
          sick: v('leave-sick'),
          'sick-soft': v('leave-sick-soft'),
          'sick-fg': v('leave-sick-fg'),
          leje: v('leave-leje'),
          'leje-soft': v('leave-leje-soft'),
          'leje-fg': v('leave-leje-fg'),
          unpaid: v('leave-unpaid'),
          'unpaid-soft': v('leave-unpaid-soft'),
          'unpaid-fg': v('leave-unpaid-fg'),
          holiday: v('leave-holiday'),
          'holiday-dot': v('leave-holiday-dot'),
          ring: v('leave-ring'),
          left: v('leave-left'),
        },
        // The five stages, light to dark (Pasqyra's stage colours).
        stage: {
          1: v('stage-1'),
          2: v('stage-2'),
          3: v('stage-3'),
          4: v('stage-4'),
          5: v('stage-5'),
        },
        surface: {
          DEFAULT: v('surface'),
          muted: v('surface-muted'),
          hover: v('surface-hover'),
          sunken: v('surface-sunken'),
        },
        // Fields and the white (second) button.
        control: {
          DEFAULT: v('control'),
          line: v('control-line'),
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
      fontFamily: {
        sans: ["'Plus Jakarta Sans Variable'", 'system-ui', 'sans-serif'],
      },
      // The type scale of the design reference (size, line height, weight).
      fontSize: {
        // Page title (h1): 32px, 26px on phones (see DpPageHeader).
        display: ['32px', { lineHeight: '1.15', fontWeight: '800' }],
        'display-sm': ['26px', { lineHeight: '1.15', fontWeight: '800' }],
        // Big number of a stat tile.
        kpi: ['38px', { lineHeight: '1.1', fontWeight: '800' }],
        // Card and section titles.
        title: ['17px', { lineHeight: '1.3', fontWeight: '700' }],
        // Row names, strong labels.
        lead: ['15px', { lineHeight: '1.35', fontWeight: '600' }],
        // Running text, buttons, nav.
        body: ['14.5px', { lineHeight: '1.45' }],
        // Descriptions under a title.
        sub: ['13.5px', { lineHeight: '1.45' }],
        // Notes under a row, pills.
        caption: ['12.5px', { lineHeight: '1.4' }],
        // Uppercase group labels.
        label: ['11px', { lineHeight: '1.3', fontWeight: '700' }],
      },
      letterSpacing: {
        tightest: '-0.02em', // -2%
        label: '0.09em',
      },
      borderRadius: {
        // Cards and dialogs; 18px on phones (`rounded-card-sm`).
        card: '22px',
        'card-sm': '18px',
        // Tiles inside a card (a person's column, a banner, a group).
        tile: '16px',
        // Buttons, nav items, icon buttons.
        control: '13px',
        // Text fields, the top bar's search and chips.
        field: '14px',
      },
      boxShadow: {
        // Hover lift of an interactive Card.
        raised: '0 14px 38px rgb(0 29 57 / 0.1)',
        // The resting card: barely there, so white floats on the page.
        card: '0 1px 2px rgb(0 29 57 / 0.04), 0 10px 30px rgb(0 29 57 / 0.05)',
        // The floating assistant button.
        fab: '0 10px 26px rgb(var(--c-primary) / 0.35)',
      },
    },
  },
  plugins: [],
};
