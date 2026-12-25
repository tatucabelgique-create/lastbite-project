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
    // Pas de return_base ici : l'edge function renvoie désormais toujours
    // vers /app/ en dur (voir create-checkout-session/index.ts) — la
    // réservation ne se fait que depuis la PWA, inutile de faire confiance
    // au client pour calculer où revenir (ancien bug du 2026-12-25 : un
    // calcul client erroné renvoyait le paiement sur le web, où la
    // confirmation/code de retrait n'existe plus).
    body: JSON.stringify({ reservation_id: reservationId }),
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
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur Stripe.");
  return data.url;
}
