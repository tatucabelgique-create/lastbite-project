-- LastBite — profil client optionnel ("Détails du compte", onglet Profil),
-- façon TGTG : nom, téléphone, pays, genre, préférences alimentaires, date
-- de naissance. Tout est optionnel — le client ne remplit que ce qu'il
-- souhaite. Pas de section "adresses de livraison" : LastBite est retrait en
-- magasin uniquement, aucune livraison n'existe dans le produit.
create table if not exists customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  country text check (country in ('BE', 'FR', 'DE')),
  gender text check (gender in ('female', 'male', 'other', 'unspecified')),
  dietary_preference text check (dietary_preference in ('vegetarian', 'vegan')),
  birth_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table customer_profiles enable row level security;

create policy "users manage own customer profile"
  on customer_profiles for all
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
