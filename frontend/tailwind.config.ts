import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg:       '#12100e',
        surface:  '#1e1812',
        surface2: '#261e15',
        border1:  '#3a2a1e',
        border2:  '#4d3826',
        primary:  '#c17f3a',
        'primary-h': '#d4924a',
        gold:     '#a86c1a',
        text1:    '#e8d5b7',
        text2:    '#8a7060',
        text3:    '#5a4535',
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans:  ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config
