/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        navy: {
          800: '#0f2744',
          900: '#0b1c33',
          950: '#071321',
        },
        gold: {
          400: '#d4b46a',
          500: '#c4a35a',
        },
      },
    },
  },
  plugins: [],
};
