import { fileURLToPath } from "node:url";
import path from "node:path";
import plugin from "tailwindcss/plugin.js";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    path.join(here, "index.html"),
    path.join(here, "src/**/*.{js,ts,jsx,tsx}"),
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Nunito Sans", "Nunito", "system-ui", "sans-serif"],
        heading: ["Manrope", "Nunito Sans", "system-ui", "sans-serif"],
        mono: ["Fira Code", "monospace"],
      },
    },
  },
  plugins: [
    // a wide window that is not very tall (laptops, usual monitors, a phone on its side): a game level is laid out
    // tighter so that all of it fits. sm: and lg: classes come later in the CSS, so override them with "low:!…"
    plugin(({ addVariant }) => addVariant("low", "@media (min-width: 700px) and (max-height: 1080px) and (orientation: landscape)")),
    // a phone on its side: leave out the lines a player can do without
    plugin(({ addVariant }) => addVariant("tiny", "@media (min-width: 700px) and (max-height: 430px) and (orientation: landscape)")),
  ],
};
