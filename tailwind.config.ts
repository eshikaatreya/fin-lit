import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Exact 4-Color Northstar Base Palette
        cream: "#FDFFE2",
        sky: "#83B4FF",
        "ns-slate": "#5A72A0",
        midnight: "#1A2130",

        // Semantic CSS-variable backed tokens (auto-invert on dark/light)
        canvas: "var(--bg-canvas)",
        elevated: "var(--bg-elevated)",
        surface: "var(--bg-card)",
        ink: "var(--text-primary)",
        "ink-muted": "var(--text-muted)",
        "ink-subtle": "var(--text-subtle)",
        "accent-major": "var(--accent-major)",
        "accent-major-text": "var(--accent-major-text)",
        "accent-minor": "var(--accent-minor)",
        band: "var(--band-bg)",
        "band-ink": "var(--band-text)",
        "band-card": "var(--band-card-bg)",
        "band-card-ink": "var(--band-card-text)",

        // Legacy aliases remapped harmoniously to Northstar palette
        navy: {
          50: "#FDFFE2",
          100: "#F5F7D6",
          200: "#D7E6FF",
          300: "#83B4FF",
          400: "#6C8CC4",
          500: "#5A72A0",
          600: "#475C85",
          700: "#364563",
          800: "#212A3D",
          900: "#1A2130",
          950: "#131824",
        },
      },
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "'Segoe UI'",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        shell: "var(--shadow-shell)",
        "logo-glow": "var(--logo-glow)",
      },
    },
  },
  plugins: [],
};
export default config;
