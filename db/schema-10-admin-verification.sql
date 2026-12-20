-- LastBite — Phase 11 : vérification commerçant + accès admin, même
-- pattern que relief.lu (schema-v14/v41/v44). Email admin : contact@lastbite.eu
-- (choix explicite de l'utilisateur, différent de relief.lu).

-- Un commerçant non vérifié ne peut pas encore publier de sachet.
alter table merchants add column if not exists verified boolean not null default false;

-- La policy d'insertion sur bags exige désormais merchants.verified = true.
drop policy if exists "merchants can insert their own bags" on bags;
create policy "verified merchants can insert their own bags"
  on bags for insert
  to authenticated
  with check (
    auth.uid() = merchant_id
    and exists (select 1 from merchants where id = merchant_id and verified)
  );

-- RLS seule ne peut pas filtrer colonne par colonne (une policy "merchants
-- can update own row" existante autoriserait sinon un commerçant à passer
-- verified=true lui-même) — un trigger reverte silencieusement toute
-- tentative de changer "verified" qui ne vient pas de l'admin avec 2FA
-- vérifié (aal2). Protège contre TOUTES les policies d'update, pas
-- seulement celle du commerçant.
create or replace function merchants_protect_verified()
returns trigger as $$
begin
  if new.verified is distinct from old.verified then
    if not (auth.jwt() ->> 'email' = 'contact@lastbite.eu' and auth.jwt() ->> 'aal' = 'aal2') then
      new.verified := old.verified;
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists merchants_protect_verified_trigger on merchants;
create trigger merchants_protect_verified_trigger
  before update on merchants
  for each row execute function merchants_protect_verified();

-- Permet à l'admin de modifier (approuver/suspendre) n'importe quel
-- commerçant — la policy "merchants can update own row" existante ne
-- couvre que ses propres lignes. Exige la 2FA (aal2), pas juste l'email.
create policy "admin can update any merchant"
  on merchants for update
  to authenticated
  using (auth.jwt() ->> 'email' = 'contact@lastbite.eu' and auth.jwt() ->> 'aal' = 'aal2');

-- Fonction utilisée uniquement côté client pour afficher/masquer l'écran
-- admin (pas pour autoriser quoi que ce soit — la vraie protection est le
-- trigger + la policy ci-dessus, toutes deux vérifiées côté serveur).
-- Volontairement pas d'exigence aal2 ici : un simple booléen, jamais
-- utilisé dans une policy RLS, donc ne pas la durcir n'affaiblit rien.
create or replace function is_admin()
returns boolean
language sql
stable
as $$
  select auth.jwt() ->> 'email' = 'contact@lastbite.eu';
$$;

revoke all on function is_admin() from public;
grant execute on function is_admin() to authenticated;
