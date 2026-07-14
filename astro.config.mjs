// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  output: "static",
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    server: {
      // En dev, l'API PHP tourne via `npm run api` (php -S 127.0.0.1:8788)
      proxy: {
        "/api": "http://127.0.0.1:8788",
      },
    },
  },
});
