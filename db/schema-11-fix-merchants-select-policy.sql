-- LastBite — corrige un bug trouvé en testant l'écran admin : la policy
-- "anyone can read basic merchant info" ne s'appliquait qu'au rôle "anon"
-- (visiteur non connecté), jamais à "authenticated" — donc un admin
-- connecté (rôle authenticated) ne pouvait lire que SA PROPRE ligne
-- (policy "merchants can read own row"), pas les autres commerçants.
-- listMerchants() renvoyait donc toujours un tableau vide pour un admin.

drop policy if exists "anyone can read basic merchant info" on merchants;
create policy "anyone can read basic merchant info"
  on merchants for select
  to anon, authenticated
  using (true);
