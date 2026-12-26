import { supabase } from "./supabase";

// Pur comptage, best-effort — ne doit jamais bloquer ni perturber le vrai
// flux d'installation (voir InstallPrompt.jsx). Même pattern que
// relief-project/src/lib/pwaInstalls.js.
export async function logPwaInstall(platform) {
  try {
    await supabase.from("pwa_installs").insert({ platform });
  } catch {
    // silencieux
  }
}
