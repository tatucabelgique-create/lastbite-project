// Prépare native/www/ à partir du build Capacitor de la PWA
// (apps/pwa/dist-native/, produit par `CAPACITOR_BUILD=1 npm run
// build:pwa` depuis la racine du repo — voir apps/pwa/vite.config.js).
// Pas apps/pwa/dist/ : ce dossier-là est servi avec une base "/app/" en
// dur (déploiement web réel sur lastbite.eu), inutilisable tel quel une
// fois servi depuis la racine de native/www/ par Capacitor.
import { existsSync, mkdirSync, cpSync, copyFileSync, rmSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..", "..");
const DIST = resolve(ROOT, "apps", "pwa", "dist-native");
const WWW = resolve(__dirname, "..", "www");

if (!existsSync(DIST) || !existsSync(resolve(DIST, "index.html"))) {
  console.error(
    "apps/pwa/dist-native/index.html introuvable. Lance d'abord `CAPACITOR_BUILD=1 npm run build:pwa` à la racine du projet."
  );
  process.exit(1);
}

rmSync(WWW, { recursive: true, force: true });
mkdirSync(WWW, { recursive: true });

copyFileSync(resolve(DIST, "index.html"), resolve(WWW, "index.html"));

const distAssets = resolve(DIST, "assets");
if (existsSync(distAssets)) {
  cpSync(distAssets, resolve(WWW, "assets"), { recursive: true });
}

// manifest.json et icônes, utiles pour la cohérence visuelle même si le
// shell natif ne s'en sert pas de la même façon qu'un vrai navigateur.
// Pas sw.js : un service worker n'apporte rien dans une WebView Capacitor
// (voir native/README.md).
for (const file of ["manifest.json", "icon-192.png", "icon-512.png"]) {
  const src = resolve(DIST, file);
  if (existsSync(src)) copyFileSync(src, resolve(WWW, file));
}

console.log(`www/ prêt (${WWW}).`);
