import { defineConfig } from "vite";

export default defineConfig({
  // Servi depuis un domaine personnalisé une fois lastbite.eu branché (voir
  // public/CNAME, Phase 9) — racine "/" plutôt que le sous-dossier github.io.
  base: process.env.VITE_BASE_PATH || "/",
  // Ports distincts de ceux de relief.lu (5173/4173) pour pouvoir faire
  // tourner les deux projets en parallèle sans collision — voir
  // .claude/launch.json.
  server: { port: 5174 },
  preview: { port: 4174 },
  // Un seul point d'entrée pour l'instant (landing statique) — app.html +
  // le plugin React rejoindront cette config en Phase 4, même pattern que
  // relief.lu (vite.config.js, deux pages distinctes du même site).
});
