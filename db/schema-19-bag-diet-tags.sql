-- LastBite — tags régime alimentaire sur les sachets (filtre "Régime" de
-- l'onglet Parcourir, façon TGTG). Booléens simples et indépendants (pas de
-- colonne "diet" unique) : un même sachet peut être végétarien ET vegan (le
-- vegan impliquant le végétarien), et ça laisse la porte ouverte à d'autres
-- tags plus tard (sans gluten, halal...) sans tout remodeler.
alter table bags add column if not exists is_vegetarian boolean not null default false;
alter table bags add column if not exists is_vegan boolean not null default false;
