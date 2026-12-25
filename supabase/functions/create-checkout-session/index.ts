// Crée une session Stripe Checkout pour une réservation déjà créée (en
// payment_status='pending' — voir reserve_bag() dans schema-01-baseline.sql).
// Version volontairement simplifiée par rapport à relief.lu : pas de majoration
// de service, pas de TVA séparée, commission fixe — à complexifier plus tard
// si besoin (Phase 11).
// Secrets requis (Supabase Dashboard → Edge Functions → Secrets) :
// STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (ces deux
// derniers sont déjà fournis automatiquement par Supabase à chaque fonction).
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20" });
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// Commission plate pour tous les commerçants, 21% hors TVA (pas de taux
// négocié par commerçant comme sur relief.lu) — à rendre configurable par
// commerçant plus tard si besoin.
const COMMISSION_RATE = 0.21;

// En dur plutôt que de faire confiance à un "return_base" envoyé par le
// client (ancien comportement) : la réservation ne se fait QUE depuis la PWA
// (/app/) depuis la "page dédiée par panier" (le web n'affiche même plus de
// modale de réservation, voir LASTBITE.md) — il n'y a donc qu'une seule
// destination légitime, jamais besoin de la déduire. Ça élimine à la racine
// la classe de bug trouvée le 2026-12-25 (retour de paiement atterri sur le
// web, confirmation/code de retrait perdu) : même si un futur bug côté
// client recalculait mal son origine, le serveur ne peut plus rediriger
// ailleurs que vers /app/. Accessoirement, ça ferme aussi une redirection
// ouverte (un client malveillant pouvait auparavant faire pointer
// success_url/cancel_url n'importe où).
const APP_RETURN_BASE = "https://lastbite.eu/app";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { reservation_id } = await req.json();

    const { data: reservation, error } = await supabase
      .from("reservations")
      .select("id, quantity, payment_status, user_id, bags(title, price_cents, merchants(stripe_account_id))")
      .eq("id", reservation_id)
      .single();

    if (error || !reservation) {
      return new Response(JSON.stringify({ error: "Réservation introuvable." }), { status: 404, headers: corsHeaders });
    }
    if (reservation.payment_status !== "pending") {
      return new Response(JSON.stringify({ error: "Cette réservation a déjà été traitée." }), { status: 400, headers: corsHeaders });
    }

    const merchantRow = reservation.bags.merchants as { stripe_account_id: string | null } | null;

    // Bon de parrainage (voir db/schema-24-referral-vouchers.sql) : le plus
    // ancien bon encore actif du client s'applique automatiquement (pas de
    // champ à remplir), de façon optimiste comme le stock — release_reservation()
    // le restaure si le paiement n'aboutit pas. Soustrait du prix unitaire :
    // les réservations LastBite sont toujours quantity=1 en pratique (voir
    // useAppCore.js/handleReserve), donc pas de risque de sur-remise ici.
    let unitAmountCents = reservation.bags.price_cents;
    let voucherId: string | null = null;
    if (reservation.user_id) {
      const { data: voucher } = await supabase
        .from("vouchers")
        .select("id, amount_cents")
        .eq("user_id", reservation.user_id)
        .eq("status", "active")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (voucher) {
        voucherId = voucher.id;
        unitAmountCents = Math.max(0, unitAmountCents - voucher.amount_cents);
      }
    }

    const totalCents = unitAmountCents * reservation.quantity;
    const commissionCents = Math.round(totalCents * COMMISSION_RATE);

    // Vérifié en direct auprès de Stripe plutôt que de se fier à une colonne
    // mise à jour par webhook — même raisonnement que relief.lu : ne jamais
    // bloquer une vente si cette vérification échoue, juste ne pas répartir.
    let canSplit = false;
    if (merchantRow?.stripe_account_id) {
      try {
        const account = await stripe.accounts.retrieve(merchantRow.stripe_account_id);
        canSplit = !!account.charges_enabled;
      } catch {
        canSplit = false;
      }
    }

    // Cartes enregistrées (voir db/schema-25-saved-cards.sql) : un Stripe
    // Customer par client, créé une seule fois et réutilisé ensuite. Passer
    // `customer` à la session fait apparaître ses cartes déjà enregistrées
    // comme options de paiement rapide — comportement natif de Stripe
    // Checkout, rien d'autre à construire pour ça. Toujours associé à
    // l'ancienneté du compte client (réservations anonymes exclues, comme
    // le parrainage) : sans user_id, pas de Stripe Customer.
    let stripeCustomerId: string | null = null;
    if (reservation.user_id) {
      const { data: profile } = await supabase
        .from("customer_profiles")
        .select("stripe_customer_id")
        .eq("id", reservation.user_id)
        .maybeSingle();
      stripeCustomerId = profile?.stripe_customer_id ?? null;
      if (!stripeCustomerId) {
        const { data: userData } = await supabase.auth.admin.getUserById(reservation.user_id);
        const customer = await stripe.customers.create({ email: userData?.user?.email ?? undefined });
        stripeCustomerId = customer.id;
        await supabase.from("customer_profiles").upsert({ id: reservation.user_id, stripe_customer_id: stripeCustomerId });
      }
    }

    const paymentIntentData: Record<string, unknown> = {};
    // setup_future_usage enregistre CETTE carte après paiement, pas
    // seulement les futures — sans ça, une carte ne devient "enregistrée"
    // qu'après l'avoir déjà utilisée une fois AVEC ce réglage actif.
    if (stripeCustomerId) paymentIntentData.setup_future_usage = "on_session";
    if (canSplit) {
      paymentIntentData.application_fee_amount = commissionCents;
      paymentIntentData.transfer_data = { destination: merchantRow!.stripe_account_id! };
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      ...(stripeCustomerId && { customer: stripeCustomerId }),
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: { name: reservation.bags.title },
            unit_amount: unitAmountCents,
          },
          quantity: reservation.quantity,
        },
      ],
      metadata: { reservation_id: reservation.id },
      success_url: `${APP_RETURN_BASE}/?paid=1&reservation=${reservation.id}`,
      cancel_url: `${APP_RETURN_BASE}/?paid=0&reservation=${reservation.id}`,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      ...(Object.keys(paymentIntentData).length > 0 && { payment_intent_data: paymentIntentData }),
    });

    await supabase.from("reservations").update({ stripe_session_id: session.id, voucher_id: voucherId }).eq("id", reservation.id);
    if (voucherId) {
      await supabase
        .from("vouchers")
        .update({ status: "redeemed", redeemed_at: new Date().toISOString(), redeemed_reservation_id: reservation.id })
        .eq("id", voucherId);
    }

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Erreur inconnue." }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
