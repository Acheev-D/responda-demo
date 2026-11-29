/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx,js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // RESPONDA Signature Ink Plum × Iris Violet × Coral × Air Blue × Warm Cream
        "bg-base":         "#FFF4E9",
        "surface":         "#FFFFFF",
        "border":          "#E8DDD4",
        "soft-blue-grey":  "#EAE6FD",

        "text-primary":    "#25213F",
        "text-secondary":  "#524D6E",
        "text-muted":      "#7E7899",

        "midnight-violet": "#25213F",
        "primary-blue":    "#7765E8",
        "lavender-soft":   "#EAE6FD",
        "coral-accent":    "#FF796D",
        "peach-soft":      "#FFE5DA",
        "sky-blue":        "#A8D8F0",
        "soft-blue":       "#E6F4FC",
        "teal-accent":     "#A8D8F0",

        "mindspace-bg":    "#EAE6FD",
        "mindspace-hl":    "#7765E8",

        "emergency":       "#D92D20",
        "priority":        "#FF796D",
        "manual-review":   "#7765E8",
        "routine":         "#3B82F6",
        "rejected":        "#B42318",
      },
      fontFamily: {
        sans:    ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        heading: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "sans-serif"],
        mono:    ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["0.75rem", { lineHeight: "1rem" }],
        xs:    ["0.875rem", { lineHeight: "1.25rem" }],
        sm:    ["1rem", { lineHeight: "1.5rem" }],
        base:  ["1rem", { lineHeight: "1.5rem" }],
        md:    ["1.25rem", { lineHeight: "1.75rem" }],
        lg:    ["1.5rem", { lineHeight: "2rem" }],
        xl:    ["2rem", { lineHeight: "2.5rem" }],
        "2xl": ["2.75rem", { lineHeight: "3.2rem" }],
      },
      borderRadius: {
        card:  "18px",
        input: "12px",
        chip:  "999px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(37,33,63,.04), 0 10px 28px rgba(37,33,63,.06)",
        "card-hover": "0 8px 20px rgba(119,101,232,.14), 0 20px 38px rgba(37,33,63,.08)",
      },
    },
  },
  plugins: [],
}
