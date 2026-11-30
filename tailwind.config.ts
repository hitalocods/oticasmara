import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        marra: {
          white: "#FFFFFF",
          bg: "#FAF8F8",
          border: "#ECE5E7",
          "border-strong": "#DFD4D8",
          "wine-soft": "#F1E6E9",
          "wine-light": "#D9BFC6",
          wine: "#A66B79",
          "wine-dark": "#713B4B",
          text: "#343034",
          muted: "#6E656A",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(52, 48, 52, 0.04)",
        "card-hover": "0 4px 12px rgba(113, 59, 75, 0.06)",
        popover: "0 8px 24px rgba(52, 48, 52, 0.08)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1rem",
      },
    },
  },
  plugins: [],
};

export default config;
