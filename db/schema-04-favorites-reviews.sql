-- LastBite — Phase 11 : favoris & avis, compte client optionnel.
-- Contrairement à relief.lu, la réservation anonyme (email libre, sans
-- compte) reste possible : user_id est nullable, pas un prérequis.

alter table reservations add column if not exists user_id uuid references auth.users(id);

-- Favoris : un client (connecté) peut enregistrer un commerçant.
create table if not exists favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant_id uuid not null references merchants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, merchant_id)
);

alter table favorites enable row level security;

create policy "users manage own favorites"
  on favorites for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Avis : un seul avis par réservation, réservé à son auteur (prouve qu'il a
-- bien réservé chez ce commerçant) — version simplifiée de relief.lu, une
-- seule note (pas les 4 critères détaillés collecte/qualité/variété/
-- quantité, ajoutables plus tard si besoin).
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations(id) on delete cascade unique,
  merchant_id uuid not null references merchants(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

alter table reviews enable row level security;

create policy "anyone can read reviews"
  on reviews for select
  to anon, authenticated
  using (true);

create policy "author can leave a review on their own reservation"
  on reviews for insert
  to authenticated
  with check (
    exists (
      select 1 from reservations
      where reservations.id = reservation_id
      and reservations.user_id = auth.uid()
    )
  );

-- reserve_bag() : ajoute un p_user_id optionnel (défaut null) — enregistre
-- qui a réservé quand le client est connecté, sans rien changer pour un
-- appel existant qui ne le passe pas (réservation anonyme toujours valide).
create or replace function reserve_bag(p_bag_id uuid, p_email text, p_quantity int, p_user_id uuid default null)
returns table(reservation_id uuid, pickup_code text) as $$
declare
  v_left int;
  v_code text;
  v_res_id uuid;
begin
  select quantity_left into v_left from bags where id = p_bag_id for update;

  if v_left is null then
    raise exception 'Ce sachet n''existe plus.';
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
