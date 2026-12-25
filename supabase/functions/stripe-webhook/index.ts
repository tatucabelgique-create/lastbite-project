// Reçoit les événements Stripe (paiement réussi / session expirée / compte
// Connect mis à jour) et met à jour la réservation ou le commerçant en
// conséquence. Version simplifiée par rapport à relief.lu : pas d'email ni
// de notification push pour l'instant (Phase 11).
// À configurer dans le Dashboard Stripe (Developers → Webhooks → Add
// endpoint) une fois l'URL de cette fonction déployée, événements à cocher :
// checkout.session.completed, checkout.session.expired, account.updated.
// Secrets requis : STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (donné par
// Stripe à la création du endpoint), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20" });
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET")!;

// Voir db/schema-24-referral-vouchers.sql — montant du bon débloqué chez le
// parrain à la 1re réservation payée de l'ami invité.
const REFERRAL_VOUCHER_CENTS = 250;

// Octroie le bon de parrainage une fois, dès que la réservation qui vient
// d'être payée est la toute première du client (pas juste "il a un
// referred_by" — sinon chaque commande suivante re-déclencherait la
// vérification, d'où le flag referral_voucher_granted qui coupe court dès
// la 1re fois). Tourne déjà avec la clé service role (ce fichier entier),
// donc ni RLS ni RPC dédiée nécessaires ici.
async function grantReferralVoucherIfEligible(reservationUserId: string) {
  const { data: profile } = await supabase
    .from("customer_profiles")
    .select("referred_by, referral_voucher_granted")
    .eq("id", reservationUserId)
    .maybeSingle();

  // Le 2e terme est un filet côté serveur : claimReferral() (client) refuse
  // déjà l'auto-parrainage, mais customer_profiles.referred_by reste
  // modifiable par son propriétaire via RLS — un appel direct pourrait le
  // contourner sans ce garde-fou.
  if (!profile?.referred_by || profile.referral_voucher_granted || profile.referred_by === reservationUserId) return;

  const { count } = await supabase
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", reservationUserId)
    .eq("payment_status", "paid");

  if (count !== 1) return; // pas sa première réservation payée

  await supabase.from("vouchers").insert({
    user_id: profile.referred_by,
    amount_cents: REFERRAL_VOUCHER_CENTS,
    source: "referral",
  });
  await supabase.from("customer_profiles").update({ referral_voucher_granted: true }).eq("id", reservationUserId);
}

Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature!, webhookSecret);
  } catch (err) {
    return new Response(`Signature invalide: ${err instanceof Error ? err.message : "erreur"}`, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const reservationId = session.metadata?.reservation_id;
    if (reservationId) {
      const { data: reservation } = await supabase
        .from("reservations")
        .update({ payment_status: "paid" })
        .eq("id", reservationId)
        .select("user_id")
        .single();
      if (reservation?.user_id) await grantReferralVoucherIfEligible(reservation.user_id);
    }
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    const reservationId = session.metadata?.reservation_id;
    if (reservationId) {
      await supabase.rpc("release_reservation", { p_reservation_id: reservationId });
    }
  }

  if (event.type === "account.updated") {
    const account = event.data.object as Stripe.Account;
    // Pas de colonne stripe_payouts_enabled pour l'instant (MVP) —
    // create-checkout-session vérifie déjà charges_enabled en direct auprès
    // de Stripe à chaque paiement, donc cet événement n'est pas encore
    // nécessaire pour le flux de base. Gardé ici pour référence/Phase 11.
    void account;
  }

  return new Response("ok", { status: 200 });
});
