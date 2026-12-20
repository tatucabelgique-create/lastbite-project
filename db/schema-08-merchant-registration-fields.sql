-- LastBite — inscription commerçant complète, comme relief.lu
-- (MerchantRegistrationForm.jsx) : adresse + code postal + téléphone +
-- numéro d'immatriculation. address/city/lat/lng existent déjà
-- (schema-01-baseline.sql, schema-02-location.sql) — il ne manque que
-- postal_code, phone et registration_number.

alter table merchants add column if not exists postal_code text;
alter table merchants add column if not exists phone text;
alter table merchants add column if not exists registration_number text;
