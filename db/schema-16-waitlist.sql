-- LastBite — liste d'attente "pas encore disponible dans ma ville".
-- Affichée côté client (App.jsx) quand aucun commerçant vérifié ne se
-- trouve à moins d'~25 km du lieu sélectionné par le visiteur (recherche
-- ville ou géolocalisation) — distingue une vraie absence de couverture
-- d'un simple "aucun panier publié aujourd'hui".
--
-- Aucune lecture nécessaire côté client (pas de policy select pour
-- anon/authenticated) : seul le dashboard Supabase (ou un accès service
-- role) doit pouvoir lister les inscriptions, pour l'instant collectées
-- manuellement — pas d'envoi d'email automatique en place à ce stade.

create table if not exists waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  city_query text,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);

alter table waitlist_signups enable row level security;

create policy "anyone can join the waitlist"
  on waitlist_signups for insert
  to anon, authenticated
  with check (true);
