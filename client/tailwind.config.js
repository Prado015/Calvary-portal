/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        // Colours come from CSS variables (rgb channels) so each department portal can restyle itself.
        // The defaults live in styles.css and equal the original palette, so pages outside the portals look unchanged.
        navy: { DEFAULT: 'rgb(var(--c-bg) / <alpha-value>)', card: 'rgb(var(--c-surface) / <alpha-value>)', input: 'rgb(var(--c-input) / <alpha-value>)' },
        gold: { DEFAULT: 'rgb(var(--c-accent) / <alpha-value>)', light: 'rgb(var(--c-accent-light) / <alpha-value>)' },
        primary: { DEFAULT: 'rgb(var(--c-primary) / <alpha-value>)' },
        brand: {
          border: 'rgba(255,255,255,0.08)',
          text: 'rgb(var(--c-text) / <alpha-value>)',
          muted: 'rgb(var(--c-muted) / <alpha-value>)',
          green: '#22c55e',
          error: '#ff4d6d'
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['"Playfair Display"', 'serif']
      },
      borderRadius: { brand: '14px' },
      backgroundImage: {
        'gold-btn': 'var(--accent-gradient)'
      }
    }
  },
  plugins: []
}
