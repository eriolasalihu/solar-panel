/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      screens: {
        'laptop-14': { min: '1280px', max: '1550px' },
      },
      spacing: {
        'header-height': '4.063rem',
        // Viewport-locked pages: everything below the header.
        'page-full': 'calc(100dvh - 66px)',
      },
      colors: {
        bodyBg: '#F8FAFC',
        // Solar amber replaces DP-Admin's magenta; the token names are identical
        // so components port across the two apps unchanged.
        primary: '#F59E0B',

        // Success colors
        success: {
          DEFAULT: '#DCFCE7',
          text: '#166534',
        },

        error: {
          DEFAULT: '#FEE2E2',
          text: '#FF3B30',
        },

        // Warning colors
        warning: {
          DEFAULT: '#FDF6EC',
          text: '#AA630D',
          dot: '#EF8C13',
        },

        // Info colors
        info: {
          DEFAULT: '#DBEAFE',
          text: '#1E40AF',
        },

        // Muted/gray
        muted: {
          DEFAULT: '#F3F4F6',
          text: '#374151',
        },

        // Brand (main accent)
        brand: {
          DEFAULT: '#F59E0B',
          hover: '#D97706',
          active: '#B45309',
        },

        // Border color set
        borderDefault: '#D9D9D9',
        borderFocus: '#757575',
        borderActive: '#383838',

        // Text color set
        // Used for main titles/headings
        default: '#1E1E1E',
        // Used for secondary texts, descriptions, or less prominent text
        secondary: '#757575',
        // Used for subtle or tertiary text elements
        tertiary: '#B3B3B3',
        // default white text
        light: '#FFFFFF',
      },
      letterSpacing: {
        tightest: '-0.02em', // -2%
      },
      borderRadius: {
        '12': '12px',
      },
      boxShadow: {
        soft: 'rgb(0 0 0 / 8%) 0px 60px 40px -7px',
        card: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
    },
  },
  plugins: [],
};
