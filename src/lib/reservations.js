import { supabase } from "./supabase";

// Appelle la fonction atomique définie dans db/schema-01-baseline.sql —
// décrémente le stock et génère un code de retrait en une seule transaction,
// protégé contre les accès concurrents (voir le "for update" dans la
// fonction SQL).
export async function reserveBag(bagId, email, quantity, userId) {
  const { data, error } = await supabase.rpc("reserve_bag", {
    p_bag_id: bagId,
    p_email: email,
    p_quantity: quantity,
    p_user_id: userId || null,
  });
  if (error) throw error;
  return data?.[0]; // { reservation_id, pickup_code }
}

// Passe par une fonction dédiée (get_reservation_public, security definer)
// plutôt que par une policy RLS ouverte sur la table — une policy "using
// (true)" exposerait TOUTE la table (codes de retrait, emails) à quiconque a
// la clé anon, pas seulement la réservation demandée. Ici, un seul ID précis
// renvoie une seule ligne, sans jamais permettre d'en lister d'autres.
export async function getReservation(reservationId) {
  const { data, error } = await supabase.rpc("get_reservation_public", { p_reservation_id: reservationId });
  if (error) throw error;
  return data?.[0]; // { pickup_code, payment_status, quantity, bag_title }
}

// Appelé si le client revient sur l'URL d'annulation Stripe (voir App.jsx) —
// filet de sécurité immédiat plutôt que d'attendre l'expiration de la session
// (30 min, voir create-checkout-session) ou le webhook checkout.session.expired.
export async function releaseReservation(reservationId) {
  const { error } = await supabase.rpc("release_reservation", { p_reservation_id: reservationId });
  if (error) throw error;
}
