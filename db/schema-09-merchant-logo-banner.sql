-- LastBite — logo et bannière commerçant, comme relief.lu
-- (schema-v27-merchant-banner.sql + l'équivalent logo). Stockés dans le
-- bucket "bag-photos" déjà créé et déjà ouvert en écriture aux commerçants
-- connectés (schema-01-baseline.sql) — pas de nouveau bucket nécessaire.

alter table merchants add column if not exists logo_url text;
alter table merchants add column if not exists banner_url text;
