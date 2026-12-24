/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Semantic colors: values live in src/index.css (light and dark)
        'canvas': 'rgb(var(--canvas) / <alpha-value>)',
        'surface': 'rgb(var(--surface) / <alpha-value>)',
        'subtle': 'rgb(var(--subtle) / <alpha-value>)',
        'line': 'rgb(var(--line) / <alpha-value>)',
        'line-strong': 'rgb(var(--line-strong) / <alpha-value>)',
        'control': 'rgb(var(--control) / <alpha-value>)',
        'ink': 'rgb(var(--ink) / <alpha-value>)',
        'muted': 'rgb(var(--muted) / <alpha-value>)',
        'faint': 'rgb(var(--faint) / <alpha-value>)',
        'brand': {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
          strong: 'rgb(var(--brand-strong) / <alpha-value>)',
          soft: 'rgb(var(--brand-soft) / <alpha-value>)',
          ink: 'rgb(var(--brand-ink) / <alpha-value>)',
        },
        'on-brand': 'rgb(var(--on-brand) / <alpha-value>)',
        'ok': {
          DEFAULT: 'rgb(var(--ok) / <alpha-value>)',
          soft: 'rgb(var(--ok-soft) / <alpha-value>)',
          ink: 'rgb(var(--ok-ink) / <alpha-value>)',
        },
        'warn': {
          DEFAULT: 'rgb(var(--warn) / <alpha-value>)',
          soft: 'rgb(var(--warn-soft) / <alpha-value>)',
          ink: 'rgb(var(--warn-ink) / <alpha-value>)',
        },
        'danger': {
          DEFAULT: 'rgb(var(--danger) / <alpha-value>)',
          soft: 'rgb(var(--danger-soft) / <alpha-value>)',
          ink: 'rgb(var(--danger-ink) / <alpha-value>)',
        },
        'info': {
          DEFAULT: 'rgb(var(--info) / <alpha-value>)',
          soft: 'rgb(var(--info-soft) / <alpha-value>)',
          ink: 'rgb(var(--info-ink) / <alpha-value>)',
        },
        'violet': {
          DEFAULT: 'rgb(var(--violet) / <alpha-value>)',
          soft: 'rgb(var(--violet-soft) / <alpha-value>)',
          ink: 'rgb(var(--violet-ink) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: [
          'var(--font-sans)',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          '"Noto Sans"',
          '"Apple Color Emoji"',
          '"Segoe UI Emoji"',
          'sans-serif',
        ],
      },
      // lg (8px): buttons, inputs · xl: panels · 2xl: dialogs, bubbles
      borderRadius: { xl: '10px', '2xl': '14px' },
      boxShadow: {
        pop: '0 12px 32px -8px rgb(19 29 24 / 0.18), 0 4px 8px -4px rgb(19 29 24 / 0.08)',
      },
    },
  },
  plugins: [],
}
