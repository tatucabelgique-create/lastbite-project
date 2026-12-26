-- LastBite — dashboard admin : statistiques d'installation PWA (voir
-- LASTBITE.md). Adapté de relief-project/db/schema-v34-pwa-installs.sql,
-- directement dans sa forme durcie (email+aal2) — relief.lu n'a ajouté
-- cette exigence qu'après coup (schema-v41), inutile de reproduire la
-- version intermédiaire non-2FA ici. Table anonyme par design : juste la
-- plateforme et l'horodatage, aucun identifiant d'utilisateur/appareil.
create table if not exists pwa_installs (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('ios', 'android', 'other')),
  created_at timestamptz not null default now()
);

alter table pwa_installs enable row level security;

create policy "anyone can log a pwa install"
  on pwa_installs for insert
  to anon, authenticated
  with check (true);

create policy "admin can read pwa installs"
  on pwa_installs for select
  to authenticated
  using (
    auth.jwt() ->> 'email' = 'contact@lastbite.eu'
    and auth.jwt() ->> 'aal' = 'aal2'
  );

grant insert on public.pwa_installs to anon;
grant select, insert on public.pwa_installs to authenticated;
grant select, insert, update, delete on public.pwa_installs to service_role;
