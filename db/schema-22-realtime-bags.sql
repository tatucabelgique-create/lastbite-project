-- LastBite — migration 22 : mises à jour en direct des paniers (Supabase
-- Realtime) sur la vue publique et la PWA.
--
-- Même constat et même solution que relief.lu (voir
-- relief-project/db/schema-v26-realtime-bags.sql) : sans ça, un panier
-- publié par un commerçant (ou un prix modifié, un stock qui baisse)
-- n'apparaît à un client qui a déjà la page/l'app ouverte qu'au prochain
-- rechargement manuel — pas crédible pour une PWA censée se sentir
-- "vivante", et c'est le bug remonté le 2026-12-25 ("le panier n'apparait
-- pas dans l'app PWA si je ne rafraichis pas"). Realtime pousse les
-- changements de la table "bags" directement aux clients abonnés (voir le
-- useEffect dans packages/shared/useAppCore.js).
--
-- "supabase_realtime" est la publication Postgres que Supabase écoute par
-- défaut pour diffuser les changements — y ajouter "bags" suffit, aucune
-- configuration côté dashboard nécessaire au-delà de ce SQL. Idempotent :
-- sans danger si déjà exécuté.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'bags'
  ) then
    alter publication supabase_realtime add table bags;
  end if;
end $$;
