import type { Config } from "tailwindcss";
const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#000000",
        paper: "#EEF0F3",
        accent: "#FF5E5B",
        "accent-soft": "#FFE6E5",
        gold: "#F3C677",
        "gold-soft": "#FDF3E2",
	"gold-dark": "#854F0B",
        success: "#1F9D67",
        danger: "#D64545",
        warning: "#C98A1F",
        blue: "#3D7DCB",
        violet: "#8B5FC7",
        teal: "#1B8A93",
        fuchsia: "#B4548A",
      },
        fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;