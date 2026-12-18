-- LastBite — Phase 5 : coordonnées GPS des commerçants, pour le filtre de
-- localisation par texte libre + géocodage (choix validé : option 1, pas de
-- liste de villes fermée comme sur relief.lu).

alter table merchants add column if not exists lat double precision;
alter table merchants add column if not exists lng double precision;
