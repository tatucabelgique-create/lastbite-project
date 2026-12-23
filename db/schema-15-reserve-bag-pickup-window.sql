-- LastBite — reserve_bag() ne vérifiait jamais que le créneau de retrait
-- (pickup_end) n'était pas déjà passé : un sachet "active" avec du stock
-- restant mais dont l'heure de retrait était dépassée restait affiché
-- "disponible"/"Réserver" côté client (le compte à rebours affichait
-- "Clôturé" en parallèle, calculé indépendamment côté client — d'où la
-- contradiction visible : "Clôturé" + "1 disponible" + bouton "Réserver"
-- actif en même temps). Pire : rien n'empêchait la réservation (et le
-- paiement Stripe) d'un sachet qu'il est pourtant déjà impossible d'aller
-- récupérer.
--
-- Correction côté base (la vraie garde-fou — le filtrage client seul ne
-- protège pas contre un appel RPC direct) : reserve_bag() rejette
-- désormais toute réservation dont pickup_end est déjà passé, avant même
-- de vérifier le stock.

create or replace function reserve_bag(p_bag_id uuid, p_email text, p_quantity int, p_user_id uuid default null)
returns table(reservation_id uuid, pickup_code text) as $$
declare
  v_left int;
  v_pickup_end timestamptz;
  v_code text;
  v_res_id uuid;
begin
  select quantity_left, pickup_end into v_left, v_pickup_end from bags where id = p_bag_id for update;

  if v_left is null then
    raise exception 'Ce sachet n''existe plus.';
  end if;

  if v_pickup_end < now() then
    raise exception 'Le créneau de retrait de ce sachet est déjà passé.';
  end if;

  if v_left < p_quantity then
    raise exception 'Il ne reste plus assez de sachets disponibles.';
  end if;

  update bags
    set quantity_left = quantity_left - p_quantity,
        status = case when quantity_left - p_quantity = 0 then 'sold_out' else status end
    where id = p_bag_id;

  v_code := upper(substr(md5(random()::text), 1, 6));

  insert into reservations (bag_id, email, quantity, pickup_code, user_id)
  values (p_bag_id, p_email, p_quantity, v_code, p_user_id)
  returning id into v_res_id;

  return query select v_res_id, v_code;
end;
$$ language plpgsql security definer;
