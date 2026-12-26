import { supabase } from "./supabase";

// Nom réel déployé dans le dashboard Supabase — à vérifier et corriger ici
// juste après le déploiement (même piège que les autres fonctions, voir la
// table de correspondance dans LASTBITE.md : le texte pré-rempli du
// dialogue "Create new function" écrase le nom tapé s'il n'est pas effacé
// avant).
const MARKETING_PUSH_FUNCTION_NAME = "quick-service";

// Dashboard admin uniquement (voir AdminMarketingPush.jsx) — envoie une
// notification à tous les abonnés push. Le vrai token de session de
// l'admin sert de preuve d'identité côté fonction (claims email+aal2
// décodés directement, pas de secret séparé) : un appel par un non-admin
// serait rejeté (403) par la fonction elle-même, pas seulement par une
// policy RLS côté base.
export async function sendMarketingPush({ title, body, url }) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${MARKETING_PUSH_FUNCTION_NAME}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ title, body, url }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur d'envoi.");
  return data; // { sent, total }
}
