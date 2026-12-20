-- LastBite — même raison que relief.lu (db/schema-v23-merchant-email.sql) :
-- l'email du commerçant ne vit que dans auth.users, inaccessible depuis
-- l'API REST publique — à dupliquer dans merchants pour qu'un futur écran
-- (ex. RPC admin, Phase 11) puisse le lire via le client normal.

alter table merchants add column if not exists email text;

-- Backfill ponctuel pour les commerçants déjà inscrits avant cette colonne —
-- idempotent, sans risque à relancer.
update merchants
set email = auth.users.email
from auth.users
where merchants.id = auth.users.id and merchants.email is null;
