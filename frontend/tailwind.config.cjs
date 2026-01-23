/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'tennis-green': '#2d5016',
        'tennis-court': '#4a7c23',
        'tennis-yellow': '#ccff00',
      }
    },
  },
  plugins: [],
}
