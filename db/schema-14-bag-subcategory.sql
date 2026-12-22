-- LastBite — sous-catégories de panier (filtre détaillé façon TGTG dans
-- l'onglet Parcourir de la PWA). Colonne optionnelle, pas de contrainte
-- CHECK : la liste des valeurs valides vit uniquement côté application
-- (src/lib/subcategories.js), pour pouvoir l'étoffer sans migration.
--
-- Important : une sous-catégorie ne doit apparaître dans le filtre Parcourir
-- que si un panier actif existe réellement dedans (même règle déjà en place
-- pour les catégories principales — "n'apparait que la categorie bien
-- existante avec paniers actifs", retour utilisateur) : rien à faire ici
-- niveau SQL, ce filtrage est calculé côté App.jsx.

alter table bags add column if not exists subcategory text;
