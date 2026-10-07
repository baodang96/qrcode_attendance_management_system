/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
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
        },
      },
    },
  },
  plugins: [],
};
