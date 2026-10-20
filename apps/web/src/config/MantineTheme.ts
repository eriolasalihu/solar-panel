import type {
  CSSVariablesResolver,
  MantineColorsTuple,
  MantineThemeOverride,
} from '@mantine/core';

/*
 * Mantine palettes built from the design tokens (src/assets/styles/theme.css).
 * Each tuple has 10 shades with index 6 = the token's base colour, lighter
 * towards 0 and darker towards 9 (generated in OKLCH so the hue holds).
 * App code passes these names to `color=`: brand, navy, accent, success,
 * warning, danger, info, neutral — never red/green/gray/yellow/orange.
 */

/** Logo blue #2667FF: the primary colour (buttons, links, focus). */
export const brand: MantineColorsTuple = [
  '#F3F7FF',
  '#C7DAFF',
  '#A4C3FF',
  '#84ADFE',
  '#6497FF',
  '#4680FF',
  '#2667FF',
  '#0C46D2',
  '#002A9C',
  '#001560',
];

/** Logo navy #101545: sidebar, brand headings, the engineer's dark buttons. */
const navy: MantineColorsTuple = [
  '#F5F7FD',
  '#B9C1DB',
  '#8D97BA',
  '#68729B',
  '#46517D',
  '#293260',
  '#101545',
  '#0B0E3B',
  '#070831',
  '#040327',
];

/** Sun yellow #FFC93C: the accent (current step, highlights). Dark text on it. */
const accent: MantineColorsTuple = [
  '#FBF6EB',
  '#FFEDC5',
  '#FEE5AE',
  '#FFDE95',
  '#FFD77C',
  '#FFD05F',
  '#FFC93C',
  '#D9A719',
  '#B28802',
  '#8B6901',
];

const success: MantineColorsTuple = [
  '#F0FAF3',
  '#BBE3C9',
  '#98CFAC',
  '#78BB92',
  '#5AA87B',
  '#3A9665',
  '#0D8550',
  '#02643A',
  '#004426',
  '#012714',
];

const warning: MantineColorsTuple = [
  '#FEF5EE',
  '#FED8BC',
  '#FDC092',
  '#F5AC74',
  '#EC9A57',
  '#E38838',
  '#D97706',
  '#AC5D04',
  '#804403',
  '#582D02',
];

const danger: MantineColorsTuple = [
  '#FEF4F3',
  '#FECBC6',
  '#FEA8A1',
  '#FC857F',
  '#F06964',
  '#E24C4C',
  '#D42A33',
  '#A7011B',
  '#740210',
  '#450006',
];

const info: MantineColorsTuple = [
  '#F0F8FF',
  '#BBDEFE',
  '#95C8F6',
  '#75B4EA',
  '#57A0DE',
  '#388DD1',
  '#0B7BC4',
  '#015B95',
  '#023E66',
  '#00223C',
];

const neutral: MantineColorsTuple = [
  '#F5F7FA',
  '#D1D9E5',
  '#B7C2D1',
  '#A0ACBE',
  '#8B98AC',
  '#77869B',
  '#64748B',
  '#48566B',
  '#2D3A4C',
  '#15202F',
];

// Mantine's dark surfaces, on the same slate scale as theme.css so Mantine
// components (inputs, menus, modals) match the Tailwind-styled cards.
// Index 7 is the page background, 6 inputs, 4 borders, 0 text.
const dark: MantineColorsTuple = [
  '#E2E8F0',
  '#CBD5E1',
  '#94A3B8',
  '#64748B',
  '#334155',
  '#273449',
  '#1A2436',
  '#111A2C',
  '#090E1A',
  '#05080F',
];

const inputClassNames = {
  label: 'text-sm/6 pb-1 font-medium text-default',
};

// Every text field is 'md' (16px type on phones, so iPhone Safari doesn't
// zoom in on focus). Dense places (tables, filters) can still pass size='sm'.
const fieldDefaults = {
  defaultProps: { size: 'md', radius: 'lg', classNames: inputClassNames },
};

