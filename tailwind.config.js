/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,html}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        glass: '0 12px 36px -10px rgba(56, 130, 214, 0.16), 0 2px 8px -2px rgba(15, 23, 42, 0.04)',
        pill: '0 8px 24px -6px rgba(56, 130, 214, 0.14)',
        amberCard: '0 14px 32px -10px rgba(245, 158, 11, 0.35)',
      },
    },
  },
  plugins: [],
};
