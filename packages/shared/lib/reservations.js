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

// Voir db/schema-23-link-anonymous-reservations.sql — à appeler dès qu'un
// client se connecte (useAppCore.js) pour rattacher ses réservations
// passées faites sans compte (juste un email) à son compte désormais connu.
export async function linkMyReservations() {
  const { error } = await supabase.rpc("link_my_reservations");
  if (error) throw error;
}

// Appelé si le client revient sur l'URL d'annulation Stripe (voir App.jsx) —
// filet de sécurité immédiat plutôt que d'attendre l'expiration de la session
// (30 min, voir create-checkout-session) ou le webhook checkout.session.expired.
export async function releaseReservation(reservationId) {
  const { error } = await supabase.rpc("release_reservation", { p_reservation_id: reservationId });
  if (error) throw error;
}

// Onglet Profil (PWA, exclusivement client) — même angle mort que côté
// commerçant : un client connecté n'avait aucun moyen de revoir ses
// réservations passées (code de retrait compris) une fois sorti de l'écran
// de confirmation post-paiement.
//
// Bug critique trouvé en conditions réelles : se fier uniquement à la policy
// RLS "customers can read their own reservations" ne suffit pas — il existe
// AUSSI "merchants can read reservations on their own bags" sur la même
// table, et Postgres combine plusieurs policies permissives avec un OU. Un
// compte qui est à la fois client ET commerçant (cas réel : un commerçant
// test qui ouvre aussi le PWA avec son propre email) voyait donc ici, dans
// SON "Mes réservations" côté client, également TOUTES les réservations
// faites par d'AUTRES clients sur ses propres sachets commerçant — alors que
// le PWA est exclusivement un espace client, jamais commerçant. Le filtre
// explicite ci-dessous ferme cette fuite indépendamment des policies RLS.
export async function getCustomerReservations(userId) {
  const { data, error } = await supabase
    .from("reservations")
    .select(
      "id, quantity, pickup_code, payment_status, status, created_at, bags(merchant_id, title, original_price_cents, price_cents, merchants(business_name, logo_url)), reviews(rating)"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

// Tableau de bord commerçant — jusqu'ici MerchantDashboard.jsx n'affichait
// que "Mes sachets" (stock restant), jamais qui avait réservé ni son code de
// retrait, alors que la FAQ promet déjà "le commerçant le valide
// instantanément sur son espace".
//
// Même filtre explicite que getCustomerReservations ci-dessus, et pour la
// même raison symétrique : la policy RLS "customers can read their own
// reservations" pourrait sinon faire remonter ici les réservations
// personnelles (côté client) d'un commerçant qui a aussi déjà réservé des
// sachets ailleurs avec son propre email, mélangées à celles de ses vrais
// clients. "bags!inner" force une jointure interne pour que le filtre sur
// bags.merchant_id s'applique réellement (PostgREST n'applique pas un
// .eq() sur une ressource imbriquée en simple left join).
export async function getMerchantReservations(merchantId) {
  const { data, error } = await supabase
    .from("reservations")
    .select("id, email, quantity, pickup_code, payment_status, status, created_at, bags!inner(title, merchant_id, price_cents)")
    .eq("bags.merchant_id", merchantId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

// Dashboard admin (vue d'ensemble + facturation, voir LASTBITE.md) — toutes
// les réservations, tous commerçants confondus. Nécessite la policy "admin
// can read all reservations" (db/schema-26-admin-platform-stats.sql,
// email+aal2) : un appel par un non-admin ne renverrait que ce que les
// autres policies déjà en place laissent passer (ses propres réservations
// client, et celles de ses propres sachets s'il est aussi commerçant), pas
// une erreur. Pas d'email/pickup_code dans le select : inutile pour des
// stats agrégées, évite de les exposer plus largement que nécessaire.
export async function getAllReservations() {
  const { data, error } = await supabase
    .from("reservations")
    .select("id, quantity, payment_status, created_at, bags(title, merchant_id, price_cents, merchants(business_name))")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

// Même policy RLS que la lecture ci-dessus ("merchants can update
// reservations on their own bags") couvre aussi l'update — un commerçant ne
// peut valider que les retraits de SES propres sachets.
export async function markReservationPickedUp(reservationId) {
  const { error } = await supabase.from("reservations").update({ status: "picked_up" }).eq("id", reservationId);
  if (error) throw error;
}
