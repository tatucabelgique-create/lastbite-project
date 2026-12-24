-- LastBite — reserve_bag() ne vérifiait jamais que p_quantity était positif.
-- Le client web envoie toujours 1 en dur, mais reserve_bag() est un appel RPC
-- public (clé anon, visible dans le JS) : n'importe qui peut l'appeler
-- directement avec p_quantity négatif. La seule garde existante
-- (v_left < p_quantity) ne protège pas contre ça — avec p_quantity négatif,
-- "quantity_left = quantity_left - p_quantity" AUGMENTE le stock au lieu de
-- le décrémenter, sans jamais déclencher "sold_out". Aucune contrainte
-- check (quantity > 0) n'existait nulle part dans le schéma.
--
-- Correction : rejette toute quantité <= 0 avant la vérification de stock.
--
-- Découvert en testant ce correctif : l'ancienne reserve_bag() à 3
-- paramètres (p_bag_id, p_email, p_quantity — version d'origine de
-- schema-01-baseline.sql, sans la vérif pickup_end de schema-15 ni la
-- vérif quantité ci-dessous) n'a JAMAIS été supprimée. "create or replace"
-- ne remplace une fonction que si la signature est identique — l'ajout de
-- p_user_id dans schema-04 a créé une 2e fonction en plus de l'originale,
-- pas un remplacement. Les deux coexistaient en base. Actuellement
-- PostgREST refuse de choisir entre les deux si on appelle avec
-- exactement 3 arguments (erreur d'ambiguïté), ce qui bloque l'exploitation
-- par accident — mais c'est fragile, pas une vraie protection. Supprimée
-- explicitement ci-dessous.

drop function if exists reserve_bag(uuid, text, int);

create or replace function reserve_bag(p_bag_id uuid, p_email text, p_quantity int, p_user_id uuid default null)
returns table(reservation_id uuid, pickup_code text) as $$
declare
  v_left int;
  v_pickup_end timestamptz;
  v_code text;
  v_res_id uuid;
begin
  if p_quantity <= 0 then
    raise exception 'La quantité réservée doit être positive.';
  end if;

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
