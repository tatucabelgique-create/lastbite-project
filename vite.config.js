import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Servi depuis un domaine personnalisé une fois lastbite.eu branché (voir
  // public/CNAME, Phase 9) — racine "/" plutôt que le sous-dossier github.io.
  base: process.env.VITE_BASE_PATH || "/",
  // Ports distincts de ceux de relief.lu (5173/4173) pour pouvoir faire
  // tourner les deux projets en parallèle sans collision — voir
  // .claude/launch.json.
  server: { port: 5174 },
  preview: { port: 4174 },
  plugins: [react()],
  build: {
    rollupOptions: {
      // index.html (landing statique) et app.html (l'app React) sont deux
      // pages distinctes du même site — même pattern que relief.lu.
      input: {
        main: resolve(__dirname, "index.html"),
        app: resolve(__dirname, "app.html"),
      },
    },
  },
});
