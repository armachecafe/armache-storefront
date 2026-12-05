import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Corretto-inspired coffee palette (names kept stable so consumers keep working).
        brand: {
          primary: '#3C2415', // deep espresso brown
          secondary: '#6F4E37', // roasted coffee
          accent: '#C6A15B', // caramel / gold
          light: '#F5EFE6', // warm beige
          dark: '#211510', // near-black espresso (footer)
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
