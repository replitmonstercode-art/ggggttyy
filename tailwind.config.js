/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#0072b1', hover: '#00669e' },
        surface: '#ffffff',
        subtle: '#edf1f5',
        hover: '#e6edf3',
        ink: '#172233',
        body: '#334155',
        secondary: { DEFAULT: '#465568', foreground: '#334155' },
        muted: '#58697d',
        line: '#d0d9e3',
        strong: '#b8c5d3',
        danger: '#b42332',
        success: '#18794e',
        warning: '#896008',
        primary: { DEFAULT: '#0072b1', foreground: '#ffffff' },
        foreground: '#172233',
        card: { DEFAULT: '#ffffff', foreground: '#172233' },
        border: '#d0d9e3',
      },
      backgroundColor: { secondary: '#edf1f5' },
      fontFamily: {
        mono: ['Inter Variable', 'Segoe UI', 'sans-serif'],
        sans: ['Inter Variable', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
