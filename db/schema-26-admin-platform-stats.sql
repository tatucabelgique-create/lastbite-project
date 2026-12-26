-- LastBite — dashboard admin : vue d'ensemble + facturation (voir
-- LASTBITE.md). "customers can read their own reservations" et "merchants
-- can read reservations on their own bags" existent déjà sur reservations
-- (schema-01/schema-06) — aucune des deux ne couvre un besoin de lecture
-- globale pour l'admin (comptages/facturation tous commerçants confondus).
-- Même garde-fou que "admin can update any merchant" (schema-10) : email +
-- aal2 en dur, jamais is_admin() (volontairement laissée hors RLS, voir son
-- propre commentaire dans schema-10).
create policy "admin can read all reservations"
  on reservations for select
  to authenticated
  using (
    auth.jwt() ->> 'email' = 'contact@lastbite.eu'
    and auth.jwt() ->> 'aal' = 'aal2'
  );
