// Estilo «Libreta», paleta «Tinta»: azul marino y coral. Verde, amarillo y rojo solo para el semáforo y los errores.
// Cada color es una variable CSS con un valor por modo, así la misma clase sirve en claro y en oscuro.
// Modo: el del dispositivo (prefers-color-scheme) o el elegido en Perfil (<html data-theme="light|dark">).
const COLORS = { // [claro, oscuro]
  canvas: ["#f4f7fc", "#0f1727"], surface: ["#fcfdff", "#17243a"], fg: ["#142844", "#edf4ff"], muted: ["#4a5d73", "#b6c6de"],
  line: ["#d6dfea", "#364a67"], soft: ["#e5edf8", "#253855"], brand: ["#18385f", "#b8d5ff"], "on-brand": ["#ffffff", "#12243e"],
  accent: ["#f48b83", "#ffa095"], hero: ["#172f50", "#25466f"], "hero-fg": ["#f6f9ff", "#f4f8ff"], "hero-chip": ["#25456d", "#325784"],
  art: ["#ffaca5", "#ffb6ad"], lab: ["#4a7da9", "#89b8e1"], "lab-soft": ["#edf6ff", "#203853"],
  good: ["#245637", "#b6e8b5"], "good-soft": ["#e6efdf", "#1e382b"],
  warn: ["#735107", "#ffe099"], "warn-soft": ["#faedc7", "#43351b"],
  bad: ["#9b3133", "#ff8a9d"], "bad-soft": ["#f9e4e1", "#45232b"],
  // dibujo de boletos, insignias y logo
  "ticket-back": ["#91abd0", "#91b5e8"], "ticket-front": ["#ffb5ae", "#ffaea2"], "ticket-stamp": ["#ffe1df", "#ffdbd4"], "ticket-ink": ["#142844", "#132744"],
  "logo-tile": ["#e5edf8", "#172f50"], "logo-ink": ["#18385f", "#e9f2ff"], "logo-coral": ["#ffb5ae", "#ffa095"],
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
const vars = (m) => ({ "--scheme": ["light", "dark"][m], ...Object.fromEntries(Object.entries(COLORS).map(([n, c]) => [`--${n}`, rgb(c[m])])) });

module.exports = {
  content: { relative: true, files: ["./static/*.{html,js}"] },
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(COLORS).map((n) => [n, `rgb(var(--${n}) / <alpha-value>)`])),
      fontFamily: {
        sans: ["Manrope", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Outfit", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"], // títulos, números grandes y logo
      },
      borderRadius: { control: "9px", panel: "20px" }, // botones y filas; tarjetas
    },
  },
  plugins: [({ addBase }) => addBase({
    ":root": vars(0),
    "@media (prefers-color-scheme: dark)": { ":root:not([data-theme=light])": vars(1) },
    ":root[data-theme=dark]": vars(1),
  })],
};
