-- LastBite — Phase 8 : paiement en ligne (Stripe Checkout + Connect).
-- Le flux reste : reserve_bag() décrémente le stock tout de suite (empêche
-- la survente), mais la réservation démarre en payment_status='pending'.
-- Si le paiement échoue/expire, release_reservation() restaure le stock.

alter table reservations add column if not exists payment_status text not null default 'pending'; -- pending | paid | failed
alter table reservations add column if not exists stripe_session_id text;
alter table merchants add column if not exists stripe_account_id text;

create or replace function release_reservation(p_reservation_id uuid)
returns void as $$
declare
  v_bag_id uuid;
  v_qty int;
begin
  select bag_id, quantity into v_bag_id, v_qty from reservations where id = p_reservation_id and payment_status = 'pending';

  if v_bag_id is null then
    return; -- déjà traité, ou introuvable — idempotent, pas d'erreur
  end if;

  update reservations set payment_status = 'failed', status = 'cancelled' where id = p_reservation_id;

  update bags
    set quantity_left = quantity_left + v_qty,
        status = case when status = 'sold_out' then 'active' else status end
    where id = v_bag_id;
end;
$$ language plpgsql security definer;

-- Permet au client (anonyme, pas de compte comme sur relief.lu) de relire le
-- résultat de SA réservation après le retour de Stripe Checkout, sans ouvrir
-- une policy RLS "using (true)" sur la table entière — ça exposerait les
-- codes de retrait et emails de TOUTES les réservations à quiconque a la clé
-- anon, pas seulement celle demandée. Un seul ID précis en paramètre, une
-- seule ligne renvoyée, aucun moyen d'en lister d'autres.
create or replace function get_reservation_public(p_reservation_id uuid)
returns table(pickup_code text, payment_status text, quantity int, bag_title text)
as $$
  select r.pickup_code, r.payment_status, r.quantity, b.title
  from reservations r
  join bags b on b.id = r.bag_id
  where r.id = p_reservation_id;
$$ language sql security definer;
