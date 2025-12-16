/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  darkMode: 'class',
  theme: {
    // Custom responsive breakpoints
    screens: {
      'xs': '375px',
      'sm': '640px',
      'md': '768px',
      'lg': '1024px',
      'xl': '1280px',
      '2xl': '1536px',
    },
    extend: {
      colors: {
        'whatsapp': {
          'deep-teal': '#075E54',
          'teal': '#128C7E',
          'light-green': '#25D366',
          'pale-bubble': '#DCF8C6',
          'off-white': '#ECE5DD',
          'accent-blue': '#34B7F1',
        },
      },
      fontFamily: {
        sans: [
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
      // Responsive font sizes
      fontSize: {
        'xs': ['0.75rem', { lineHeight: '1rem' }],
        'sm': ['0.875rem', { lineHeight: '1.25rem' }],
        'base': ['1rem', { lineHeight: '1.5rem' }],
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
        '5xl': ['3rem', { lineHeight: '1.15' }],
        '6xl': ['3.75rem', { lineHeight: '1.1' }],
        '7xl': ['4.5rem', { lineHeight: '1.05' }],
        '8xl': ['6rem', { lineHeight: '1' }],
        // Responsive clamp sizes
        'responsive-xs': 'clamp(0.65rem, 1.5vw, 0.75rem)',
        'responsive-sm': 'clamp(0.75rem, 2vw, 0.875rem)',
        'responsive-base': 'clamp(0.875rem, 2.5vw, 1rem)',
        'responsive-lg': 'clamp(1rem, 3vw, 1.125rem)',
        'responsive-xl': 'clamp(1.125rem, 3.5vw, 1.25rem)',
        'responsive-2xl': 'clamp(1.25rem, 4vw, 1.5rem)',
        'responsive-3xl': 'clamp(1.5rem, 5vw, 1.875rem)',
        'responsive-4xl': 'clamp(1.75rem, 6vw, 2.25rem)',
        'responsive-5xl': 'clamp(2rem, 7vw, 3rem)',
        'responsive-6xl': 'clamp(2.5rem, 8vw, 3.75rem)',
        'responsive-7xl': 'clamp(3rem, 10vw, 4.5rem)',
        'responsive-8xl': 'clamp(3.5rem, 12vw, 6rem)',
      },
      // Responsive spacing
      spacing: {
        'responsive-1': 'clamp(0.25rem, 1vw, 0.5rem)',
        'responsive-2': 'clamp(0.5rem, 2vw, 1rem)',
        'responsive-3': 'clamp(0.75rem, 3vw, 1.5rem)',
        'responsive-4': 'clamp(1rem, 4vw, 2rem)',
        'responsive-6': 'clamp(1.5rem, 5vw, 3rem)',
        'responsive-8': 'clamp(2rem, 6vw, 4rem)',
      },
      animation: {
        'marquee': 'marquee 30s linear infinite',
        'marquee-slow': 'marquee 45s linear infinite',
        'float': 'float 3s ease-in-out infinite',
        'slide-in': 'slideIn 0.3s ease-out',
        'count-up': 'countUp 1s ease-out',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        slideIn: {
          '0%': { transform: 'translateX(-100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        countUp: {
          '0%': { opacity: '0', transform: 'scale(0.5)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
