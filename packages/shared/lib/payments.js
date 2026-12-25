import { supabase } from "./supabase";

// Noms réels déployés dans le dashboard Supabase (voir LASTBITE.md) — peuvent
// différer du nom du dossier source si Supabase les a renommés à la création.
const CHECKOUT_FUNCTION_NAME = "smooth-function";
const CONNECT_FUNCTION_NAME = "bright-service";

// Pas de compte client côté LastBite pour l'instant (réservation anonyme par
// email, voir Phase 7) — la clé anon suffit à passer la passerelle Supabase,
// contrairement à create-connect-account ci-dessous qui a besoin d'un vrai
// commerçant connecté.
export async function createCheckoutSession(reservationId) {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${CHECKOUT_FUNCTION_NAME}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    // window.location.origin seul (sans le chemin) renvoyait TOUJOURS Stripe
    // vers la racine du site web après paiement, même quand la réservation
    // venait de la PWA (/app/) — depuis que apps/web/apps/pwa sont 2 bundles
    // distincts (étape 3/4 de la migration) et que le web n'affiche plus de
    // modale de résultat de paiement (voir "page dédiée par panier"), ce
    // retour au mauvais endroit rendait la confirmation (code de retrait)
    // invisible plutôt que juste affichée au mauvais endroit comme avant.
    // window.location.pathname préserve le vrai chemin d'origine (/app/).
    body: JSON.stringify({
      reservation_id: reservationId,
      return_base: window.location.origin + window.location.pathname,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur de paiement.");
  return data.url;
}

export async function createConnectAccount() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${CONNECT_FUNCTION_NAME}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ return_base: window.location.origin }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur Stripe.");
  return data.url;
}
