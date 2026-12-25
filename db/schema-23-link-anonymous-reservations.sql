-- LastBite — migration 23 : relie rétroactivement les réservations
-- anonymes (Phase 7 — réservation sans compte, juste un email) au compte
-- client, dès qu'il se connecte avec ce même email.
--
-- Bug remonté le 2026-12-25 : un paiement test réussi, bien enregistré en
-- base avec le bon email, mais invisible dans "Mes réservations" une fois
-- connecté — getCustomerReservations() et la policy RLS "customers can read
-- their own reservations" filtrent strictement par reservations.user_id, or
-- une réservation faite sans être connecté a user_id = null. Rien ne liait
-- jamais après coup une réservation anonyme au compte créé/utilisé plus
-- tard avec le même email.
--
-- Plutôt que de modifier chaque requête/policy qui dépend de
-- reservations.user_id (lecture du profil, avis, stats...) pour qu'elle
-- accepte AUSSI une correspondance par email, cette fonction corrige la
-- donnée elle-même une seule fois : dès qu'un client se connecte, toutes ses
-- réservations passées faites anonymement avec son email sont rattachées à
-- son compte. Tout le reste (profil, avis, stats) fonctionne alors sans
-- aucun autre changement, puisque user_id est désormais correctement rempli.
--
-- security definer nécessaire : un client connecté n'a normalement aucun
-- droit d'UPDATE sur une ligne dont user_id est encore null (aucune policy
-- RLS existante ne le permettrait) — cette fonction ne fait qu'une seule
-- chose précise (relier SES PROPRES réservations par SON PROPRE email tiré
-- du JWT, jamais un paramètre arbitraire), donc aucun risque d'en relier
-- d'autres.
create or replace function link_my_reservations()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update reservations
  set user_id = auth.uid()
  where email = (auth.jwt() ->> 'email')
    and user_id is null;
end;
$$;

grant execute on function link_my_reservations() to authenticated;
