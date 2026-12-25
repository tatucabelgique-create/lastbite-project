import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Build de l'app cliente installable (lastbite.eu/app/) — migration
// apps/web/apps/pwa/packages/shared (voir LASTBITE.md). Code propre à
// cette app dans ./src, code partagé dans packages/shared (@shared) ;
// @app ne survit que pour styles.css, resté à la racine historique
// (src/styles.css) car partagé tel quel par les 2 apps.
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const appRoot = fileURLToPath(new URL(".", import.meta.url));

// CAPACITOR_BUILD=1 (voir native/scripts/sync-web.mjs) : build dédié à la
// coquille native. "/app/" (en dur dans l'index.html généré) n'a de sens
// que servi depuis lastbite.eu — Capacitor sert www/ depuis sa propre
// racine, donc les assets doivent être référencés en relatif. Sort dans
// dist-native/ plutôt que dist/ pour ne jamais écraser le build web réel.
const isCapacitorBuild = process.env.CAPACITOR_BUILD === "1";

export default defineConfig({
  root: appRoot,
  base: isCapacitorBuild ? "./" : "/app/",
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
    outDir: isCapacitorBuild ? `${repoRoot}/apps/pwa/dist-native` : `${repoRoot}/apps/pwa/dist`,
    emptyOutDir: true,
  },
});