// Mantine's own text/border/error colours follow the tokens, so Mantine
// components and Tailwind-styled ones read as one system in both schemes.
const tokenVariables = {
  '--mantine-color-text': 'rgb(var(--c-text-default))',
  '--mantine-color-dimmed': 'rgb(var(--c-text-secondary))',
  '--mantine-color-default-border': 'rgb(var(--c-line-strong))',
  '--mantine-color-error': 'rgb(var(--c-danger-fg))',
  '--mantine-color-anchor': 'rgb(var(--c-primary-fg))',
  '--mantine-color-placeholder': 'rgb(var(--c-text-tertiary))',
};

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: tokenVariables,
  // The navy pills (main buttons, open tab) would vanish on the dark
  // page: there they take the logo blue.
  dark: {
    ...tokenVariables,
    '--mantine-color-navy-filled': 'var(--mantine-color-brand-6)',
    '--mantine-color-navy-filled-hover': 'var(--mantine-color-brand-7)',
  },
});

export const theme: MantineThemeOverride = {
  cursorType: 'pointer',
  fontFamily: "'Inter Variable', system-ui, sans-serif",
  primaryColor: 'brand',
  // Index 6 (#2667FF) in both schemes: the lighter shade 5 gives white
  // button text only 3.6:1, below the 4.5:1 text minimum.
  primaryShade: { light: 6, dark: 6 },
  // Filled components pick dark text on light fills (accent, warning).
  autoContrast: true,
  luminanceThreshold: 0.25,
  colors: {
    brand,
    navy,
    accent,
    success,
    warning,
    danger,
    info,
    neutral,
    dark,
  },

  components: {
    // The look (soft paper, white cards, ink pills): the main button is a
    // navy pill, the others white pills; round icon buttons.
    Button: { defaultProps: { radius: 'xl', fw: 600, color: 'navy' } },
    ActionIcon: { defaultProps: { radius: 'xl' } },
    Badge: {
      defaultProps: { radius: 'xl' },
      classNames: { root: 'normal-case' },
    },
    // Every dialog in DP-Admin's style: 12px corners, centred, a quiet
    // title (Sheet, FormModal and ConfirmModal build on the same).
    Modal: {
      defaultProps: {
        radius: 12,
        centered: true,
        transitionProps: { transition: 'fade-up', duration: 300 },
      },
      classNames: { title: 'text-base font-medium text-default' },
    },
    Drawer: { defaultProps: { radius: 'xl' } },
    Popover: { defaultProps: { radius: 'lg' } },
    Tooltip: { defaultProps: { withArrow: true } },
    Menu: { defaultProps: { radius: 'lg' } },
    // One switch look everywhere ("Të hapura / Të zgjidhura"): a pill
    // track with a white pill on the picked option.
    SegmentedControl: {
      defaultProps: { radius: 'xl', size: 'sm' },
      classNames: { root: 'bg-surface-muted ring-1 ring-line/60' },
    },
    // Tabs are pills in a white track; the open one is navy (the pages'
    // own tabs and the ones inside cards alike).
    Tabs: {
      defaultProps: { variant: 'pills', radius: 'xl', color: 'navy' },
      classNames: {
        list: '!flex-nowrap w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1 shadow-card ring-1 ring-line/60 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        tab: 'h-9 shrink-0 whitespace-nowrap px-4 text-sm font-medium [&:not([data-active])]:text-secondary [&:not([data-active])]:hover:bg-surface-hover',
      },
    },
    TextInput: fieldDefaults,
    Textarea: fieldDefaults,
    PasswordInput: fieldDefaults,
    NumberInput: fieldDefaults,
    Autocomplete: fieldDefaults,
    MultiSelect: fieldDefaults,
    TagsInput: fieldDefaults,
    NativeSelect: fieldDefaults,
    FileInput: fieldDefaults,
    DatePickerInput: fieldDefaults,
    DateInput: fieldDefaults,
    TimeInput: fieldDefaults,
    Select: {
      defaultProps: {
        size: 'md',
        classNames: {
          ...inputClassNames,
          input: 'focus-within:border-primary',
        },
      },
    },
    Input: { defaultProps: { size: 'md' }, classNames: { input: 'min-w-0' } },
  },
};
