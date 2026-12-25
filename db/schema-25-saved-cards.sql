-- LastBite — migration 25 : cartes de paiement enregistrées.
--
-- Un client connecté peut enregistrer une carte (via un Stripe Checkout en
-- mode "setup", aucune donnée bancaire ne transite par LastBite — même
-- principe que Stripe Connect pour les commerçants) et la retrouver
-- proposée en un clic lors de ses prochaines réservations. Voir
-- supabase/functions/manage-payment-methods/index.ts et le
-- create-checkout-session/index.ts modifié (customer + setup_future_usage).

alter table customer_profiles add column if not exists stripe_customer_id text;
-- Pas de nouvelle policy RLS : la policy "for all using (auth.uid() = id)"
-- de schema-20-customer-profiles.sql couvre déjà cette colonne (lecture
-- simple d'un id, rien de sensible).
