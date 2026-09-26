/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        iuh: {
          50: '#f0f4fc',
          100: '#e1ebfa',
          200: '#c5d8f7',
          300: '#99bdf1',
          400: '#6499e7',
          500: '#0055c9',
          600: '#00419e',
          700: '#003482',
          800: '#022448',
          900: '#07182e',
        },
        figma: {
          navy: '#022448',
          text: '#022448',
          subtext: '#43474e',
          muted: '#64748b',
          bg: '#f0f4fc',
          card: '#ffffff',
          cardBlue: '#e8f0fe',
          emerald: '#10b981',
          emeraldBg: '#d1fae5',
          emeraldDark: '#065f46',
          rose: '#ba1a1a',
          roseBg: '#ffdad6',
          amber: '#f59e0b',
        },
        primary: {
          50: '#f0f4fc',
          100: '#e1ebfa',
          200: '#c5d8f7',
          300: '#99bdf1',
          400: '#6499e7',
          500: '#0055c9',
          600: '#00419e',
          700: '#022448',
        }
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Be Vietnam Pro"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Liberation Mono"', 'monospace'],
      },
      boxShadow: {
        'card': '0 4px 20px 0 rgba(0, 85, 201, 0.06)',
        'card-hover': '0 8px 30px 0 rgba(0, 85, 201, 0.12)',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'scan-line': 'scanLine 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        scanLine: {
          '0%': { top: '0%' },
          '100%': { top: '100%' },
        }
      },
    },
  },
  plugins: [],
}
