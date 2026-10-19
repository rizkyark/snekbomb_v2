import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bomb: "#F5B319",
        vanilla: "#FFF8E9",
        jam: "#6F2935",
        cocoa: "#55372C",
        peach: "#E8A18C",
        butter: "#FCE6A7",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Arial", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      boxShadow: { soft: "0 12px 40px rgba(85, 55, 44, .09)" },
    },
  },
  plugins: [],
};
export default config;
