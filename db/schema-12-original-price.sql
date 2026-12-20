-- LastBite — prix barré (prix d'origine + prix réduit), optionnel.
alter table bags add column if not exists original_price_cents integer;
