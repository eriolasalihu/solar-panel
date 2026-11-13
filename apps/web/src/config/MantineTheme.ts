import type {
  CSSVariablesResolver,
  MantineColorsTuple,
  MantineThemeOverride,
} from '@mantine/core';

/*
 * Mantine palettes built from the design tokens (src/assets/styles/theme.css).
 * Each tuple has 10 shades with index 6 = the token's base colour, lighter
 * towards 0 and darker towards 9.
 * App code passes these names to `color=`: brand, navy, accent, success,
 * warning, danger, info, neutral — never red/green/gray/yellow/orange.
 * What a filled / light / outline component really paints comes from the
 * tokens (see `cssVariablesResolver` below), so both schemes stay exact.
 */

/** Deep blue #11396A: the primary colour (buttons, links, focus). */
export const brand: MantineColorsTuple = [
  '#F1F6FC',
  '#DCEAF7',
  '#BDD4EE',
  '#94B6DF',
  '#6692CB',
  '#3B6CAF',
  '#11396A',
  '#0C2C54',
  '#0B2241',
  '#06162C',
];

/** Navy #0B2241: sidebar, brand headings, dark fills. */
const navy: MantineColorsTuple = [
  '#F2F6FB',
  '#C3CFE5',
  '#9AAEC9',
  '#7189AB',
  '#4C678D',
  '#2B4770',
  '#0B2241',
  '#081B36',
  '#06142A',
  '#030C1C',
];

/** Amber #F0A33A: the accent and "waiting". Dark text on it. */
const accent: MantineColorsTuple = [
  '#FEF7EC',
  '#FAEED8',
  '#F8DFB4',
  '#F6CE8C',
  '#F4BF6A',
  '#F2B150',
  '#F0A33A',
  '#CB8320',
  '#A3650E',
  '#884E04',
];

const success: MantineColorsTuple = [
  '#EEF8F2',
  '#DCEFE1',
  '#B5DFC8',
  '#8CCDAB',
  '#66BC90',
  '#47AD7B',
  '#2E9E6A',
  '#207A4C',
  '#165A39',
  '#0C3A24',
];

const warning: MantineColorsTuple = accent;

const danger: MantineColorsTuple = [
  '#FDF2F1',
  '#FBE9E7',
  '#F5CFCD',
  '#EDA9A9',
  '#E48286',
  '#DA5E63',
  '#D03B41',
  '#B42318',
  '#8A1C1F',
  '#5E1215',
];

const info: MantineColorsTuple = [
  '#EFF6FC',
  '#DCEAF7',
  '#B9D5F0',
  '#8FBCE5',
  '#68A3D9',
  '#4A90CD',
  '#2F7FC1',
  '#1F63A0',
  '#154688',
  '#0C2C54',
];

const neutral: MantineColorsTuple = [
  '#F4F7FA',
  '#E3E9F0',
  '#CFD9E3',
  '#B3C2D1',
  '#8AA4BC',
  '#718BA4',
  '#5B7189',
  '#4A6178',
  '#33475C',
  '#1B2A3A',
];

// Mantine's dark surfaces, on the same scale as theme.css so Mantine
// components (inputs, menus, modals) match the Tailwind-styled cards.
// Index 7 is the surface (cards, menus), 8 the page, 6 inputs, 4 borders,
// 0 text.
const dark: MantineColorsTuple = [
  '#E6EDF7',
  '#B5C1D1',
  '#8593A6',
  '#5F6C80',
  '#31394C',
  '#262D3D',
  '#1E2736',
  '#151D2A',
  '#0C1220',
  '#080C16',
];

const FONT = "'Plus Jakarta Sans Variable', system-ui, sans-serif";

const token = (name: string) => `rgb(var(--c-${name}))`;
// A step darker (light scheme) or lighter (dark scheme) for hover.
const mix = (a: string, b: string, share: number) =>
  `color-mix(in srgb, ${token(a)} ${share}%, ${token(b)})`;

// The brand colours (brand, navy) paint with the primary tokens: one main
// button colour everywhere, deep blue on light and a lighter blue on dark.
const primaryVariables = (name: string) => ({
  [`--mantine-color-${name}-filled`]: token('primary'),
  [`--mantine-color-${name}-filled-hover`]: token('primary-hover'),
  [`--mantine-color-${name}-light`]: token('primary-soft'),
  [`--mantine-color-${name}-light-hover`]: mix('primary-soft', 'primary', 90),
  [`--mantine-color-${name}-light-color`]: token('primary-fg'),
  [`--mantine-color-${name}-outline`]: token('primary-fg'),
  [`--mantine-color-${name}-outline-hover`]: token('primary-soft'),
  [`--mantine-color-${name}-text`]: token('primary-fg'),
});

// A status colour means the same in a Mantine Badge/Button/Alert as in a
// Tailwind pill: soft background, fg text, solid fill.
const statusVariables = (name: string, tokenName = name) => ({
  [`--mantine-color-${name}-filled`]: token(`${tokenName}-solid`),
  [`--mantine-color-${name}-filled-hover`]: mix(
    `${tokenName}-solid`,
    `${tokenName}-fg`,
    82,
  ),
  [`--mantine-color-${name}-light`]: token(`${tokenName}-soft`),
  [`--mantine-color-${name}-light-hover`]: mix(
    `${tokenName}-soft`,
    `${tokenName}-solid`,
    88,
  ),
  [`--mantine-color-${name}-light-color`]: token(`${tokenName}-fg`),
  [`--mantine-color-${name}-outline`]: token(`${tokenName}-fg`),
  [`--mantine-color-${name}-outline-hover`]: token(`${tokenName}-soft`),
  [`--mantine-color-${name}-text`]: token(`${tokenName}-fg`),
});

