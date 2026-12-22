-- Phase 11 — notifications push + rappels quotidiens (même pattern que
-- relief.lu, db/schema-v2-tgtg.sql + schema-v21-daily-reminders.sql) :
-- une seule table d'abonnements au navigateur (push_subscriptions, liée à
-- auth.users — un client comme un commerçant peut s'abonner, peu importe),
-- et une table de préférences de rappel quotidien par jour ISO
-- (1 = lundi ... 7 = dimanche).
--
-- Contrairement à relief.lu, pas de table feature_flags ici : ce n'est pas
-- encore un projet avec un gros volume d'abonnés à protéger d'un bug
-- d'envoi — si un interrupteur d'urgence devient utile un jour, un simple
-- "select cron.unschedule('send-daily-reminders');" suffit, pas besoin
-- d'un flag en base pour ce stade du projet.

create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table push_subscriptions enable row level security;

create policy "users manage own push subscriptions"
  on push_subscriptions for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists daily_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  days smallint[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table daily_reminders enable row level security;

create policy "users manage their own daily reminder days"
  on daily_reminders for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
