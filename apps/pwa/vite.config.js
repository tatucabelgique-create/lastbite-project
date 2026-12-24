import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Build de l'app cliente installable (lastbite.eu/app/) — étape 3 de la
// migration apps/web/apps/pwa/packages/shared (voir LASTBITE.md). src/ et
// packages/shared ne sont pas encore physiquement déplacés (étape 4) : ce
// build les importe simplement à leur emplacement actuel via des alias.
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const appRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: appRoot,
  base: "/app/",
  // .env.local reste à la racine du repo (jamais commité) — sans ça, fixer
  // `root` ci-dessus fait chercher Vite les variables d'env dans apps/pwa/
  // au lieu de la racine, et les clés Supabase ne sont plus trouvées.
  envDir: repoRoot,
  // Mêmes assets publics que apps/web pour l'instant (manifest, icônes,
  // sw.js...) — pas encore scindés par app, voir étape 4.
  publicDir: `${repoRoot}/public`,
  server: { port: 5176 },
  preview: { port: 4176 },
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": `${repoRoot}/packages/shared`,
      "@app": `${repoRoot}/src`,
    },
  },
  build: {
    outDir: `${repoRoot}/apps/pwa/dist`,
    emptyOutDir: true,
  },
});
