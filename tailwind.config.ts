import type { Config } from 'tailwindcss';
const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/ui/**/*.{js,ts,jsx,tsx,mdx}',
    './src/modules/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: 'rgb(var(--color-cream) / <alpha-value>)',
        peach: 'rgb(var(--color-peach) / <alpha-value>)',
        sand: 'rgb(var(--color-sand) / <alpha-value>)',
        terracotta: {
          DEFAULT: 'rgb(var(--color-terracotta) / <alpha-value>)',
          deep: 'rgb(var(--color-terracotta-deep) / <alpha-value>)',
          hover: 'rgb(var(--color-terracotta-hover) / <alpha-value>)',
        },
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        olive: 'rgb(var(--color-olive) / <alpha-value>)',
        error: {
          DEFAULT: 'rgb(var(--color-error) / <alpha-value>)',
          soft: 'rgb(var(--color-error-soft) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--color-success) / <alpha-value>)',
          soft: 'rgb(var(--color-success-soft) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--color-warning) / <alpha-value>)',
          soft: 'rgb(var(--color-warning-soft) / <alpha-value>)',
        },
      },
      borderRadius: {
        img: 'var(--radius-img)', // 18px para fotos de productos
        card: 'var(--radius-card)', // 28px para tarjetas de producto
        pill: 'var(--radius-pill)', // 9999px para botones y pastillas
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }], // 11px: metadatos y tablas del panel
      },
      maxHeight: {
        modal: '90vh',
      },
      fontFamily: {
        sans: ['var(--font-montserrat)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
