// Gère le cycle de vie des cartes enregistrées du client connecté (lister,
// ajouter via un Stripe Checkout en mode "setup", supprimer) — une seule
// fonction pour les 3 actions plutôt que 3 Edge Functions séparées, pour
// limiter le nombre d'étapes manuelles de déploiement (voir
// db/schema-25-saved-cards.sql). Authentifiée comme create-connect-account
// (vérifie le JWT directement, pas juste la clé anon) : les cartes d'un
// client ne doivent jamais être listables/supprimables par un autre.
// Secrets requis : STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20" });
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// Même raisonnement que create-checkout-session/index.ts et
// create-connect-account/index.ts (audit du 2026-12-25) : destination fixe,
// jamais calculée depuis un paramètre client.
const APP_RETURN_BASE = "https://lastbite.eu/app";

async function getOrCreateStripeCustomer(userId: string, email: string | undefined) {
  const { data: profile } = await supabase
    .from("customer_profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.stripe_customer_id) return profile.stripe_customer_id as string;

  const customer = await stripe.customers.create({ email });
  await supabase.from("customer_profiles").upsert({ id: userId, stripe_customer_id: customer.id });
  return customer.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabase.auth.getUser(token);
    const user = userData?.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "Non authentifié." }), { status: 401, headers: corsHeaders });
    }

    const { action, payment_method_id } = await req.json();

    if (action === "list") {
      const { data: profile } = await supabase
        .from("customer_profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile?.stripe_customer_id) {
        return new Response(JSON.stringify({ methods: [] }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const methods = await stripe.paymentMethods.list({ customer: profile.stripe_customer_id, type: "card" });
      return new Response(
        JSON.stringify({
          methods: methods.data.map((m) => ({
            id: m.id,
            brand: m.card?.brand,
            last4: m.card?.last4,
            exp_month: m.card?.exp_month,
            exp_year: m.card?.exp_year,
          })),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "create_setup_session") {
      const customerId = await getOrCreateStripeCustomer(user.id, user.email);
      const session = await stripe.checkout.sessions.create({
        mode: "setup",
        customer: customerId,
        payment_method_types: ["card"],
        success_url: `${APP_RETURN_BASE}/?paymentMethodsSetup=1`,
        cancel_url: `${APP_RETURN_BASE}/?paymentMethodsSetup=0`,
      });
      return new Response(JSON.stringify({ url: session.url }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "delete") {
      if (!payment_method_id) {
        return new Response(JSON.stringify({ error: "payment_method_id manquant." }), { status: 400, headers: corsHeaders });
      }
      // detach() ne vérifie pas par lui-même que cette carte appartient au
      // client qui la supprime — retrieve() d'abord pour comparer son
      // customer au Stripe Customer du JWT connecté, sinon n'importe quel
      // client authentifié pourrait détacher la carte de n'importe qui en
      // devinant un payment_method_id.
      const { data: profile } = await supabase
        .from("customer_profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .maybeSingle();
      const method = await stripe.paymentMethods.retrieve(payment_method_id);
      if (!profile?.stripe_customer_id || method.customer !== profile.stripe_customer_id) {
        return new Response(JSON.stringify({ error: "Carte introuvable." }), { status: 404, headers: corsHeaders });
      }
      await stripe.paymentMethods.detach(payment_method_id);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Action inconnue." }), { status: 400, headers: corsHeaders });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Erreur inconnue." }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
