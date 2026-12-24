-- LastBite — "Recommander un commerce" (onglet Profil), façon TGTG : un
-- client suggère un commerce qu'il aimerait voir rejoindre LastBite, avec
-- une raison. Traité manuellement pour l'instant (pas d'email automatique),
-- même choix que waitlist_signups (schema-16).
create table if not exists business_recommendations (
  id uuid primary key default gen_random_uuid(),
  suggested_by uuid references auth.users(id),
  business_name text not null,
  address text,
  lat double precision,
  lng double precision,
  reason_key text not null,
  created_at timestamptz not null default now()
);

alter table business_recommendations enable row level security;

create policy "anyone can suggest a business"
  on business_recommendations for insert
  to anon, authenticated
  with check (true);
