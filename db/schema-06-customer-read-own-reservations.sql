-- LastBite — Phase 11 (avis) : corrige un piège RLS classique. La policy
-- d'insertion sur reviews vérifie l'appartenance de la réservation via une
-- sous-requête sur reservations — mais cette sous-requête est elle-même
-- soumise aux policies de reservations. Sans cette policy, un client
-- (non-commerçant) n'a aucun droit de lecture sur ses propres réservations,
-- donc la sous-requête ne "voit" jamais la ligne même si user_id correspond
-- bien à auth.uid() — l'avis était systématiquement rejeté.

create policy "customers can read their own reservations"
  on reservations for select
  to authenticated
  using (auth.uid() = user_id);