// Mantine's own text/border/error colours follow the tokens, so Mantine
// components and Tailwind-styled ones read as one system in both schemes.
const tokenVariables = {
  '--mantine-color-text': token('text-default'),
  '--mantine-color-dimmed': token('text-secondary'),
  '--mantine-color-error': token('danger-fg'),
  '--mantine-color-anchor': token('primary-fg'),
  '--mantine-color-placeholder': token('text-tertiary'),
  // The white (second) button and every field.
  '--mantine-color-default': token('control'),
  '--mantine-color-default-hover': token('surface-hover'),
  '--mantine-color-default-color': token('text-default'),
  '--mantine-color-default-border': token('control-line'),
  ...primaryVariables('brand'),
  ...primaryVariables('navy'),
  ...statusVariables('success'),
  ...statusVariables('warning'),
  ...statusVariables('accent', 'warning'),
  ...statusVariables('danger'),
  ...statusVariables('info'),
  ...statusVariables('neutral'),
};

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: tokenVariables,
  dark: tokenVariables,
});

const inputClassNames = {
  label: 'pb-1.5 text-sm font-bold text-default',
};

// Every text field is 'md' (16px type on phones, so iPhone Safari doesn't
// zoom in on focus), 46px high with 14px corners. Dense places (tables,
// filters) can still pass size='sm'.
const fieldVars = (_: unknown, props: { size?: unknown }) =>
  props.size === 'md'
    ? {
        wrapper: {
          '--input-height': '46px',
          '--input-fz': '15px',
        },
      }
    : { wrapper: {} };

const fieldDefaults = {
  defaultProps: { size: 'md', radius: 14, classNames: inputClassNames },
  vars: fieldVars,
};

export const theme: MantineThemeOverride = {
  cursorType: 'pointer',
  fontFamily: FONT,
  headings: { fontFamily: FONT, fontWeight: '700' },
  primaryColor: 'brand',
  // Index 6 in both schemes; the painted colour comes from the tokens.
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
    // The look (cool page, white cards, deep-blue buttons): the main button
    // is filled, the second one white with a border; both 44px high with
    // 13px corners. Icon buttons are rounded squares.
    Button: {
      defaultProps: { radius: 13, fw: 600, color: 'navy', size: 'md' },
      vars: (_: unknown, props: { size?: unknown }) =>
        props.size === 'md'
          ? {
              root: {
                '--button-height': '44px',
                '--button-padding-x': '18px',
                '--button-fz': '14.5px',
              },
            }
          : { root: {} },
    },
    ActionIcon: { defaultProps: { radius: 10 } },
    Badge: {
      defaultProps: { radius: 'xl' },
      classNames: { root: 'normal-case' },
    },
    Checkbox: { defaultProps: { radius: 6 } },
    // Every dialog: 22px corners like a card, centred, a strong title
    // (Sheet, FormModal and ConfirmModal build on the same).
    Modal: {
      defaultProps: {
        radius: 22,
        padding: 28,
        centered: true,
        transitionProps: { transition: 'fade-up', duration: 300 },
        overlayProps: { color: '#0B2241', backgroundOpacity: 0.6 },
      },
      classNames: { title: 'text-xl font-extrabold text-default' },
    },
    Drawer: { defaultProps: { radius: 22 } },
    Popover: { defaultProps: { radius: 16 } },
    Tooltip: { defaultProps: { withArrow: true, radius: 8 } },
    Menu: { defaultProps: { radius: 16 } },
    // One switch look everywhere ("Tabelë / Listë"): a tinted track with a
    // white tile on the picked option.
    SegmentedControl: {
      defaultProps: { radius: 12, size: 'sm' },
      classNames: {
        root: 'bg-surface-sunken p-1',
        indicator: 'rounded-[9px] bg-surface shadow-sm dark:bg-surface-hover',
        label:
          'font-medium text-secondary data-[active]:font-bold data-[active]:text-default',
      },
    },
    // Tabs sit in a white track; the open one is filled with the main
    // colour (the pages' own tabs and the ones inside cards alike).
    Tabs: {
      defaultProps: { variant: 'pills', radius: 11, color: 'navy' },
      classNames: {
        list: '!flex-nowrap w-fit max-w-full gap-1 overflow-x-auto rounded-[15px] bg-surface p-1 shadow-card dark:ring-1 dark:ring-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        tab: 'h-9 shrink-0 whitespace-nowrap px-4 text-sm font-medium data-[active]:font-bold [&:not([data-active])]:text-secondary [&:not([data-active])]:hover:bg-surface-hover',
      },
    },
    TextInput: fieldDefaults,
    Textarea: {
      defaultProps: { size: 'md', radius: 14, classNames: inputClassNames },
    },
    PasswordInput: fieldDefaults,
    NumberInput: fieldDefaults,
    Autocomplete: fieldDefaults,
    MultiSelect: {
      defaultProps: { size: 'md', radius: 14, classNames: inputClassNames },
    },
    TagsInput: {
      defaultProps: { size: 'md', radius: 14, classNames: inputClassNames },
    },
    NativeSelect: fieldDefaults,
    FileInput: fieldDefaults,
    DatePickerInput: fieldDefaults,
    DateInput: fieldDefaults,
    TimeInput: fieldDefaults,
    Select: {
      defaultProps: {
        size: 'md',
        radius: 14,
        classNames: {
          ...inputClassNames,
          input: 'focus-within:border-primary',
        },
      },
      vars: fieldVars,
    },
    Input: { defaultProps: { size: 'md' }, classNames: { input: 'min-w-0' } },
  },
};
