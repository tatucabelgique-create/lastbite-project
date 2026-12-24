-- LastBite — la policy d'insertion des avis ("author can leave a review on
-- their own reservation", schema-04-favorites-reviews.sql) vérifiait
-- seulement que la réservation appartenait au client (user_id = auth.uid()),
-- jamais qu'elle avait été payée. reserve_bag() est un appel RPC public
-- (p_user_id passé par le client) : n'importe quel client connecté pouvait
-- réserver avec son propre user_id, ne jamais payer, puis poster un avis —
-- alors que le commentaire du code affirmait explicitement que la
-- réservation "prouve qu'il a bien réservé".
--
-- Correction : exige désormais payment_status = 'paid' en plus de
-- l'appartenance. Pas de vérif sur un "retrait effectué" (pas de colonne/flux
-- qui marque une réservation comme récupérée pour l'instant côté LastBite —
-- aucune vue de gestion des réservations n'existe encore dans
-- MerchantDashboard.jsx), donc le paiement réel est le seul signal fiable
-- disponible aujourd'hui.

drop policy if exists "author can leave a review on their own reservation" on reviews;

create policy "author can leave a review on their own paid reservation"
  on reviews for insert
  to authenticated
  with check (
    exists (
      select 1 from reservations
      where reservations.id = reservation_id
      and reservations.user_id = auth.uid()
      and reservations.payment_status = 'paid'
    )
  );
