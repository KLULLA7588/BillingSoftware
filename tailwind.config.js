/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ledger: {
          maroon: "#6B2A2E",
          maroonDeep: "#4A1D20",
          paper: "#F5EFE0",
          panel: "#FFFDF8",
          ink: "#2A1F1A",
          sub: "#7C6B54",
          hairline: "#E1D4B4",
          rule: "#D8A9AC",
          gold: "#BD8A34",
          goldDark: "#8F6522",
          green: "#3F7A56",
          rust: "#B33A3A",
        },
      },
      fontFamily: {
        display: ["Fraunces", "serif"],
        body: ["Inter", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(42,31,26,0.06), 0 2px 14px rgba(42,31,26,0.05)",
      },
      backgroundImage: {
        ruled: "repeating-linear-gradient(180deg, transparent, transparent 34px, rgba(216,169,172,0.18) 35px)",
      },
    },
  },
  plugins: [],
};
