/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        teal: "#00ffe5",
        magenta: "#ff00ff",
        void: "#050811",
        glass: "rgba(10, 15, 30, 0.78)",
      },
      boxShadow: {
        neon: "0 0 24px rgba(0, 255, 229, 0.22)",
        magenta: "0 0 24px rgba(255, 0, 255, 0.18)",
      },
    },
  },
  plugins: [],
};
