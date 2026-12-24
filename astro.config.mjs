import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  integrations: [react()],
  site: "https://koujiYamada.github.io",
  base: "/pokemon_sleep_checker/",
  vite: {
    plugins: [tailwindcss()],
  },
});
