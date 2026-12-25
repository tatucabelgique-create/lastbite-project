-- LastBite — migration 24 : bons de parrainage.
--
-- Un client invite un ami via son lien personnel (/app/?ref=<son_id>) ; une
-- fois que l'ami s'est connecté ET a payé sa 1re réservation (pas juste
-- inscrit — limite l'abus par création de comptes fictifs), le parrain
-- reçoit un bon de 2,50€ appliqué automatiquement à sa prochaine
-- réservation. Voir packages/shared/useAppCore.js (claimReferral) et
-- supabase/functions/stripe-webhook/index.ts (octroi du bon à la 1re
-- réservation payée de l'ami).

alter table customer_profiles add column if not exists referred_by uuid references auth.users(id);
alter table customer_profiles add column if not exists referral_voucher_granted boolean not null default false;

create table if not exists vouchers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_cents int not null,
  status text not null default 'active', -- active | redeemed | expired
  source text not null default 'referral',
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_reservation_id uuid references reservations(id)
);
alter table vouchers enable row level security;

create policy "customers can read their own vouchers"
  on vouchers for select
  to authenticated
  using (auth.uid() = user_id);
-- Pas de policy insert/update/delete pour authenticated : seuls le webhook
-- Stripe et create-checkout-session (tous deux via la clé service role, qui
-- contourne RLS) touchent cette table — jamais le client directement, pour
-- qu'un bon ne puisse être créé/modifié que par un paiement réellement
-- confirmé ou consommé que par le serveur au moment du paiement.

alter table reservations add column if not exists voucher_id uuid references vouchers(id);

-- release_reservation() doit aussi restaurer le bon consommé si le paiement
-- n'aboutit pas, symétrique à la restauration du stock déjà en place
-- (schema-01-baseline.sql) — sinon un bon utilisé de façon optimiste à la
-- création de la session Stripe serait perdu si le client annule/abandonne.
create or replace function release_reservation(p_reservation_id uuid)
returns void as $$
declare
  v_bag_id uuid;
  v_qty int;
  v_voucher_id uuid;
begin
  select bag_id, quantity, voucher_id into v_bag_id, v_qty, v_voucher_id
    from reservations where id = p_reservation_id and payment_status = 'pending';

  if v_bag_id is null then
    return; -- déjà traité, ou introuvable — idempotent, pas d'erreur
  end if;

  update reservations set payment_status = 'failed', status = 'cancelled' where id = p_reservation_id;

  update bags
    set quantity_left = quantity_left + v_qty,
        status = case when status = 'sold_out' then 'active' else status end
    where id = v_bag_id;

  if v_voucher_id is not null then
    update vouchers set status = 'active', redeemed_at = null, redeemed_reservation_id = null where id = v_voucher_id;
  end if;
end;
$$ language plpgsql security definer;
