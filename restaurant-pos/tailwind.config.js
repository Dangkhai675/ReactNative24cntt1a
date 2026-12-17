export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fff7f3',
          100: '#ffede3',
          200: '#ffd5bc',
          300: '#ffb38a',
          400: '#ff8552',
          500: '#FF6B35',
          600: '#f04a10',
          700: '#c9380c',
          800: '#a02f11',
          900: '#832912',
        },
        dark: {
          50: '#f6f6f8',
          100: '#e8e8ed',
          200: '#d4d4df',
          300: '#b0b0c3',
          400: '#8585a0',
          500: '#676783',
          600: '#525269',
          700: '#434356',
          800: '#3a3a49',
          900: '#1E1E24',
          950: '#111116',
        },
        cream: '#F8F9FA',
      },
      fontFamily: {
        sans: ['Be Vietnam Pro', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
