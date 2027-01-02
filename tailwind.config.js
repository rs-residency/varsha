export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { accent: 'rgb(var(--accent) / <alpha-value>)', ink: 'rgb(var(--ink) / <alpha-value>)' },
    borderRadius: { glass: 'var(--radius)' },
    fontFamily: { game: 'var(--font)' },
  } },
  plugins: [],
}
