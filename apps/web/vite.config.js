import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Build de la vitrine web (lastbite.eu, racine du site) — migration
// apps/web/apps/pwa/packages/shared (voir LASTBITE.md). Code propre à
// cette app dans ./src, code partagé dans packages/shared (@shared) ;
// @app ne survit que pour styles.css, resté à la racine historique
// (src/styles.css) car partagé tel quel par les 2 apps.
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const appRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: appRoot,
  base: "/",
  // .env.local reste à la racine du repo (jamais commité) — sans ça, fixer
  // `root` ci-dessus fait chercher Vite les variables d'env dans apps/web/
  // au lieu de la racine, et les clés Supabase ne sont plus trouvées.
  envDir: repoRoot,
  // Assets communs (manifest, icônes, sw.js, pages SEO statiques...)
  // toujours au même endroit qu'avant, pas encore dupliqués/déplacés.
  publicDir: `${repoRoot}/public`,
  server: { port: 5175 },
  preview: { port: 4175 },
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": `${repoRoot}/packages/shared`,
      "@app": `${repoRoot}/src`,
    },
  },
  build: {
    outDir: `${repoRoot}/apps/web/dist`,
    emptyOutDir: true,
  },
});
