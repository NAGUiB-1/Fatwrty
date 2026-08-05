/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#10261E',
        forest: '#18372C',
        paper: '#FCFAF5',
        cream: '#EEE1C9',
        sand: '#D2B581',
        gold: '#A97A3C',
        muted: '#66736C',
        line: '#10261E',
        loss: '#A1453C'
      },
      fontFamily: {
        arabic: ['"Cairo"', 'Tahoma', 'Arial', 'sans-serif']
      },
      boxShadow: {
        hard: '3px 3px 0 #10261E',
        'hard-sm': '2px 2px 0 #10261E',
        'hard-gold': '3px 3px 0 #A97A3C'
      }
    }
  },
  plugins: []
};
