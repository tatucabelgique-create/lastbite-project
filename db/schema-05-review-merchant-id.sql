-- LastBite — Phase 11 (avis) : get_reservation_public doit aussi renvoyer
-- merchant_id, pour savoir à quel commerçant attacher l'avis proposé après
-- une réservation payée. Même fonction, même sécurité (un seul ID précis
-- en paramètre, une seule ligne renvoyée) — juste une colonne de plus.

drop function if exists get_reservation_public(uuid);

create or replace function get_reservation_public(p_reservation_id uuid)
returns table(pickup_code text, payment_status text, quantity int, bag_title text, merchant_id uuid)
as $$
  select r.pickup_code, r.payment_status, r.quantity, b.title, b.merchant_id
  from reservations r
  join bags b on b.id = r.bag_id
  where r.id = p_reservation_id;
$$ language sql security definer;
