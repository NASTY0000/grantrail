import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#071210",
          900: "#0C1A17",
          800: "#132824",
          700: "#1B3530",
          600: "#2A4A43",
        },
        rail: {
          50: "#E8F6F1",
          100: "#C6E8DC",
          200: "#8ED0B8",
          300: "#4FB392",
          400: "#2A9A76",
          500: "#147A5B",
          600: "#0F5F47",
          700: "#0C4A38",
          800: "#0A3A2D",
        },
        copper: {
          400: "#E0A15A",
          500: "#C9843A",
          600: "#A66A28",
        },
        paper: "#F6F3EC",
        ledger: "#EFE9DC",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "ui-serif", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(12,26,23,0.04), 0 12px 32px -16px rgba(12,26,23,0.18)",
      },
    },
  },
  plugins: [],
};
export default config;
