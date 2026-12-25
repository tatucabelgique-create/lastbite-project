import { supabase } from "./supabase";

// Écran "Bons" (Profil → Gestion de compte) — voir
// db/schema-24-referral-vouchers.sql. Filtre explicite par user_id en plus
// de la policy RLS (même habitude que getCustomerReservations, lib/reservations.js) :
// une seule policy existe ici donc pas de risque réel de fuite inter-comptes,
// mais coûte rien de rester cohérent.
export async function getMyVouchers(userId) {
  const { data, error } = await supabase
    .from("vouchers")
    .select("id, amount_cents, status, source, created_at, redeemed_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}
