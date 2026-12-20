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
  // Une seule page désormais : l'app React (index.html) fait aussi office
  // de landing (son hero sert de vitrine) — l'ancienne landing statique
  // séparée (app.html) a été retirée le 2026-12-20, voir LASTBITE.md.
});
