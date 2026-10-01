import type { MantineColorsTuple, MantineThemeOverride } from '@mantine/core';

// Tailwind's amber scale, so Mantine's primary matches the `primary` token (#F59E0B).
const brand: MantineColorsTuple = [
  '#FFFBEB',
  '#FEF3C7',
  '#FDE68A',
  '#FCD34D',
  '#FBBF24',
  '#F59E0B',
  '#D97706',
  '#B45309',
  '#92400E',
  '#78350F',
];

const inputClassNames = {
  label: 'text-sm/6 pb-1 font-medium text-default',
};

// Same component defaults as DP-Admin's MantineTheme.ts.
export const theme: MantineThemeOverride = {
  cursorType: 'pointer',
  fontFamily: "'Inter Variable', system-ui, sans-serif",
  primaryColor: 'brand',
  primaryShade: 5,
  colors: { brand },

  components: {
    Button: {
      defaultProps: {
        radius: 'md',
        fw: 500,
      },
    },
    TextInput: {
      defaultProps: { classNames: inputClassNames },
    },
    Textarea: {
      defaultProps: { classNames: inputClassNames },
    },
    Select: {
      defaultProps: {
        classNames: {
          ...inputClassNames,
          input: 'focus-within:border-primary',
        },
      },
    },
    Input: {
      classNames: {
        input: 'min-w-0',
      },
    },
  },
};
