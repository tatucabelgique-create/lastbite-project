# LastBite — état du projet

Extension de l'activité de relief.lu (même société, même fondateur —
décision du 2026-12-18) vers la Belgique, la France et l'Allemagne, sous une
marque et un domaine différents. Voir
`/Users/mac/Downloads/relief-project/RELIEF.md` pour les leçons générales du
même fondateur (JWT fragile, secret maison, bouton Test, règles de travail)
— ce fichier ne documente que ce qui est spécifique à LastBite.

## Décisions de structure (validées avec l'utilisateur)

- Même société/structure juridique que relief.lu (`RELIEF.LU SARL-S`), pas
  une entité séparée.
- Même stack technique (Vite/React + landing vanille + Supabase + GitHub
  Actions/Pages).
- **Projet Supabase séparé** de relief.lu (même modèle que relief.lu vs
  Tatuca) — plan gratuit, dans la limite des 2 projets actifs autorisés
  (Tatuca étant en pause, ne compte pas dans la limite).
- Marchés : Belgique, France, Allemagne → langues `fr` et `de` (pas d'anglais
  pour l'instant).
- **Même compte Stripe** que relief.lu (choix du fondateur, pas une entité
  séparée) — un endpoint de webhook dédié est nécessaire malgré tout, un
  webhook Stripe ne peut livrer qu'à une seule URL (voir plus bas).
- Contenu juridique (mentions légales, confidentialité, CGU, cookies) repris
  **tel quel** de relief.lu (même société légale, même adresse) — seul le nom
  de marque affiché change (`LASTBITE by RELIEF.LU` au lieu de `relief.lu`).
  Choix explicite de l'utilisateur, malgré la réserve soulevée sur les règles
  de consommation/sécurité alimentaire propres à chaque pays (BE/FR/DE vs
  Luxembourg) — à garder en tête si ça doit être révisé un jour.

## Infrastructure

- **Repo** : https://github.com/tatucabelgique-create/lastbite-project
- **Domaine** : lastbite.eu — DNS chez LWS (4 enregistrements A vers les IP
  GitHub Pages `185.199.108/109/110/111.153`), GitHub Pages configuré en
  Custom Domain, HTTPS forcé.
- **Supabase** : projet séparé de relief.lu, réf. `zrafzmrqpxkmgakfwxjy`,
  plan gratuit, région Europe.
- **Email (Auth Supabase + SMTP)** : Resend, domaine `lastbite.eu` vérifié
  séparément de relief.lu (DKIM/SPF chez LWS), clé API dédiée
  (`lastbite-smtp`, accès "Sending access" uniquement, pas "Full access").
  Nécessaire car la limite d'email native de Supabase (quelques emails/heure)
  est trop basse pour un vrai usage.
- **Stripe** : même compte que relief.lu, mode **test** pour l'instant
  (clé `sk_test_...` en secret Supabase `STRIPE_SECRET_KEY`).
- **Contact** : `contact@lastbite.eu` (textes juridiques), à distinguer du
  compte Resend qui envoie techniquement les emails d'auth.
- **Git push bloqué sur un fichier `.github/workflows/*`** (rencontré en
  poussant le commit PWA, qui modifiait `deploy.yml`) : `git push` est
  authentifié via `gh auth git-credential` (config globale
  `~/.gitconfig`, `gh` installé dans `/Users/mac/.local/gh/bin/gh` — pas
  dans le `PATH`, d'où l'erreur "command not found: gh" si on tape juste
  `gh`), un token OAuth App dont le scope par défaut n'inclut pas
  `workflow`. GitHub bloque alors tout push qui touche un fichier de
  workflow avec l'erreur "refusing to allow an OAuth App...". Generer un
  nouveau token (classique ou fine-grained) sur github.com ne change rien
  tant que ce scope n'est pas ajouté **au token `gh` lui-même**, puisque
  c'est lui qui est utilisé en silence pour toute requête vers
  `github.com`/`gist.github.com` (confirmé en inspectant
  `git config --list --show-origin`). Fixé une bonne fois pour toutes
  avec `/Users/mac/.local/gh/bin/gh auth refresh -h github.com -s
  workflow` (flow OAuth device code, autorisé dans le navigateur) — ça
  ajoute le scope au token existant sans toucher aux autres repos, donc
  ça corrige aussi par avance ce même blocage pour relief.lu si jamais un
  futur commit y modifie un fichier de workflow.

## Supabase Edge Functions — correspondance des noms

Le dialogue "Create new function" de Supabase assigne un nom aléatoire si le
texte pré-rempli n'est pas effacé avant de taper le vrai nom. Vérifié dès la
création de chaque fonction, pas après coup :

| Dossier local | Nom affiché sur Supabase | Rôle |
|---|---|---|
| `create-checkout-session` | `smooth-function` | Crée la session Stripe Checkout |
| `stripe-webhook` | `clever-api` | Marque payé / libère le stock si session expirée |
| `create-connect-account` | `bright-service` | Onboarding Stripe Connect du commerçant |
| `send-daily-reminders` | `rapid-worker` | Cron quotidien, rappel push |
| `notify-new-bag` | `smart-endpoint` | Appelée après publication d'un panier, notifie les favoris |
| `manage-payment-methods` | `hyper-action` | Lister/ajouter/supprimer une carte enregistrée (Phase 3 profil) |
| `send-marketing-push` | `quick-service` | Push à tous les abonnés, bouton admin (dashboard admin) |

`clever-api` a "Enforce JWT Verification" **décoché** (Stripe appelle avec sa
propre signature, pas un JWT Supabase) — sécurisé par la vérification de
signature Stripe (`STRIPE_WEBHOOK_SECRET`) à l'intérieur du code, pas par la
passerelle Supabase.

Le webhook Stripe est enregistré sur le scope **"Votre compte"** (2
événements : `checkout.session.completed`, `checkout.session.expired`) — pas
"Connected accounts" (`account.updated` n'est pas encore traité, juste un
emplacement réservé dans le code pour la Phase 11).

## État d'avancement — Phases 1 à 10 toutes faites

1. **Repo + coquille statique déployée** — pipeline GitHub Actions validé.
2. **Landing réelle** — logo (dégradé crème→navy dans l'en-tête, le logo a
   une partie navy illisible sur fond sombre sans ce dégradé), i18n fr/de,
   bandeau cookies (structure posée, traceurs GA/Clarity/Pixel pas encore
   branchés — pas de comptes créés pour l'instant).
3. **Supabase + schéma minimal** — `merchants` (avec `country`, `stripe_account_id`),
   `bags`, `reservations` (avec `payment_status`, `stripe_session_id`),
   fonctions `reserve_bag`/`release_reservation`/`get_reservation_public`.
   RLS : lecture publique des commerçants/paniers actifs, écriture/lecture
   commerçant limitée à ses propres lignes, **pas de policy SELECT ouverte
   sur `reservations`** (une fonction dédiée `security definer` est utilisée
   à la place pour éviter d'exposer toute la table via la clé anon).
4. **Coquille React** affichant les vraies données Supabase.
5. **Recherche + tri par distance** — texte libre + géocodage (Photon pour
   la recherche publique côté client, Nominatim prévu pour géocoder
   l'adresse d'un commerçant à l'inscription — pas encore branché, aucun
   formulaire d'adresse commerçant pour l'instant, juste ville en texte
   libre). Pas de liste de villes fermée (contrairement à relief.lu) —
   ne passerait pas à l'échelle sur 3 pays.
6. **Inscription/connexion commerçant** — lien magique (+ code OTP en
   repli), formulaire minimal (nom, pays, ville). Piège résolu : le retour
   du lien magique ramenait sur la vue client par défaut (vue jamais
   reflétée dans l'URL) — corrigé avec le même mécanisme que relief.lu
   (`lastbite-pending-view` en localStorage, consommé une fois au montage).
7. **Réservation sans paiement** — `reserve_bag` décrémente le stock,
   génère un code de retrait, sans auth client (email libre, pas de compte
   consommateur comme sur relief.lu — simplification volontaire du MVP).
8. **Stripe Connect + paiement** — version volontairement simplifiée par
   rapport à relief.lu (pas de majoration de service, pas de TVA séparée,
   commission fixe 20% codée en dur, pas d'email/notification de
   confirmation). Testé de bout en bout avec la carte test
   `4242 4242 4242 4242` : réservation → Checkout → webhook → code de
   retrait affiché uniquement si `payment_status='paid'` (vraie
   vérification, pas un affichage optimiste).
9. **Domaine lastbite.eu** — fait plus tôt que prévu dans le plan (priorité
   demandée par l'utilisateur), voir Infrastructure ci-dessus.
10. **Contenu juridique FR/DE** — voir décision ci-dessus (repris de
    relief.lu, marque changée).

## Phase 11 — en cours, chantier par chantier

**Fait : tableau de bord commerçant (publier un panier)** — un commerçant
connecté peut désormais publier un sachet (titre, description, catégorie,
prix, quantité, créneau de retrait, photo optionnelle), voir la liste de ses
propres sachets avec leur statut, et en annuler un (`status = 'cancelled'`,
pas de suppression — garde l'historique des réservations liées). Aucune
migration SQL requise : le schéma et les policies RLS `merchants can
insert/update their own bags` existaient déjà depuis la Phase 3. Testé de
bout en bout par l'utilisateur : publication → affichage correct côté vue
publique (titre/prix) → annulation → disparition de la vue publique (après
rafraîchissement — la liste des sachets n'est chargée qu'une fois au
montage, pas de temps réel, même limitation que pour une nouvelle
réservation). Si `merchant.stripe_account_id` est vide, un avertissement
non bloquant s'affiche (la publication reste possible, Stripe n'est
vérifié qu'au moment du paiement côté client).

En testant, un bug de redirection a été trouvé et corrigé : `localhost`
n'était pas dans la liste blanche Supabase (Authentication → URL
Configuration → Redirect URLs), donc le lien magique retombait sur le Site
URL par défaut (`https://lastbite.eu`, la landing statique) au lieu de
revenir sur l'app locale en cours de test. Ajouté : `http://localhost:5174/**`.

**Encore reporté** : paniers récurrents, paiement en espèces, app native
Capacitor, traqueurs analytics réels (GA/Clarity/Pixel — comptes pas
créés), gestion `account.updated` côté webhook (nécessiterait un 2e
endpoint Stripe, scope "Connected accounts").

### Notifications push + rappels quotidiens — fait, déployé et testé (2026-12-22)

Porté depuis relief.lu (même pattern exact, recherché dans le code source
réel avant d'écrire quoi que ce soit — pas deviné). Périmètre choisi par
l'utilisateur : rappel quotidien configurable **+** alerte "nouveau panier
chez un favori" (contrairement à relief, **pas** d'abonnement par ville —
LastBite n'a pas de liste fermée de villes, et pas de `feature_flags` de
coupe-circuit global, pas nécessaire à ce stade du projet).

- **`db/schema-13-push-notifications.sql`** : table `push_subscriptions`
  (liée à `auth.users`, un `endpoint` unique par navigateur) + table
  `daily_reminders` (`user_id` → tableau de jours ISO 1=lundi...7=dimanche).
  RLS identique au pattern relief.lu (l'utilisateur ne gère que ses
  propres lignes).
- **`src/lib/push.js`** : `isPushSupported()`, `subscribeToPush(userId)`
  (demande la permission navigateur, s'abonne via `pushManager.subscribe`
  avec la clé VAPID publique, enregistre l'abonnement en base),
  `unsubscribeFromPush()`.
- **`src/lib/dailyReminders.js`** : lecture/écriture des jours choisis.
  Jours ISO, même convention que l'Edge Function (`Date.getUTCDay()` n'a
  pas la même base que les jours ISO, converti à chaque bout).
- **`src/components/NotificationSettings.jsx`** : un seul écran (pas 2
  comme relief.lu — LastBite n'a pas encore de page "mon compte" où les
  répartir) : bouton activer/désactiver le push + sélecteur de jours,
  ouvert via un nouveau bouton 🔔 dans la nav (visible seulement si
  connecté).
- **`src/lib/notify.js`** : `notifyNewBag(bag)`, appelée juste après
  `createBag()` dans `MerchantDashboard.jsx` (devenu `createBag` renvoie
  maintenant la ligne insérée via `.select().single()`, nécessaire pour
  transmettre le sachet à notifier). Appel `fetch()` direct vers l'Edge
  Function avec le JWT du commerçant connecté — **pas** `x-cron-secret`
  ici, donc "Enforce JWT Verification" doit rester **coché** sur
  `notify-new-bag`, contrairement à `send-daily-reminders`. Best-effort :
  une notification ratée ne doit jamais faire échouer la publication.
- **`public/sw.js`** : handlers `push` (affiche la notification, icône
  `icon-192.png`) et `notificationclick` (focus un onglet existant ou en
  ouvre un nouveau) ajoutés — absents du sw.js initial de la PWA (voir
  section PWA plus haut, qui les avait volontairement omis tant que cette
  fonctionnalité n'existait pas).
- **`supabase/functions/send-daily-reminders/index.ts`** : cron quotidien,
  authentifié par `x-cron-secret`/`CRON_SECRET` (jamais un JWT — même
  leçon que le reste du projet, voir RELIEF.md), envoie le rappel à tous
  les `user_id` dont `daily_reminders.days` contient le jour ISO du jour,
  nettoie les abonnements morts (404/410) à la volée.
- **`supabase/functions/notify-new-bag/index.ts`** : notifie les clients
  ayant mis le commerçant en favori, appelée directement par le client
  (pas un vrai Database Webhook Supabase, juste un `fetch()` qui imite sa
  forme `{type:"INSERT", record:...}` — même choix que relief.lu).
- Les deux fonctions utilisent `jsr:@negrel/webpush@0` (Deno), **pas** le
  paquet npm `web-push` — relief.lu l'a abandonné après qu'il plantait
  sous Deno à l'envoi (voir historique git de ce fichier côté relief si
  besoin de contexte).

**Clés VAPID** : générées spécifiquement pour LastBite via
`npx web-push generate-vapid-keys` (jamais réutiliser celles de relief.lu
— un abonnement est lié au couple clé/navigateur, les mélanger
invaliderait tout). Clé publique déjà en place dans `.env.local` et
`.github/workflows/deploy.yml` (`VITE_VAPID_PUBLIC_KEY`, safe à exposer).
**La clé privée et le secret cron n'ont jamais été commités** — transmis
une seule fois en conversation pour que l'utilisateur les colle lui-même
dans Supabase (Edge Functions → Secrets), jamais stockés en clair dans un
fichier du repo.

**Déploiement Supabase — fait** :
1. `db/schema-13-push-notifications.sql` exécuté.
2. Secrets Edge Function ajoutés : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT` (`mailto:contact@lastbite.eu`), `CRON_SECRET`.
3. Fonctions déployées : `send-daily-reminders` → **`rapid-worker`**
   (Enforce JWT Verification décoché), `notify-new-bag` → **`smart-endpoint`**
   (Enforce JWT Verification coché, `NOTIFY_FUNCTION_NAME` mis à jour dans
   `src/lib/notify.js` en conséquence).
4. Extensions `pg_cron` et `pg_net` activées (Database → Extensions —
   absentes par défaut sur un nouveau projet Supabase, contrairement à
   relief.lu où elles l'étaient déjà depuis longtemps ; première fois
   qu'on documente explicitement cette étape puisque LastBite est reparti
   d'un projet Supabase vierge).
5. Job cron planifié (`select cron.schedule('send-daily-reminders', '0 16
   * * *', ...)`, appelle `rapid-worker` avec `x-cron-secret`) — `0 16 * * *`
   = 18h heure Belgique/France/Luxembourg en été, 17h en hiver (décalage
   saisonnier non géré nativement par pg_cron en UTC, même limite que
   relief.lu).

**Chantier complet de bout en bout** — code, SQL, secrets, 2 Edge
Functions et cron tous en place et vérifiés.

### RPC admin — fait (vérification commerçant + 2FA, comme relief.lu)

Même pattern que relief.lu, réduit à ce qui existe côté LastBite (pas de
facturation/stats PWA/push marketing — rien de tout ça n'existe ici) :

- **Email admin : `contact@lastbite.eu`** (choix explicite de l'utilisateur,
  différent de relief.lu qui utilise l'email personnel du fondateur).
- **`is_admin()`** (RPC Postgres, `db/schema-10-admin-verification.sql`) —
  utilisé uniquement côté client pour afficher/masquer le lien "Admin" dans
  la nav. Ne protège rien à lui seul : la vraie protection est la policy
  `"admin can update any merchant"` et le trigger
  `merchants_protect_verified()`, tous deux vérifiés côté serveur et
  exigeant **email ET 2FA (aal2)** — pas juste l'email, contrairement à
  `is_admin()` qui ne sert qu'à l'affichage.
- **2FA TOTP** (Google Authenticator/Authy) ajoutée dès le départ
  (contrairement à relief.lu qui l'a ajoutée après coup) — décision
  explicite de l'utilisateur. `AdminView.jsx` force l'inscription si aucun
  facteur n'existe, puis demande le code à 6 chiffres à chaque connexion
  tant que `aal.currentLevel !== "aal2"`.
- **`merchants.verified`** bloque maintenant la publication de sachets
  (policy `bags` insert exige `exists(... and verified)`) — décision
  explicite de l'utilisateur, après avoir initialement choisi de ne pas
  bloquer (voir plus haut) puis changé d'avis une fois l'écran admin prêt.
  **Tous les commerçants test déjà inscrits ont dû être approuvés
  manuellement une fois** après cette migration, sinon bloqués.
- `MerchantVerification.jsx` : liste "à vérifier"/"vérifiés", infos
  affichées (logo, adresse, téléphone, n° immatriculation, email, statut
  Stripe, statut GPS), boutons Approuver/Suspendre. Pas d'EditMerchantModal
  ni d'AdminPublishBagModal (pas de champs financiers à éditer côté
  LastBite, publier à la place d'un commerçant pas demandé).

**Deux bugs RLS trouvés en testant, corrigés** :
- `listMerchants()` renvoyait toujours un tableau vide pour l'admin — la
  policy `"anyone can read basic merchant info"` ne s'appliquait qu'au
  rôle `anon` (visiteur non connecté), jamais à `authenticated` : un admin
  connecté ne pouvait lire que sa propre ligne (aucune, n'étant pas
  commerçant). Corrigé par `db/schema-11-fix-merchants-select-policy.sql`
  (ajoute `authenticated` aux rôles de cette policy).
- Un sachet publié par un commerçant n'apparaissait jamais côté client
  tant que la page n'était pas rechargée manuellement, même en cliquant
  "← Retour" depuis l'espace commerçant — la liste des sachets n'était
  chargée qu'une fois, au tout premier montage de l'app. Corrigé :
  `loadBags()` extraite en fonction nommée, rappelée explicitement au clic
  sur "← Retour".

### Prix réduit calculé automatiquement (-70%, effet ",99 €")

Décision explicite de l'utilisateur, après un premier essai où prix
d'origine et prix réduit étaient saisis séparément (confusion constatée en
testant) : le commerçant ne saisit plus qu'un seul prix, le **prix
d'origine** — le prix réduit affiché est calculé automatiquement
(`computeDiscountedCents()`, `src/lib/bags.js`) à -70%, arrondi pour finir
en `,99 €` (ex. 15,00 € → 4,50 € brut → 4,99 €). Aperçu du calcul affiché
en direct sous le champ pendant la saisie. `bags.original_price_cents`
(`db/schema-12-original-price.sql`) stocke le prix d'origine, affiché
barré sur `BagCard.jsx` et dans la liste "Mes sachets" du tableau de bord.

**Carte sachet enrichie** (même occasion, demande explicite de
l'utilisateur en comparant à une vraie capture TGTG) : étiquette de
catégorie, icône horloge + horaire de retrait + badge "Aujourd'hui"/"Demain",
icône de localisation + adresse complète du commerçant (nécessite
`merchants.address`/`postal_code`/`country` désormais sélectionnés dans la
requête des sachets, voir `App.jsx`).

### Avis / favoris — fait (compte client + SQL + code)

Décision explicite de l'utilisateur : contrairement à la réservation (email
libre, sans compte, Phase 7), favoris et avis nécessitent un vrai compte
client pour être fiables et synchronisés entre appareils — comme sur
relief.lu. Ajouté : **compte client optionnel**, réutilisant le lien
magique déjà existant (`lib/auth.js`, générique, pas spécifique aux
commerçants) :

- `src/components/CustomerAuth.jsx` — modale de connexion (lien magique +
  code OTP), pas de ligne de profil propre à créer (contrairement à un
  commerçant/table `merchants`) — un client authentifié n'a besoin que de
  `auth.uid()`.
- Bouton "Se connecter"/"Se déconnecter" dans la nav (classe `.nav-auth`,
  volontairement exemptée de la règle mobile qui masque les autres
  `.nav-link` — sans ça, impossible de se connecter sur mobile).
- `lib/auth.js` a gagné `logout()`.
- Réserver sans compte reste possible — se connecter débloque juste
  favoris/avis/historique, ce n'est pas une obligation.

**Testé de bout en bout** (lien magique → code OTP → "Se déconnecter"
affiché). Deux pièges rencontrés en testant, résolus :
- **Template email par défaut illisible côté UX** : un email jamais vu
  déclenche le template Supabase "Confirm signup" (lien seul, pas de code)
  tant que le compte n'a pas été confirmé une première fois ; une fois
  confirmé, c'est le template "Magic Link" qui s'applique aux connexions
  suivantes — les deux doivent donc être personnalisés, pas un seul.
  Template final retenu (code seul, pas de bouton — choix explicite de
  l'utilisateur après test, un lien oblige à ouvrir un nouvel onglet) :
  voir `supabase-email-template.html`, collé dans les deux templates
  ("Confirm signup" et "Magic Link") du dashboard Supabase du projet
  LastBite.
- **Port SMTP Resend** : était à 587 (STARTTLS), changé en **465** (TLS
  implicite) — recommandation officielle de Resend pour Supabase
  ([doc Resend](https://resend.com/docs/send-with-supabase-smtp)), les
  deux fonctionnent mais 465 est le choix par défaut documenté.

**Phase B (migration SQL) faite** — `db/schema-04-favorites-reviews.sql` :
`reservations.user_id` (nullable), tables `favorites`/`reviews` + RLS,
`reserve_bag()` étendue avec un `p_user_id` optionnel. Piège rencontré :
changer le type de retour de `get_reservation_public()` (ajout de
`merchant_id`, nécessaire pour savoir à qui attacher un avis) a échoué avec
`cannot change return type of existing function` — Postgres exige un
`drop function` explicite avant un `create or replace` qui change la
signature de retour, un simple `create or replace` ne suffit pas dans ce
cas (voir `db/schema-05-review-merchant-id.sql`).

**Phase C (code) faite** :
- `src/lib/favorites.js` — `useFavorites(user)` (mise à jour optimiste du
  cœur, retour en arrière silencieux si erreur réseau).
- `src/lib/reviews.js` — `getMerchantRatings()` (agrégation client-side,
  pas de fonction SQL dédiée), `addReview()`.
- `BagCard.jsx` — cœur ♡/♥ (si connecté), pastille ★ note moyenne (si des
  avis existent).
- `ReviewForm.jsx` — proposé dans la modale de confirmation de paiement
  juste après une réservation payée, uniquement si le client est connecté ;
  un avis par réservation (contrainte unique en base).
- Filtre "♥ Mes favoris" dans la barre d'outils du catalogue (visible
  uniquement si connecté).
- `MapView.jsx` (onglet Carte) **n'affiche pas** favoris/notes — laissé
  simple, pas demandé pour cette vue.

**Deux bugs trouvés en testant de bout en bout, résolus** :
- **Email non pré-rempli à la réservation** : un client connecté devait
  retaper son email dans la modale de réservation. Corrigé —
  `openReserve()` pré-remplit désormais avec `user.email`.
- **Avis toujours rejeté ("tu ne peux laisser un avis que pour tes propres
  réservations")** même avec le bon `user_id` enregistré — piège RLS
  classique : la policy d'insertion sur `reviews` vérifie l'appartenance via
  une sous-requête sur `reservations`, mais cette sous-requête est
  elle-même soumise aux policies de `reservations` — et aucune policy
  n'autorisait un client (non-commerçant) à lire sa propre réservation.
  Corrigé par `db/schema-06-customer-read-own-reservations.sql` (nouvelle
  policy SELECT `auth.uid() = user_id`).

**Nav simplifiée** : "Inscrivez votre commerce" et "Espace partenaire"
faisaient exactement la même chose (LastBite n'a qu'un seul flux
commerçant, inscription + connexion dans le même écran, contrairement à
TGTG qui distingue les deux) — fusionnés en un seul bouton "Espace
commerçant".

**`merchants.email` ajoutée** (`db/schema-07-merchant-email.sql`, même
raison que relief.lu v23) : l'email du commerçant ne vivait que dans
`auth.users`, inaccessible depuis l'API REST publique — nécessaire pour un
futur écran admin (RPC admin, encore à faire). Rempli à l'inscription
(`registerMerchant` dans `lib/merchants.js`) + backfill pour les
commerçants déjà inscrits.

### Inscription commerçant complète, comme relief.lu (2026-12-20)

Décision explicite de l'utilisateur : le formulaire d'inscription doit
collecter les mêmes informations précises que sur relief.lu
(`MerchantRegistrationForm.jsx`), pas juste nom/pays/ville. Ajouté,
adapté pour 3 pays au lieu d'un seul (Luxembourg) :

- **Champs** : adresse, code postal, ville (reste en texte libre, pas de
  liste fermée — décision Phase 5), téléphone, numéro d'immatriculation.
  `db/schema-08-merchant-registration-fields.sql` (`postal_code`, `phone`,
  `registration_number` — `address`/`city`/`lat`/`lng` existaient déjà).
- **Par pays** (`COUNTRY_INFO` dans `MerchantAuth.jsx`) : format du code
  postal validé (BE 4 chiffres, FR/DE 5 chiffres) et libellé du numéro
  d'immatriculation adapté (BCE pour la Belgique, SIRET pour la France,
  Handelsregisternummer pour l'Allemagne) — contrairement à relief.lu qui
  n'a qu'un seul pays (regex `/^L-\d{4}$/` fixe).
- **Géocodage** : `geocodeAddress()` (déjà écrite en Phase 5, jamais
  branchée jusqu'ici) appelée à la soumission, non bloquant — même logique
  que relief.lu, si Nominatim échoue l'inscription continue simplement
  sans coordonnées.
- **`merchants.verified`** (vérification admin qui bloque la publication
  de paniers sur relief.lu) **volontairement pas repris** — décision
  explicite de l'utilisateur : aucun écran admin n'existe encore pour
  approuver qui que ce soit, l'ajouter maintenant bloquerait tous les
  nouveaux commerçants sans issue. À reprendre avec le vrai chantier
  "RPC admin".

**Logo et bannière commerçant** (`db/schema-09-merchant-logo-banner.sql`,
colonnes `logo_url`/`banner_url`) : mêmes fonctions que relief.lu
(`uploadMerchantLogo`/`uploadMerchantBanner` dans `lib/merchants.js`,
réutilisent le bucket `bag-photos` déjà ouvert en écriture), même
redimensionnement avant upload (`src/lib/imageResize.js`, copié tel quel
de relief.lu — logo en PNG avec transparence préservée, bannière en JPEG
compressé). `BagCard.jsx` : repli sur `merchants.banner_url` quand un
sachet n'a pas sa propre photo, petit cercle `merchants.logo_url` en
superposition en bas à gauche de la carte (même pattern visuel que
relief.lu).

**Nav "Inscrivez votre commerce" / "Espace partenaire" séparés à nouveau**
(après les avoir fusionnés en un seul bouton plus tôt dans la session,
puis l'utilisateur a demandé de les redistinguer) : `MerchantAuth`
accepte une prop `intent` ("register" | "login") qui ne change que le
texte affiché sur l'écran de connexion — le mécanisme reste identique des
deux côtés (lien magique), LastBite n'ayant qu'un seul flux
inscription+connexion, contrairement à TGTG qui sépare vraiment les deux.

## Refonte visuelle (2026-12-20) — calquée sur une vraie capture TGTG

Après plusieurs essais infructueux (calque sur relief.lu tout seul, palette
sombre partout), l'utilisateur a fourni une vraie capture d'écran du site
TGTG (`https://www.toogoodtogo.com/.../find`) et un prompt de structure
détaillé à reproduire avec les couleurs LastBite. Prototypé d'abord en un
seul fichier HTML autonome (`design-mockup.html`, données fictives, pas
besoin du serveur dev) pour validation rapide, puis intégré dans l'app
réelle une fois approuvé.

**Structure retenue** : nav + hero sous un **seul dégradé continu**
crème→navy (`.header-block`, repères en pixels fixes — pas en %, sinon la
transition est trop abrupte sur le petit bloc de la vue commerçant qui n'a
que la nav) — nécessaire car le logo LastBite est une image SVG avec sa
partie "Last" peinte en navy en dur (pas du texte colorable en CSS comme le
logo de relief) : sur un fond navy uni, cette partie disparaît. La nav
(recherche ville, liens, logo, FR/DE) utilise des couleurs navy puisqu'elle
tombe dans la zone claire du dégradé ; le hero (titre/sous-titre) reste en
texte clair plus bas, dans la zone navy. En dessous, zone catalogue sur fond
**blanc** (pas sombre comme relief.lu) : bascule Liste/Carte, filtre
"disponibles uniquement", grille de cartes blanches avec photo/pastille de
disponibilité — c'est la structure réelle de TGTG, pas une appli tout en
sombre.

**Photo du hero** : pas de photo LastBite fournie — photo Pexels libre de
droits (licence gratuite, usage commercial autorisé, pas d'attribution
requise), `https://www.pexels.com/photo/8165323/` (deux personnes déjeunant
dehors avec de la nourriture à emporter). **À remplacer par une vraie photo
LastBite dès qu'une est disponible.**

**Carte (onglet "Carte")** : `MapView.jsx` — simulée (pas de vraie carte
interactive type Leaflet, ça reste Phase 11), mais avec de vraies positions
calculées à partir de `merchants.lat/lng` (projetées sur un fond statique),
pas des coordonnées inventées comme dans la maquette de référence.

**Prix barré + prix réduit** de la maquette/capture TGTG : **volontairement
non repris** — nécessiterait une colonne `original_price_cents` en base
(migration Supabase), pas ajoutée sans accord explicite de l'utilisateur.

**Filtre "disponibles uniquement"** : la requête des sachets a été élargie
pour inclure aussi `status='sold_out'` (plus seulement `quantity_left>0`
comme avant) — sinon aucun sachet épuisé n'était jamais chargé et le filtre
n'avait rien à masquer.

**FR/DE** : le sélecteur de langue de la nav est maintenant réellement
branché sur `useI18n()` (`lang`/`setLang`) — jusque-là l'app n'avait pas de
bascule de langue visible, seule la landing (`index.html`) en avait une.

**Géolocalisation réelle** : `src/lib/geolocation.js` a gagné `locate()` +
`reverseGeocode()` (mêmes fonctions que relief.lu), le bouton "Utiliser
l'emplacement actuel" du hero utilise la vraie API `navigator.geolocation`,
pas une simulation comme dans la maquette de référence.

**`BottomNav.jsx` supprimé** : la nav du haut (avec "Inscrivez votre
commerce"/"Espace partenaire") couvre maintenant la navigation vers l'espace
commerçant — plus besoin d'une barre fixe en bas d'écran, cohérent avec la
structure desktop/web de TGTG plutôt qu'une appli mobile pure.

**Icônes du bascule Liste/Carte** : remplacé les emoji ☰/🗺 (rendu
inconsistant/moche selon la plateforme) par des SVG inline (lignes + carte
pliée), comme sur la vraie capture TGTG.

### L'app devient la page racine (2026-12-20)

Jusque-là, `lastbite.eu` servait une landing statique séparée (`index.html`,
"Bientôt disponible") et l'app React vivait sur `/app.html`, sans aucun lien
entre les deux — l'utilisateur ne voyait donc jamais la refonte en allant
sur `lastbite.eu`. Décision : l'app devient la page racine (son hero sert
déjà de landing), la vieille landing statique est retirée.

- `app.html` renommé en `index.html` (nouvelle racine) ; l'ancien
  `index.html` statique a été supprimé.
- `vite.config.js` simplifié à une seule entrée de build (plus de
  `rollupOptions.input` à deux pages).
- Le bandeau cookies de l'ancienne landing (structure seule, pas de
  traceurs réels branchés) a été **porté dans l'app React**
  (`src/components/CookieConsent.jsx`, même clé `localStorage`
  `lastbite_cookie_consent`, mêmes textes fr/de) — sans ça, cette page aurait
  disparu avec la landing, ce qui aurait été une vraie régression (bandeau
  de consentement requis).

## Fichiers clés

**App principale**
- `src/App.jsx` — gros fichier central : vue publique web (nav, hero,
  recherche, catalogue Liste/Carte, réservation, paiement), **+ une
  arborescence PWA entièrement séparée** (`if (isStandalone) return (...)`,
  voir "Interface PWA installée" plus bas) qui ne touche jamais au rendu
  web, + bascule vers `MerchantAuth.jsx`/`AdminView.jsx`.
- `src/styles.css` — feuille de style unique de l'app (importée dans
  `main.jsx`) : classes web (voir "Refonte visuelle") + classes PWA
  (`.pwa-*`, `.bottom-nav`, `.category-*`, `.bag-carousel-*`,
  `.browse-*`, `.restock-banner`, `.help-faq`, `.map-list-toggle`).
- `src/lib/i18n.jsx` — dictionnaire fr/de (`t()`/`useI18n()`) ; toute
  l'interface PWA y passe (clés `common.*`/`category.*`/`pwa.*`), pas de
  texte en dur dans ce périmètre (BagCard/MapView popups/modales restent
  non traduits, gap préexistant hors périmètre PWA).

**Composants PWA (nouveaux, Phase 11)**
- `src/components/BottomNav.jsx` — nav basse à 5 onglets (Découvrir/
  Parcourir/Favoris/Profil/Aide), labels via `t()`.
- `src/components/BagCarousel.jsx` — rangée de `BagCard` en défilement
  horizontal (carrousels de l'onglet Découvrir).
- `src/components/NotificationSettings.jsx` — abonnement push + jours de
  rappel ; `src/lib/push.js` (abonnement navigateur), `src/lib/
  dailyReminders.js` (jours choisis), `src/lib/notify.js`
  (`notifyNewBag`, appelle l'Edge Function après publication).

**Composants partagés web + PWA**
- `src/components/BagCard.jsx` — carte sachet. `src/components/
  MapView.jsx` — **vraie carte Leaflet/OpenStreetMap avec clustering**
  (plus une carte simulée), utilisée par le web (toggle Liste/Carte) et
  par l'onglet Parcourir de la PWA. `src/lib/leafletIcon.js` — icônes
  marker (logo commerçant ou initiale) + pastille de regroupement.
  `CookieConsent.jsx`, `CustomerAuth.jsx` (connexion client favoris/avis).
- `src/components/MerchantAuth.jsx` → `MerchantDashboard.jsx` (publier un
  sachet, prix réduit auto), `LegalModal.jsx` (FR/DE), `AdminView.jsx`
  (2FA TOTP) → `MerchantVerification.jsx`, `ReviewForm.jsx`.
- `src/lib/{auth,merchants,bags,reservations,payments,geolocation,favorites,reviews,imageResize,admin}.js` —
  logique métier, chacun avec son rôle précis (voir commentaires en tête
  de fichier).

**Base de données / Edge Functions**
- `db/schema-01-baseline.sql` à `db/schema-13-push-notifications.sql` —
  migrations SQL, une par évolution (voir leur en-tête respectif).
- `supabase/functions/{create-checkout-session,stripe-webhook,
  create-connect-account,send-daily-reminders,notify-new-bag}/index.ts`
  — voir la table de correspondance des noms déployés plus haut.

**PWA / SEO (fichiers statiques)**
- `public/manifest.json`, `public/sw.js`, `public/icon-192.png`,
  `public/icon-512.png`, `public/apple-touch-icon.png`,
  `public/favicon.png`, `public/logo-light.svg` (logo recoloré pour fond
  sombre, footer) — voir section PWA.
- `public/robots.txt`, `public/sitemap.xml`, `public/og-image.png` +
  3 pages SEO statiques par pays (`gaspillage-alimentaire-belgique.html`,
  `-france.html`, `lebensmittelverschwendung-deutschland.html`) — voir
  sections SEO dédiées.
- `design-mockup.html` — maquette autonome ayant servi à valider la
  refonte visuelle avant intégration (données fictives, gardée comme
  référence).

## PWA (2026-12-20) — app installable, même pattern que relief.lu

Demande explicite de l'utilisateur après la refonte visuelle : "après
compactage on s'attaque a la version PWA". Reprend le pattern déjà en place
sur relief.lu (`RELIEF.md`), avec une correction appliquée dès le départ
plutôt qu'après coup (voir plus bas).

- **Icônes** : LastBite n'a qu'un logotype (`public/logo.svg`, le mot
  "Lastbite" en silhouette, 1349×269 — inutilisable tel quel comme icône
  carrée d'app). Un monogramme carré "LB" (Helvetica Neue Bold, honey
  `#E8A33D` sur fond navy `#16232C`, les 2 couleurs de marque) a été dessiné
  en SVG puis rasterisé via `qlmanage -t -s <taille>` (générateur de
  miniatures Quick Look de macOS — aucune dépendance npm/Python
  supplémentaire nécessaire, ni `sharp` ni `rsvg-convert` qui ne sont pas
  installés sur cette machine). Généré en 192px, 512px (réutilisé pour les
  2 purposes `any` et `maskable` du manifest, le monogramme tient largement
  dans la zone de sécurité centrale), 180px (apple-touch-icon) et 32px
  (favicon).
- **`public/manifest.json`** : `start_url`/`scope` en `"./"` et icônes en
  chemin relatif (pas de `%BASE_URL%`) — un manifest résout ses URLs
  relatives à sa propre position, donc ça reste correct quel que soit le
  base path Vite, sans templating nécessaire à cet endroit précis.
- **`public/sw.js`** : porté quasi tel quel de `relief-project/public/sw.js`
  (réseau-prioritaire pour le HTML avec repli cache hors-ligne, cache-first
  pour le reste, bannière de mise à jour jamais silencieuse via
  `SKIP_WAITING` manuel). Pas de handlers `push`/`notificationclick` pour
  l'instant — les notifications push ne sont pas encore construites côté
  LastBite (ça reste dans le backlog Phase 11), les ajouter quand cette
  fonctionnalité arrivera plutôt que du code mort maintenant.
- **Correction appliquée dès le départ (pas un copier-coller du bug de
  relief.lu)** : en lisant `relief-project/.github/workflows/deploy.yml`
  pour m'en inspirer, j'ai trouvé que le remplacement de `__BUILD_ID__`
  dans `sw.js` n'existe QUE dans `native-build.yml` (builds Capacitor),
  jamais dans `deploy.yml` (déploiement web réel) — en clair, sur le vrai
  site relief.lu, le service worker ne change jamais d'un déploiement à
  l'autre, donc rien ne déclenche jamais la bannière de mise à jour pour
  les visiteurs web. Pour LastBite, l'étape `sed -i
  "s/__BUILD_ID__/${{ github.sha }}/" public/sw.js` a été ajoutée
  directement dans `.github/workflows/deploy.yml` (avant `npm run build`),
  donc chaque déploiement web change réellement le SW et déclenche la
  détection de mise à jour. **Ce bug probable sur relief.lu n'a pas encore
  été signalé/corrigé côté relief.lu lui-même** — à vérifier/corriger là-bas
  séparément si confirmé.
- **`src/main.jsx`** : ajout du composant `UpdatePrompt` (même code que
  relief.lu) qui enregistre le SW et affiche une bannière "Mettre à jour"
  quand une nouvelle version est en attente — jamais de rechargement
  silencieux pendant que l'utilisateur est sur l'app.
- **`index.html`** : `<link rel="manifest">`, `apple-touch-icon`, favicon,
  `<meta name="theme-color">` et `viewport-fit=cover` (zones sécurisées
  iOS/encoche) ajoutés dans le `<head>`, en utilisant `%BASE_URL%` (résolu
  par Vite au build, ici en `/`).
- **Vérifié** : `npm run build` ok, `dist/` contient bien
  `manifest.json`/`sw.js`/les icônes ; testé en navigateur
  (`npm run preview`, nouvelle entrée `.claude/launch.json`) — manifest
  chargé et valide, service worker bien actif, aucune erreur console,
  rendu visuel inchangé.

## SEO — fondamentaux techniques (2026-12-22)

LastBite n'avait jusqu'ici aucune base SEO (pas de robots.txt/sitemap, pas
d'Open Graph, pas de données structurées) — l'app est une SPA React pure
qui sert aussi de landing (voir "L'app devient la page racine" plus haut),
donc tout ce qui n'était pas dans le `<head>` statique était invisible à un
crawler qui n'exécute pas le JS.

- **`public/robots.txt`** et **`public/sitemap.xml`** (une seule URL pour
  l'instant, `https://lastbite.eu/` — pas d'autre page à lister tant que
  les pages de contenu par pays n'existent pas, voir "À faire" plus bas).
- **`index.html`** : title et meta description réécrits (plus descriptifs,
  mots-clés "paniers surprise"/"gaspillage alimentaire"/les 3 pays),
  `<link rel="canonical">`, jeu complet Open Graph + Twitter Card (`og:*`,
  `twitter:*`), données structurées `schema.org/Organization` en JSON-LD
  (pas de `sameAs` — aucun profil réseau social confirmé, à ajouter plus
  tard plutôt qu'inventer des liens). Les URLs `og:url`/`og:image` sont en
  absolu (`https://lastbite.eu/...`) — un og:image relatif ne fonctionne
  pas pour un partage externe (Facebook/LinkedIn/etc. ne connaissent pas
  l'origine de la page).
- **`public/og-image.png`** (1200×630, format standard) : généré en SVG
  (dégradé navy de marque + "LastBite" Last en crème/Bite en honey + liste
  des 3 pays) puis rasterisé via `qlmanage -t -s` (même technique que les
  icônes PWA — pas de dépendance ajoutée). Premier essai clippé à droite
  (texte trop large pour le canevas 1200px), corrigé en réduisant
  taille/espacement des lettres avant de regénérer.
- **Pas de balises hreflang** : LastBite bascule fr/de côté client sur une
  seule URL (`lang`/`setLang`, voir `lib/i18n.jsx`) — hreflang n'a de sens
  qu'entre des URLs distinctes par langue, en ajouter ici aurait pointé
  plusieurs balises vers la même URL, ce qui est incorrect/inutile plutôt
  qu'utile.

**Décision prise avec l'utilisateur sur la suite** : la vraie source de
trafic organique, d'après les chiffres réels de relief.lu (une seule page
de contenu dédiée = 32% de tous les clics organiques du site sur 4
semaines), ce sont des **pages de contenu longue traîne par pays** — pas
les fondamentaux techniques ci-dessus, qui ne génèrent aucun trafic par
eux-mêmes (ils lèvent juste des blocages et rendent les partages propres).
**Différence volontaire avec relief.lu** : la page de relief.lu doit une
bonne part de sa performance au fait de nommer littéralement "Too Good To
Go" dans son titre — exactement ce qui est en train de créer un risque de
marque déposée actuellement surveillé côté relief.lu (review juridique en
cours). Pour LastBite, viser le même volume de recherche
("anti-gaspillage alimentaire" + pays) **sans jamais nommer un
concurrent**, dès la première page écrite.

## Google Search Console — vérification (2026-12-23)

Nouvelle propriété ajoutée dans le même compte Google Search Console que
relief.lu (un compte peut gérer plusieurs propriétés indépendantes — pas
besoin d'un compte séparé par domaine). Méthode "Préfixe d'URL" +
vérification par balise HTML (plutôt qu'un enregistrement DNS TXT) :
`<meta name="google-site-verification" content="...">` ajoutée dans
`index.html`, fournie par l'utilisateur depuis Search Console. Une fois
déployé, l'utilisateur clique "Vérifier" côté Search Console, puis soumet
le sitemap (`https://lastbite.eu/sitemap.xml`).

## Audit stratégique SEO + 2 corrections (2026-12-23)

L'utilisateur a demandé un audit honnête ("tout le SEO est bien installé
de manière strategique et efficace ?"), pas juste une confirmation.
Trouvé 4 trous réels malgré des fondamentaux solides :
1. "anti-gaspi" absent du `<head>` de la page d'accueil (probablement le
   terme à plus fort volume — rappel : une seule page relief.lu = 32% du
   trafic organique sur ce type de requête).
2. `index.html` est une SPA : le `<body>` brut est entièrement vide pour
   un crawler qui n'exécute pas le JS (`<div id="root">` + `<script>`
   seulement, aucun `<noscript>`) — les mots-clés qui comptent le plus
   n'existaient que dans le JS côté client.
3. `<head>` 100% français (title/description/`lang="fr"`) alors que le
   marché allemand existe.
4. Aucune page par ville/commerçant (relief.lu en génère via
   `scripts/generate-merchant-pages.mjs`, rien d'équivalent ici).

**Corrigés (1 et 2, accord explicite de l'utilisateur)** — 3 et 4 laissés
ouverts (voir "À faire") :
- `index.html` : title/meta description/og/twitter réécrits pour inclure
  "anti-gaspi" et "invendus" naturellement (pas juste accolés — intégrés
  dans des phrases réelles), JSON-LD `description` aligné pareil.
- Nouveau bloc `<noscript>` dans le `<body>`, juste après `<div
  id="root">` : vrai contenu statique crawlable (h1 + 2 paragraphes,
  "anti-gaspi"/"invendus"/"paniers surprise"/"prix réduit"/"gaspillage
  alimentaire" présents naturellement) + liens internes vers les 3 pages
  de contenu pays. Sert aussi de vrai repli JS désactivé (pas qu'un hack
  SEO) — invisible quand React s'exécute normalement, vérifié à l'écran.

## Pages de contenu SEO par pays — faites (2026-12-22)

3 pages statiques, une par pays (`public/gaspillage-alimentaire-belgique.html`,
`public/gaspillage-alimentaire-france.html`,
`public/lebensmittelverschwendung-deutschland.html`), façon relief.lu mais
**sans jamais nommer un concurrent** (décision prise dans la section SEO
ci-dessus) — chacune cite de vraies statistiques officielles sourcées,
trouvées via recherche web, jamais inventées :
- Belgique : Eurostat (sept. 2025, 146 kg/hab/an vs 130 kg moyenne UE) +
  OVAM (2023, 369 €/ménage/an).
- France : SDES/ministère de la Transition écologique (2024, 56 kg/hab/an,
  3,9 Mt au total, détail par étape de la chaîne).
- Allemagne : BMLEH + Umweltbundesamt (2024, 56,7 kg/hab en ménages, 109
  kg/hab chaîne complète vs 129 kg moyenne UE).

**Premier jet rejeté par l'utilisateur, 2 fois** :
1. "non rendu pas coherent au regard de notre CSS logo et hero" — la 1ère
   version avait recopié tel quel le gabarit tout-sombre autonome de
   relief.lu (police système, petit logo carré + légende, un seul bloc
   navy du haut en bas) sans reprendre la vraie identité visuelle de
   LastBite. Corrigé en réutilisant les vraies valeurs de `src/styles.css`
   dans le `<style>` autonome de chaque page (polices/couleurs chargées en
   dur puisque ce sont des fichiers statiques hors build Vite, pas de JS) :
   police Work Sans (chargée via Google Fonts comme `index.html`), même
   dégradé `.header-block` (crème→navy à 90px) en haut de page, même
   `.eyebrow`, zone de contenu en blanc en dessous du dégradé (comme la
   vraie zone catalogue de l'app, pas tout en sombre comme relief.lu) avec
   cartes de statistiques et bouton pilule aux mêmes valeurs que `.btn`.
2. "je veux que tu reutilise le meme logo" — pour ce 1er correctif, le mot
   "LastBite" avait été reconstitué en texte 2 tons (Last en crème, Bite en
   honey) au lieu du vrai `public/logo.svg`, en supposant à tort qu'il
   serait invisible sur fond navy. En réalité, placé en tout début de
   `.header-block` (comme le vrai `.nav-logo` de l'app), le logo reste dans
   la bande crème du dégradé (les premiers ~90px, avant la bascule vers le
   navy) — donc parfaitement visible, exactement comme sur le vrai site.
   Remplacé par `<img src="logo.svg">` (22px de haut, même taille que
   `.nav-logo img`) dans les 3 pages.

**Bug trouvé et corrigé en testant** : le titre allemand
("Lebensmittelverschwendung") débordait du cadre sur petit écran — un
mot composé allemand ne se coupe jamais tout seul sans `overflow-wrap:
break-word`, ajouté sur la règle `h1` des 3 pages par précaution (pas que
la page allemande, en cas de mot long en français aussi).

- `public/sitemap.xml` mis à jour avec les 3 nouvelles URLs.
- Liens internes réels (`<a>`, pas des boutons) ajoutés dans le footer de
  `App.jsx` vers les 3 pages — aide un crawler à les découvrir sans
  dépendre uniquement du sitemap.
- Vérifié en navigateur (build + `npm run preview`) : rendu correct sur
  les 3 pages, plus de débordement du titre allemand, aucune régression
  visuelle sur le reste du site.

## Footer façon TGTG (2026-12-22)

Demande de l'utilisateur, capture d'écran du vrai footer TGTG à l'appui
(wordmark géant + liens discrets + copyright) : repris aux couleurs et au
dégradé LastBite plutôt que la couleur plate de TGTG. Le footer est sorti
de `.content` (zone blanche) pour devenir sa propre section, réutilisant
telle quelle la classe `.header-block` (même dégradé crème→navy que le
haut de page).

- **`public/logo-light.svg`** : `logo.svg` recoloré pour fond sombre —
  mêmes tracés exacts, seul le remplissage navy (`#16232C`, les lettres
  "Last") devient crème (`#EFE6D3`) ; le honey (`#E8A33D`, "bite") ne
  change pas. Nécessaire car `logo.svg` est invisible sur fond navy
  (c'est fait exprès : il n'est utilisé qu'à l'intérieur de la bande
  claire de `.header-block`, voir le nav de `App.jsx`) — ce footer est
  tout en navy du haut en bas, donc une vraie variante claire est
  indispensable, pas juste un repositionnement.
- **1er essai rejeté deux fois par l'utilisateur** :
  1. "lastbite ne reprend pas la charte logo" — un premier jet avait
     reconstitué "LastBite" en texte Work Sans gras 2 tons (Last crème,
     Bite honey) au lieu du vrai logo. Remplacé par `logo-light.svg`
     ci-dessus : mêmes lettrages exacts que partout ailleurs sur le site.
  2. "le lastbite la definition est un peu ecorchée en grand" — une fois
     le vrai logo affiché très grand (`min(92%, 1100px)`, façon TGTG
     plein cadre), le contour polygonal est devenu visible : `logo.svg`
     est dessiné uniquement en segments droits (`L`), aucune courbe de
     Bézier (`C`/`Q`/`A`) — invisible à la taille nav (22px) mais visible
     passé ~650px de large sur les parties rondes des lettres (a, s, b,
     e). Corrigé en réduisant la taille (`min(80%, 620px)`), pas en
     modifiant le tracé du logo lui-même (risque de s'éloigner de la
     vraie charte en tentant de "lisser" le contour).
- **Copyright** : `© {année} LastBite. By RELIEF.LU. Tous droits
  réservés.` (texte exact demandé par l'utilisateur), année calculée via
  `new Date().getFullYear()`.
- **Liens** : anciens boutons-pilules (`.btn.secondary.small`) remplacés
  par de simples liens texte discrets (nouvelle classe `.footer-link`),
  plus proche du vrai footer TGTG que des pilules de la pastille.
- Vérifié en navigateur (mobile et desktop) à chaque étape avant de
  pousser — l'utilisateur a explicitement demandé de ne rien pousser sans
  validation visuelle au préalable (aperçu partagé via Artifact Claude.ai
  à chaque itération, 3 cycles de feedback avant validation finale).

## Vraie carte Leaflet/OpenStreetMap (2026-12-22)

Retour utilisateur : "la carte n'affiche pas les villes ?" — la carte de
l'onglet "Carte" était une fausse carte (positions calculées par
normalisation de `merchants.lat/lng` dans une boîte englobante, projetées
sur un fond statique avec juste des lignes simulant des rues, voir le
commentaire d'origine dans `MapView.jsx`) : aucune vraie géographie,
aucun nom de ville. Remplacée par une vraie carte interactive, même
pattern que relief.lu (recherché dans son code source réel avant de
coder) :

- **`src/lib/leafletIcon.js`** (porté de relief.lu) : config des icônes
  marker par défaut de Leaflet (chemins d'image réimportés, Vite ne les
  résout pas tout seul), `merchantMarkerIcon(logoUrl, businessName)`
  (rond avec photo du commerçant), `userLocationIcon()` (point bleu
  façon Google Maps pour la position de l'utilisateur).
- **`src/components/MapView.jsx`** réécrit avec `react-leaflet`
  (`MapContainer`/`TileLayer`/`Marker`/`Popup`, tuiles OpenStreetMap),
  regroupe les sachets par commerçant (1 marqueur par commerçant, pas par
  sachet), popup avec nom + nombre de paniers + bouton Réserver.
  `InvalidateOnShow`/`RecenterOnChange` portés tels quels (nécessaires
  car react-leaflet n'applique "center"/"zoom" qu'au montage initial, et
  Leaflet ne détecte pas qu'un conteneur caché par le toggle Liste/Carte
  reprend une taille normale).
- **Centre par défaut** : Bruxelles (`[50.85, 4.35]`) plutôt que le
  centre du Luxembourg de relief.lu — pas de centre géographique naturel
  pour un projet BE/FR/DE, Bruxelles est le point le plus central des 3
  marchés visés.
- **Dépendances ajoutées** : `leaflet@1.9.4` + `react-leaflet@4.2.1`
  (mêmes versions que relief.lu, déjà éprouvées en prod).
- **Chargement différé (`lazy`/`Suspense`)** : même leçon déjà apprise
  côté relief.lu (audit Lighthouse) — appliquée dès le départ ici plutôt
  qu'après coup. `MapView` (qui importe Leaflet — CSS + JS + icônes, gros
  poids) n'est chargé qu'à l'ouverture de l'onglet Carte, jamais au
  chargement initial de la page.
- **Pins identifient le commerçant même sans logo** (2e retour
  utilisateur, capture d'écran de relief.lu à l'appui montrant ses vrais
  logos commerçants sur la carte) : repli sur l'initiale du nom du
  commerce (`merchant-marker-fallback`, fond navy-2/texte crème) au lieu
  d'un emoji 🥡 générique partagé par tous les commerçants sans photo —
  cas de tous les commerçants test actuellement. Nom échappé (`escapeHtml`)
  avant insertion dans le HTML du marqueur (vient de `business_name`,
  saisi par le commerçant).
- Vérifié en navigateur : tuiles OpenStreetMap réelles (rues, quartiers,
  noms de ville) chargées correctement, popup fonctionnel, taille du
  bundle principal inchangée (MapView forme son propre chunk séparé,
  ~162 Ko, chargé à la demande).

## Interface PWA installée façon app TGTG (2026-12-22)

Demande explicite de l'utilisateur, captures d'écran de la vraie app TGTG
à l'appui, avec une précision cruciale donnée en cours de route :
**"attention pas le meme que le web"** — cette interface (nav basse,
catégories, carrousels, écran Parcourir) ne doit remplacer QUE
l'expérience PWA installée sur l'écran d'accueil, jamais le site web
classique dans un onglet de navigateur (déjà très travaillé/validé plus
haut dans ce document). D'où l'architecture choisie :

- **`useIsStandalone()`** (dans `App.jsx`) : détecte
  `window.matchMedia("(display-mode: standalone)")` (+ repli
  `navigator.standalone` pour iOS Safari, qui n'expose pas
  `display-mode`). Si `true`, un retour anticipé (`if (isStandalone)
  return (...)`) rend entièrement une autre arborescence JSX — **le
  rendu web existant plus bas dans le fichier n'est ni modifié ni
  touché**, c'est la garantie structurelle que les deux expériences
  restent isolées. Vérifié des deux côtés à chaque étape (capture web
  avant/après identique).
- **Test en local** : `display-mode: standalone` ne peut pas s'émuler
  depuis l'extérieur de la page (pas de hook `matchMedia` exposé aux
  outils de preview) — testé en forçant temporairement `isStandalone =
  useIsStandalone() || true` dans le code, jamais commité tel quel
  (retiré avant chaque commit, vérifié par `grep` avant de pousser).
- **5 onglets** (`BottomNav.jsx`, nouveau) : Découvrir, Parcourir,
  Favoris, Profil, Aide — tous choisis explicitement par l'utilisateur
  (reco initiale : Découvrir/Carte/Favoris/Profil ; "Carte" renommé
  "Parcourir" et "Aide" ajouté sur sa demande).
- **Découvrir** : sélecteur de lieu compact (remplace le gros hero
  marketing dégradé + recherche + bouton localisation — mêmes handlers
  réutilisés, juste une présentation différente), rangée de catégories
  (`PWA_CATEGORIES`, mappées sur `bags.category` déjà en base — Repas ↔
  `restaurant`, Boulangerie ↔ `boulangerie`, Épicerie ↔ `epicerie` ; pas
  de chip pour la catégorie "Autre" existante, reste visible sous "Tout"
  seulement ; "À récupérer maintenant" est un filtre temporel sur
  `pickup_start`/`pickup_end`, pas une vraie catégorie), 2 carrousels
  horizontaux (`BagCarousel.jsx`, nouveau, réutilise `BagCard`) : "Les
  tops à proximité" (triés par distance si position connue) et "À sauver
  avant qu'il ne soit trop tard" (triés par `pickup_end` croissant — un
  vrai signal, pas un badge "Populaire"/"Héros Local" fictif comme TGTG,
  qu'on n'a aucune donnée pour justifier honnêtement).
- **Parcourir** (anciennement "Carte", renommé sur demande explicite) :
  barre de recherche pleine largeur + 3 filtres réels choisis avec
  l'utilisateur parmi ceux de la capture TGTG (Catégorie, À récupérer
  maintenant, Trier [Distance/Ferme bientôt] — **pas** de filtre
  "Régime" : aucune colonne régime alimentaire en base, confirmé avec
  l'utilisateur plutôt que fabriqué) + bascule Carte/Liste via un bouton
  flottant (`.map-list-toggle`), même `MapView`/`BagCard` que partout
  ailleurs. Filtres indépendants de ceux de Découvrir (états séparés,
  `browseCategory`/`browseNowOnly`/`browseSort` vs `activeCategory`) —
  combinables entre eux (ET), pas un choix exclusif.
- **Regroupement des pins (clustering)** : `leaflet.markercluster` +
  `react-leaflet-cluster` (épinglé en `3.1.1`, la dernière version
  compatible React 18/react-leaflet 4 — les versions plus récentes
  exigent React 19). Icônes de regroupement recolorées aux couleurs de
  marque (`clusterIcon()`, `lib/leafletIcon.js`) plutôt que le dégradé
  vert/jaune par défaut. Le paquet `leaflet.markercluster` installé ici
  (v2.0.0) n'a qu'un seul fichier CSS (`MarkerCluster.Default.css`), pas
  de `MarkerCluster.css` séparé comme dans la documentation habituelle —
  piège rencontré au premier build.
- **Favoris/Profil/Aide** : pages dédiées (plus un simple filtre pill ou
  des boutons de nav) — Profil regroupe connexion/déconnexion,
  notifications, accès commerçant/admin et langue (tout ce qui était
  dans l'ancienne nav du haut) ; Aide reprend le texte mission déjà
  existant (`t("mission.title"/"mission.text")`) + contact + liens
  légaux, rien d'inventé.
- **Aperçus Artifact Claude.ai** avant chaque push (comme pour le
  footer) : d'abord une maquette statique simplifiée, puis republiée
  avec le filtre catégorie réellement fonctionnel, puis republiée encore
  avec l'écran Parcourir complet (recherche, filtres, vrai clustering
  Leaflet via CDN) après le retour "les toggle de type de paniers
  arrivent comment ?" — validée avant chaque poussée, conformément à la
  consigne explicite de l'utilisateur.
- **Bouton flottant Carte/Liste corrigé 2 fois après retour utilisateur**
  ("la carte c'est moche utilise un vrai emoji", puis "non c'est moche
  utilise le meme modele que TGTG") : 1er correctif insuffisant (emoji
  `🗺` → `🧭`, le premier n'ayant pas le sélecteur de variation emoji
  U+FE0F et pouvant s'afficher en glyphe texte noir et blanc selon le
  système). 2e correctif, le bon : abandon total des emoji, remplacés
  par les mêmes icônes SVG que le toggle Liste/Carte déjà utilisé
  ailleurs dans l'app (web + `BottomNav.jsx`) — cohérence visuelle avec
  le reste du site plutôt qu'un rendu dépendant de la police système.

## Bandeau "Épuisé ? Recevoir une notification" (onglet Favoris, 2026-12-22)

Demandé sur capture d'écran du vrai onglet Favoris TGTG. **Pas de nouvelle
logique backend** : ce bandeau ne fait qu'ouvrir le réglage push déjà
construit (`NotificationSettings.jsx`, abonnement par commerçant favori +
`notify-new-bag`) — favoriser un commerçant puis activer le push couvre
déjà exactement la promesse "sois prévenu quand ça revient", puisque
`notify-new-bag` notifie tous les favoriteurs dès qu'un commerçant
republie un panier. Choix délibéré de ne pas construire un mécanisme
séparé de "suivi par panier épuisé spécifique" : le modèle de données
actuel n'a pas de notion de "réassort" d'un même panier (un commerçant
republie un nouveau panier, il n'augmente pas le stock d'un ancien), donc
un suivi plus granulaire serait fictif — même principe que le refus
d'inventer des badges "Populaire"/"Héros Local" plus haut dans ce
document.

- Couleurs de marque (dégradé honey très clair, pas le vert/menthe de
  TGTG) plutôt qu'une couleur plate reprise telle quelle.
- Masqué si le navigateur ne supporte pas le push (`isPushSupported()`)
  ou si l'utilisateur y est déjà abonné (`pushSubscribed`, vérifié via
  `getCurrentSubscription()` à l'arrivée sur l'onglet Favoris) — pas de
  bandeau vantant une fonctionnalité déjà active.
- Au clic : ouvre `CustomerAuth` si pas connecté (l'abonnement push est
  lié à `user.id`), sinon `NotificationSettings` directement.
- **Bug trouvé et corrigé avant de pousser** : le nouvel état
  `pushSubscribed` et son `useEffect` avaient été ajoutés tout en haut du
  composant, avant la déclaration de `user` (`const [user, setUser] =
  useState(...)`, plus bas dans le fichier) — `ReferenceError: Cannot
  access 'user' before initialization` en prod (zone morte temporelle
  JS), page blanche. Déplacés après la déclaration de `user`. Détecté
  immédiatement en testant (page blanche + erreur console), avant toute
  mise en ligne.

## FAQ accordéon dans l'onglet Aide (2026-12-22)

Demande explicite : "utilise le même principe que relief plusieurs points
et + pour déployer le texte et – pour replier". Porté de
`relief-project/src/components/HelpFaqModal.jsx` : `<details>`/`<summary>`
natifs (le navigateur gère l'ouverture/fermeture tout seul, pas de JS de
toggle à écrire), `summary::after` avec `content:"+"` recoloré en
`content:"–"` via le sélecteur `details[open]`. CSS adapté au fond clair
de l'onglet Aide (la version relief.lu est sur fond navy dans une
modale) — même structure, couleurs de marque LastBite.

**Contenu demandé à l'identique de relief.lu, pas adapté** : les 5
questions/réponses de `HelpFaqModal.jsx` reprises mot pour mot (juste
"vous" → "tu"), y compris "Puis-je modifier ou annuler ma réservation ?"
dont la réponse affirme qu'on peut "annuler directement depuis son
compte pour obtenir un remboursement intégral". **Signalé explicitement
à l'utilisateur avant d'appliquer** : LastBite n'a aujourd'hui aucune
fonctionnalité d'annulation commandée par le client
(`lib/reservations.js` n'a que `reserveBag`/`getReservation`/
`releaseReservation`, ce dernier appelé uniquement en interne au retour
d'un paiement annulé côté Stripe, jamais par un bouton utilisateur) — ce
texte promet donc une fonctionnalité qui n'existe pas encore. Choix
explicite de l'utilisateur ("Garder le texte tel quel quand même") après
ce signalement, pas un oubli. **Si un client tente de s'en prévaloir et
contacte le support, il faudra soit construire cette annulation
self-service, soit corriger ce texte** — pas fait automatiquement ici,
l'utilisateur a tranché en connaissance de cause.

## Traductions DE manquantes dans toute l'interface PWA (2026-12-22)

Retour utilisateur : "dans tout ce que tu as developpé tu as oublié
toutes les traductions DE" — exact, toute l'interface PWA installée
(nav basse, catégories, carrousels, Parcourir, bandeau Favoris, Profil,
FAQ Aide) avait été codée en français en dur, sans passer par `t()`,
alors que LastBite supporte déjà fr/de (`lib/i18n.jsx`, toggle déjà
présent dans l'onglet Profil).

- **~45 nouvelles clés** ajoutées à `lib/i18n.jsx` (fr + de), préfixées
  `common.*` (partagées), `category.*` (les 4 catégories + "tout"),
  `pwa.*` (spécifique à l'interface PWA) — y compris les 5 Q/R de la FAQ
  en allemand, reprises des traductions déjà existantes de
  `relief-project/src/lib/i18n.jsx` (`faqBot.q1-q5`/`a1-a5` en `de`) :
  même rigueur que pour le texte français (reprendre l'existant déjà
  éprouvé plutôt que retraduire à la main), adapté à LastBite (q1/a4
  avec le nom de marque, "Tüten" gardé — déjà le mot utilisé dans le
  dictionnaire allemand existant de LastBite pour "paniers").
- **`BottomNav.jsx`** : les labels des 5 onglets passaient par une
  constante `TABS` définie au niveau du module (hors composant), donc
  sans accès à `useI18n()`. Transformée en fonction `buildTabs(t)`
  appelée depuis le composant (`const TABS = buildTabs(t)`), seul moyen
  de résoudre les labels dans la bonne langue à chaque rendu.
- **`PWA_CATEGORIES`** (`App.jsx`, même souci — défini hors composant) :
  `label` remplacé par `labelKey`, résolu via `t(c.labelKey)` aux 2
  endroits où le tableau est utilisé (rangée de catégories Découvrir,
  menu déroulant Catégorie de Parcourir).
- Vérifié dans les 2 langues, sur les 5 onglets (bascule FR/DE depuis
  Profil) : nav basse, sélecteur de lieu, catégories, carrousels, filtres
  Parcourir, bouton Carte/Liste, bandeau Favoris, Profil, FAQ Aide —
  tout bascule correctement.

**Périmètre non couvert, à faire si demandé** : `BagCard.jsx` et les
popups de `MapView.jsx` (ex. "Pas de paniers", "disponible(s)", "Part
vite", "Récupérer :") restent en français en dur — un gap préexistant,
partagé entre le web et la PWA, pas introduit par le chantier PWA
d'aujourd'hui. Idem pour les modales `NotificationSettings.jsx`/
`CustomerAuth.jsx`/`MerchantAuth.jsx`/`AdminView.jsx` et les textes de
réservation/paiement (`Réserver "..."`, `Payer`, `Réservation
confirmée`, etc.), identiques dans les 2 interfaces. Pas traité ici —
périmètre du jour limité à ce qui a été construit pour la PWA
(nav/catégories/carrousels/Parcourir/Favoris/Profil/Aide).

## Bouton Carte/Liste difficilement accessible (2026-12-22)

Retour utilisateur : "le bouton flottant carte/liste dans parcourir ne se
comporte pas bien difficilement accessible". Cause réelle : `.map-list-
toggle` était en `position: absolute` ancré à `.browse-body`/la carte
elle-même, dont la hauteur (`calc(100vh - 330px)`) est peu fiable sur
mobile (barre d'adresse du navigateur qui se rétracte/réapparaît au
scroll, filtres qui passent sur 2 lignes selon la largeur d'écran) — le
bouton pouvait donc se retrouver sous le pli de l'écran, et pour
l'atteindre il aurait fallu faire défiler une zone où le geste tactile
est capté par Leaflet (déplacement de la carte) plutôt que par la page.

Corrigé en `position: fixed` (ancré à l'écran, pas à la carte) :
`bottom: calc(78px + env(safe-area-inset-bottom))` pour rester
constamment juste au-dessus de la nav basse, quel que soit le contenu
au-dessus ou la hauteur réelle du viewport mobile. Vérifié : reste
visible et cliquable en vue carte et en vue liste, y compris après avoir
fait défiler la liste.

**2e retour utilisateur sur le même bouton** : "en position liste ok mais
en position carte il glisse sous la carte" — `position:fixed` ne suffisait
pas, encore fallait-il un `z-index` assez haut. Leaflet pose ses propres
contrôles internes (`.leaflet-top`/`.leaflet-bottom`, boutons de zoom,
popups) jusqu'à `z-index: 1000` (voir `leaflet.css`), bien au-dessus du
`31` posé initialement. Corrigé : `.map-list-toggle` et `.bottom-nav`
passés à `z-index: 1500` (au-dessus de Leaflet), et par cohérence les
superpositions de modales (`.overlay`, `.cookie-overlay`, qui étaient à
50/100) remontées à `2000` pour qu'une modale reste toujours au-dessus de
la nav basse elle-même. Vérifié : bouton au-dessus de la carte (confirmé
par `elementFromPoint`, pas juste visuellement), modale "Se connecter"
toujours au-dessus de la nav basse en arrière-plan.

## Photos pour les icônes catégories (2026-12-22)

Demande utilisateur, 3 allers-retours avant d'arriver à la bonne
interprétation : "reproduis les mêmes emoji" → j'ai cherché à tort de
vraies photos tout de suite → "je ne veux pas de photos je veux du vrai
icones/emotj" (j'ai compris : rester sur des emoji/icônes) → clarifié
définitivement : "je veux les même que sur le screenshot", qui montre en
réalité de vraies photos rondes (pas des emoji) pour Repas/Boulangerie/
Épicerie/À récupérer maintenant. Les 2 messages intermédiaires
semblent avoir visé la même chose depuis le départ ; posé une question de
clarification à l'utilisateur avant de reconstruire, qu'il a contournée
en reformulant directement plutôt que d'y répondre.

- 4 photos Pexels trouvées via un Agent de recherche dédié (licence
  gratuite/usage commercial/sans attribution — même source et licence
  que la photo du hero déjà utilisée) : bol équilibré (Repas), croissants
  (Boulangerie), légumes frais (Épicerie), sablier (À récupérer
  maintenant). Hotlink direct `images.pexels.com` (`?auto=compress&cs=
  tinysrgb&w=200`), pas d'hébergement local — même choix que la photo du
  hero, pour rester cohérent.
- `PWA_CATEGORIES` : `emoji` remplacé par `photo` (URL), rendu en
  `background-image` + `background-size: cover` sur `.category-chip-icon`
  plutôt qu'en texte. La catégorie "Tout" (pas dans la capture TGTG,
  ajoutée pour pouvoir tout réafficher) garde son emoji 🛍️ — pas de photo
  pertinente pour "toutes catégories confondues".
- **État actif adapté** : l'ancien style (fond honey plein) aurait été
  invisible derrière une photo opaque — remplacé par un anneau
  (`box-shadow`) autour du cercle pour les catégories à photo, gardé en
  fond plein uniquement pour le repli emoji de "Tout" (`[data-emoji-
  fallback]`).
- Seule la rangée de catégories de l'onglet Découvrir est concernée — le
  menu déroulant `<select>` de Parcourir reste en texte (un `<option>`
  HTML natif ne peut pas afficher d'image).

## Retour sur SVG pour les icônes catégories (2026-12-22)

Correction immédiate après la section précédente : "non je t'ai demandé
des SVG et pas des photo c'est moche" — les photos Pexels ont été
retirées, remplacées par de vraies icônes SVG (fourchette/couteau pour
Repas, pain aux lignes de grignage pour Boulangerie, panier pour
Épicerie, horloge pour À récupérer maintenant, sac pour "Tout"), même
style que le reste de l'app (`stroke="currentColor"`, `strokeWidth="2"`,
traits arrondis — identique au bouton Carte/Liste et à la nav basse).
`PWA_CATEGORIES` : `photo` (URL) redevenu `icon` (JSX). État actif :
retour au fond honey plein sur le cercle (plus besoin de l'anneau
`box-shadow`, qui ne servait qu'à contourner le problème des photos
opaques).

## Retour final : vrais emoji pour les icônes catégories (2026-12-22)

3e et dernier aller-retour sur ce même élément : "c'est pire qu'avant met
de vrai emojti comme on les trouve sur les reseaux sociaux" — les icônes
SVG (section précédente) sont retirées, retour aux emoji Unicode natifs
(rendu couleur de la plateforme) : 🛍️ Tout, 🍽️ Repas, 🥐 Boulangerie, 🥬
Épicerie, ⏳️ À récupérer maintenant (sélecteur de variation U+FE0F
ajouté explicitement sur ce dernier par précaution, même bug que 🗺 plus
haut dans ce document). `PWA_CATEGORIES` : `icon` (JSX) redevenu `emoji`
(chaîne). CSS : centrage par `font-size` plutôt que `color`/stroke.

**Résumé des 3 versions essayées pour ce seul élément** (photos → SVG →
emoji), pour éviter de reboucler dessus à l'avenir : l'utilisateur veut
de vrais emoji Unicode nativement rendus par la plateforme, pas des
photos ni des icônes vectorielles dessinées à la main — contrairement au
bouton Carte/Liste de l'onglet Parcourir, où c'est l'inverse (SVG
explicitement préféré aux emoji, voir plus haut). Les deux préférences
sont contextuelles à l'élément, pas une règle générale sur tout
l'habillage de l'app.

## Ajustements catégories : emoji Repas + affichage conditionnel (2026-12-22)

Deux retours distincts sur les catégories de l'onglet Découvrir :

1. **"repas ne ressemble pas a celui de TGTG"** — 🍽️ (couverts) remplacé
   par 🥗 (bol de salade), plus proche de la vraie photo TGTG (bol
   équilibré) que l'icône générique "couverts".
2. **"ils ne devraient apparaitre que si le commercant a selectionné la
   categorie"** — les chips de catégorie (Découvrir et le menu déroulant
   de Parcourir) ne s'affichent désormais que s'il existe réellement au
   moins un sachet publié dans cette catégorie (nouveau
   `availablePwaCategories`, calculé à partir de `sortedBags`) — pour
   "now", s'il existe un sachet récupérable à l'instant précis. Plus de
   chip menant systématiquement à "aucun résultat". "Tout" reste toujours
   affiché (reset, toujours pertinent).

**Piste explorée puis explicitement refusée** : question posée sur un
3e sujet (faire en sorte qu'un clic sur une catégorie ouvre l'onglet
Parcourir pré-filtré, façon "page dédiée", plutôt que de filtrer sur
place les 2 carrousels de Découvrir) — l'utilisateur a répondu "non ne
touche a rien d'autre change seulement l emotjt" : **non implémenté**,
le clic sur une catégorie continue de filtrer sur place comme avant.

## Précision : catégorie visible seulement si panier actif (2026-12-22)

Correctif immédiat sur la section précédente : "mais n'apparait que la
categorie bien existante avec paniers actifs" — `availablePwaCategories`
vérifiait l'existence d'un sachet dans la catégorie parmi `sortedBags`,
qui inclut aussi les sachets **épuisés** (`status IN ("active",
"sold_out")`, voir `loadBags()`). Une catégorie n'ayant plus que des
sachets épuisés apparaissait donc quand même. Ajouté `!b.soldOut` au
filtre (champ déjà calculé dans `sortedBags`) — une catégorie ne
s'affiche désormais que s'il existe au moins un sachet réellement
disponible (pas juste publié un jour, même épuisé depuis).

## Filtre "Catégorie" détaillé façon TGTG, Parcourir (2026-12-22)

L'utilisateur a partagé 2 captures d'écran de la vraie modale "Catégorie"
de TGTG (groupes + pastilles avec photo en cercle, "Effacer les filtres"
/ "Appliquer" en bas). Question posée via AskUserQuestion sur le niveau
de fidélité à reproduire (style seulement, avec nos 3-4 catégories
existantes / style + vraie hiérarchie de sous-catégories détaillées,
avec le risque explicitement signalé qu'aucune donnée réelle n'existe à
ce niveau de détail) — réponse : **"La même chose + sous-catégories
détaillées"**, en connaissance du compromis data.

Implémenté avec de vraies données plutôt que des libellés fictifs :

- **`db/schema-14-bag-subcategory.sql`** (à exécuter par l'utilisateur) :
  `alter table bags add column if not exists subcategory text`. Pas de
  contrainte CHECK — la liste de valeurs valides vit uniquement dans
  `src/lib/subcategories.js` (`SUBCATEGORY_GROUPS`), pour pouvoir
  l'étoffer sans migration.
- **`src/lib/subcategories.js`** (nouveau) : 4 groupes (Plats préparés /
  Boulangerie / Épicerie / Snacks & occasions), chacun rattaché à une des
  catégories principales existantes (`restaurant`/`boulangerie`/
  `epicerie`/`autre`), ~22 sous-catégories au total, émoji réels (pas de
  photos — cohérent avec le retour déjà établi sur les icônes de
  catégorie). Chaque item porte `labelFr` (tableau de bord commerçant,
  pas encore i18n) et `labelKey` (PWA cliente, fr/de via `i18n.jsx`).
- **`MerchantDashboard.jsx`** : nouveau `<select>` "Sous-catégorie
  (optionnel)" sous le `<select>` Catégorie existant, n'apparaît que si
  la catégorie choisie a des sous-catégories ; se réinitialise si la
  catégorie change. Champ optionnel — un commerçant peut publier sans en
  choisir une.
- **`src/lib/bags.js`** : `createBag()` accepte et insère `subcategory`
  (`null` si non renseigné).
- **`src/App.jsx`** (onglet Parcourir) : le `<select>` "Catégorie" est
  remplacé par un bouton ouvrant une modale plein écran (sheet depuis le
  bas) listant les groupes/pastilles disponibles. **Même règle que pour
  les catégories principales de Découvrir** : un groupe ou une pastille
  n'apparaît que s'il existe réellement un sachet actif et non épuisé
  dans cette sous-catégorie (`availableSubcategoryGroups`, filtré sur
  `sortedBags`) — jamais la taxonomie complète si elle est vide. Sélection
  simple (clic = sélectionne, re-clic = désélectionne), "Effacer les
  filtres" grisé si rien à effacer, "Appliquer" ferme la modale ; le
  filtre remplace l'ancien `browseCategory` (par catégorie large) par
  `browseSubcategory` (par sous-catégorie précise) dans `browseBags`.
- **i18n fr/de** : `common.clearFilters`/`common.apply` + les ~26 clés
  `subcat.group.*`/`subcat.*` (groupes et items), toutes doublées fr/de.
- **CSS** : `.category-filter-btn`, `.category-modal-overlay/-header/
  -body/-footer`, `.category-pill-option` (+ `.active`) — pattern sheet
  identique à `.cookie-overlay` (glisse depuis le bas), z-index 2000
  comme les autres modales.

Testé en forçant temporairement `isStandalone` et
`availableSubcategoryGroups` (retirés avant commit, voir pattern habituel) :
modale, scroll, sélection/désélection de pastille, Effacer/Appliquer,
et traduction DE (bouton "DE" du Profil) tous vérifiés visuellement
avant push. Avec les vraies données en base (aucun sachet n'a encore de
`subcategory` tant que l'utilisateur n'a pas exécuté le SQL et republié
via le tableau de bord), la modale affichera "Aucun sachet disponible
pour l'instant." jusqu'à la première publication avec sous-catégorie —
comportement attendu, pas un bug.

## 2 bugs signalés après la publication d'un vrai panier (2026-12-22)

1. **"impossible de revenir à l'ecran d'accueil lorsque je publie sur la
   PWA"** — le header "← Retour" de l'espace commerçant/admin (`.nav`,
   rendu à `view === "merchant" || "admin"`, **avant** la branche
   `isStandalone`, donc partagé web+PWA) n'avait aucun padding adapté à
   la zone sûre du haut. `index.html`/`app.html` déclarent
   `viewport-fit=cover`, donc en PWA installée sur un appareil à
   encoche/barre de statut, le contenu passe dessous par défaut — sans
   `env(safe-area-inset-top)`, le bouton "← Retour" se retrouvait sous la
   barre de statut, intouchable. Corrigé sur `.nav` (padding-top calculé)
   et, par cohérence (même défaut latent, pas encore signalé), sur
   `.pwa-topbar` — valeur 0px en navigateur classique, donc aucun effet
   sur le site web.
2. **"la sous categorie n'a pas fonctionné pour le panier publié"** —
   vérifié en base (requête anon key) : le panier publié avait bien
   `subcategory: "pain"` enregistré, l'écriture fonctionnait. Le bug
   était en lecture : `loadBags()` (`App.jsx`) sélectionne une liste de
   colonnes explicite plutôt que `select("*")`, et cette liste
   n'incluait pas `subcategory` — la valeur n'était donc jamais
   rapatriée côté client, et `availableSubcategoryGroups` ne pouvait
   jamais la trouver. Ajouté `subcategory` à la liste de colonnes.
   Revérifié avec le vrai panier existant ("Pain") : apparaît
   correctement dans la modale Catégorie de Parcourir.

## Bannière "Mettre à jour" invisible depuis l'ajout de la nav basse (2026-12-22)

Suite au bug "effacer filtre non fonctionnel" (qui ne reproduisait pas en
local avec le code à jour), l'utilisateur a précisé : **"les popup mise a
jour ne viennent plus depuis quelques deploiements"** — ce qui explique
tout : il testait probablement une version du code antérieure (JS mis en
cache par le service worker, jamais rafraîchi faute de voir la bannière).

Cause racine trouvée dans `main.jsx` (`UpdatePrompt`) : la bannière
"Une mise à jour est disponible" est en `position: fixed; bottom: 20px`
avec `zIndex: 70` — codée **avant** l'existence de la nav basse PWA
(`.bottom-nav`, z-index 1500, fond opaque). Depuis l'ajout de cette nav
(chantier PWA de cette session), la bannière continue de s'afficher et de
fonctionner (la logique de détection de mise à jour n'a jamais été
cassée), mais elle est rendue **sous** la nav — invisible à l'écran,
recouverte. D'où "depuis quelques déploiements" : exactement depuis que
la nav basse existe.

Corrigé : `bottom: calc(90px + env(safe-area-inset-bottom, 0px))` (passe
au-dessus de la nav + zone sûre, comme `.map-list-toggle`) et
`zIndex: 1600` (au-dessus des 1500 de la nav). Vérifié visuellement en
forçant temporairement `waitingWorker` à vrai (retiré avant commit) : la
bannière apparaît maintenant bien au-dessus de la nav, boutons
"Mettre à jour"/"✕" accessibles.

**Conséquence pratique pour l'utilisateur** : il est possible qu'il
tourne encore sur une version ancienne du code sur son appareil (la
bannière de mise à jour étant invisible depuis plusieurs déploiements,
il n'a jamais pu cliquer dessus). Après ce correctif, fermer et rouvrir
complètement l'app PWA une fois pour laisser le tout premier service
worker mis à jour prendre le relais, puis la bannière redeviendra
visible pour tous les déploiements suivants.

## Refonte BagCard (web + PWA) façon TGTG (2026-12-23)

L'utilisateur a partagé la vraie grille catalogue web de TGTG (3 colonnes,
cartes "Pas de paniers"/"Épuisé" en couleur ou grisées) et a explicitement
demandé le **même design app et web** — `BagCard.jsx` est partagé entre
les deux (grille catalogue web + carrousels/Parcourir/Favoris PWA), donc
un seul changement profite aux deux contextes :

- **Ligne méta fusionnée** : les 2 lignes séparées (🕐 horaire, 📍 adresse
  complète + distance) deviennent une seule ligne texte
  `{"À récupérer aujourd'hui"|"À récupérer demain"|"Retrait"} HH:MM–HH:MM
  · X km`, sans icônes, sans adresse complète (juste la distance) — exact
  copier du pattern déjà validé par l'utilisateur sur **relief.lu**
  (`BagCard.jsx`/`.meta`, vérifié en lecture seule, aucune modification
  faite sur ce repo comme demandé explicitement — "ne touche pas a
  relief").
- **Grisage "Épuisé" corrigé** : `.card.is-sold-out { opacity: 0.6 }`
  (toute la carte, texte compris) supprimé. Sur le screenshot TGTG fourni,
  seule la PHOTO est en niveaux de gris — le texte (nom, prix) reste
  parfaitement lisible. Ne reste que `.card.is-sold-out .thumb {
  filter: grayscale(0.85) }`, déjà en place.
- **Texte du badge** : "Pas de paniers" → **"Épuisé"**, cohérent avec le
  mot utilisé sur le vrai screenshot TGTG pour un panier individuellement
  épuisé (par opposition à "Pas de paniers" chez TGTG, qui désigne en
  réalité un commerçant sans AUCUN panier publié — concept qu'on n'a pas
  dans notre modèle, donc pas reproduit).
- Supprimé le code mort : `CATEGORY_LABEL` (plus utilisé, la ligne
  catégorie au-dessus du titre a disparu avec la fusion de la ligne méta),
  `.category-label`/`.meta-row`/`.today-badge` (CSS plus référencées).

Fonctionnalité vérifiée inchangée après coup (process de réservation
réel, pas juste visuel) : clic "Réserver" ouvre bien la vraie modale de
paiement, cœur favoris toujours fonctionnel, distance réelle testée en
sélectionnant "Paris" comme lieu (0.0 km affiché correctement, fusionné
dans la ligne méta). Testé sur la grille web ET le carrousel PWA
Découvrir (même composant `BagCard`, même rendu cohérent dans les 2).

## Échec de déploiement GitHub Actions après la refonte BagCard (2026-12-23)

L'utilisateur a signalé "un bug" en partageant un screenshot montrant
encore l'ANCIEN design de carte (badge catégorie vert, lignes séparées
avec icônes 🕐/📍 + adresse complète) — alors que `6acddaf` (refonte
BagCard) était déjà poussé. Vérifié via `gh run list` : le déploiement
GitHub Actions de ce commit avait **échoué**, pas un bug de code — le
job `deploy` (build + `npm run build` + upload de l'artefact) avait
entièrement réussi, seule l'étape finale `actions/deploy-pages@v4` avait
échoué avec "Fetching artifact metadata failed. Is githubstatus.com
reporting issues..." — un incident transitoire côté infra GitHub Pages,
confirmé par le message d'erreur lui-même.

Un premier `gh run rerun --failed` a ré-échoué différemment ("Multiple
artifacts named github-pages... Artifact count is 2") : le rerun relance
le job ENTIER (build+deploy ne sont pas 2 jobs séparés dans
`deploy.yml`, juste un seul `deploy`), donc le build a re-uploadé un 2e
artefact du même nom dans le même run, que `deploy-pages` ne peut plus
distinguer. Fix : `gh workflow run "Deploy to GitHub Pages" --ref main`
(déclenchement `workflow_dispatch`, déjà présent dans le workflow) pour
démarrer un run entièrement neuf plutôt qu'un rerun — artefact unique,
déploiement réussi, contenu vérifié en ligne (`curl -I` sur lastbite.eu,
`last-modified` daté de ce déploiement).

**À retenir pour la prochaine fois qu'un déploiement échoue** : ne pas
`gh run rerun --failed` sur ce workflow (job unique build+deploy, cause
le conflit d'artefact ci-dessus) — toujours repartir d'un run neuf via
`gh workflow run "Deploy to GitHub Pages" --ref main`.

## Bug métier : panier "Clôturé" affiché comme disponible/réservable (2026-12-23)

Retour utilisateur : **"je vois clôturé mais un disponible et réserver la
logique metier n'y est pas !"** — un sachet dont le créneau de retrait
(`pickup_end`) était déjà passé restait affiché "1 disponible" avec un
bouton "Réserver" actif, alors que le compte à rebours (`useCountdown`,
calculé indépendamment côté client) affichait déjà "Clôturé" juste
à côté. Pire : **rien n'empêchait réellement la réservation** (et le
paiement Stripe) d'un panier qu'il est pourtant déjà impossible d'aller
récupérer — `reserve_bag()` (base) ne vérifiait que le stock
(`quantity_left`), jamais `pickup_end`.

Corrigé aux deux niveaux (consultation en lecture seule de relief.lu —
"ne touche pas a relief" respecté — qui gère ça différemment via un
filtre de requête `pickup_end > now()`, inadapté tel quel ici car
LastBite charge active+sold_out en une seule requête pour les
carrousels "Ils ont eu du succès"/Favoris) :

- **`db/schema-15-reserve-bag-pickup-window.sql`** (à exécuter par
  l'utilisateur) : `reserve_bag()` rejette désormais toute réservation
  dont `pickup_end < now()`, avant même de vérifier le stock — le vrai
  garde-fou, qui protège aussi contre un appel RPC direct (pas juste
  l'UI).
- **`App.jsx`** (`sortedBags`) : `soldOut` inclut désormais
  `new Date(b.pickup_end).getTime() <= now`, en plus de
  `status === "sold_out"`/`quantity_left <= 0` — un panier au créneau
  dépassé est maintenant traité partout (badge, grisage photo, bouton
  désactivé) exactement comme un panier épuisé, sans afficher
  "Clôturé" en même temps qu'un badge "disponible" contradictoire
  (`BagCard.jsx` n'affiche le compte à rebours que si `!soldOut`).

Vérifié visuellement avec un vrai panier au créneau dépassé déjà en
base : affiche maintenant "Épuisé" + photo grisée + bouton désactivé,
plus de contradiction.

## Audit complet "disponibilité/réservation" suite à 2 bugs liés (2026-12-23)

Après le bug "Clôturé + disponible + Réserver" (voir section précédente),
retour utilisateur **"il y a tjts un probleme ... il affiche 4 paniers
qui peuvent etre réservé"** sur le toggle Carte de Parcourir, puis
**"je t'ai dis de vérifier tous les logiques metiers"** — passage en revue
de TOUS les endroits touchant à `soldOut`/`quantity_left`/`pickup_end`/
`status` dans tout `src/` plutôt que de corriger au coup par coup :

1. **`MapView.jsx` (vrai bug, le même que celui signalé)** : contrairement
   à `BagCard.jsx`, ce composant ignorait complètement `bag.soldOut` —
   il groupait TOUS les paniers reçus par commerçant et affichait un pin
   + popup "X panier(s) disponible(s)" + bouton "Réserver" actif, y
   compris pour des commerçants dont tous les paniers étaient épuisés ou
   au créneau dépassé. Utilisé à la fois par la carte web classique
   (`catalogView === "map"`) et par Parcourir en PWA (`browseView ===
   "map"`) — un seul fix profite aux deux. Corrigé : les paniers passés à
   `MapView` sont filtrés sur `!bag.soldOut` avant le regroupement par
   commerçant. Vérifié : avec les données actuelles (tous les paniers en
   base sont épuisés ou expirés), la carte affiche maintenant "Aucune
   position disponible" au lieu des 4 pins réservables à tort.
2. **`BagCard.jsx` (durcissement défensif, pas un bug actif)** : le repli
   `bag.soldOut ?? (...)` n'incluait pas le créneau dépassé. Jamais
   déclenché en pratique (tous les appels de `<BagCard>` passent par
   `sortedBags`, qui pré-calcule déjà `soldOut` correctement), mais
   corrigé pour que ce repli applique la même règle si jamais utilisé un
   jour avec un bag "brut".
3. **`MerchantDashboard.jsx` (gap de clarté commerçant, pas de risque
   client)** : "Mes sachets" affichait "En vente" pour un panier
   `status === "active"` même si son créneau était déjà passé depuis des
   jours — le label `STATUS_LABEL.expired` existait déjà (et son style
   CSS `.chip-expired` aussi) mais n'était jamais atteint, faute de tâche
   planifiée changeant réellement `status` en base (contrairement à
   relief.lu, qui a `expire_unsold_bags()` en cron). Corrigé par un
   `effectiveStatus` calculé à l'affichage (jamais écrit en base) :
   "active" + créneau passé → affiché "Expiré". Le bouton "Annuler" reste
   basé sur le vrai `bag.status`, pas sur l'affichage.
4. **Vérifié sans anomalie** : `AdminView.jsx`, `lib/notify.js`,
   `send-daily-reminders`/`notify-new-bag` (aucune référence à
   quantity_left/pickup_end/status), `BagCarousel.jsx` (simple wrapper
   autour de `BagCard`, hérite du fix), `favoriteBags`/`pwaBags`/
   `topsAProximite`/`aSauverBientot` (tous dérivés de `sortedBags`, donc
   déjà corrects), `openReserve`/`handleReserve` (aucun chemin UI ne peut
   plus atteindre un bag soldOut après les fixes 1-2 ; `reserve_bag()`
   reste le vrai garde-fou final côté serveur, schema-15).

## Waitlist "pas encore dans ma ville" (2026-12-23)

Nouvelle fonctionnalité demandée ("on va attaquer la waitlist"), scope
confirmé via AskUserQuestion : déclencheur = aucun commerçant **vérifié**
à moins de 25 km du lieu sélectionné (pas juste "aucun panier affiché",
qui aurait confondu absence de couverture et simple creux d'offre
temporaire) ; affichée web **et** PWA Découvrir d'emblée.

- **`db/schema-16-waitlist.sql`** (à exécuter par l'utilisateur) : table
  `waitlist_signups` (email, city_query, lat, lng), policy insert seule
  pour `anon, authenticated` — pas de lecture côté client, consultation
  manuelle via le dashboard Supabase pour l'instant (pas d'envoi d'email
  automatique en place).
- **`src/lib/waitlist.js`** (nouveau) : `joinWaitlist()`.
- **`src/lib/merchants.js`** : `loadVerifiedMerchantLocations()` — lit
  `lat/lng` des commerçants `verified = true` (policy "anyone can read
  basic merchant info" déjà publique depuis schema-01, aucune nouvelle
  policy nécessaire côté `merchants`).
- **`src/components/WaitlistBanner.jsx`** (nouveau) : formulaire email +
  état succès/erreur, partagé web + PWA.
- **`App.jsx`** : nouvel état `merchantLocations` (chargé une fois au
  montage, en parallèle de `loadBags()`), `isCovered` (= pas de lieu
  sélectionné, OU positions pas encore chargées, OU un commerçant vérifié
  à ≤25 km) — volontairement "couvert" par défaut tant que la vraie
  réponse n'est pas connue, pour ne jamais afficher la waitlist à tort le
  temps d'un aller-retour réseau. Bannière insérée dans le catalogue web
  (remplace le panneau "Pourquoi LastBite ?" quand non couvert, sinon
  comportement inchangé) et en tête de l'onglet Découvrir PWA (au-dessus
  des catégories/carrousels, qui restent affichés en dessous — paniers
  du réseau entier toujours visibles, honnête sur ce qui existe ailleurs).
- i18n fr/de complètes (`waitlist.*`).

Testé avec les vraies données de prod (anon key) : un seul commerçant est
aujourd'hui `verified = true` (Carrefour Express, Agde) — tous les autres
sont des comptes test non vérifiés. Confirmé en direct : "Lyon" (aucun
commerçant vérifié à proximité) affiche la waitlist, "Agde" (1.2 km du
commerçant vérifié) ne l'affiche pas, web et PWA. Soumission réelle testée
(échoue avec 404 tant que le SQL n'est pas exécuté — attendu, confirme
que le reste du flux est correct).

## Splash de chargement PWA — ballon 3D qui tourne (2026-12-23)

Demande utilisateur, affinée au fil de plusieurs allers-retours : "icone LB
qui tourne a 360" → "en 3D" → "comme une sphère" → "non ce n'est pas
exactement cela" → "elle doit former un ballon, qui tourne comme la terre
en 3D". Remplace l'écran "Chargement…" (texte simple) affiché pendant que
`loadBags()` répond, **uniquement en PWA installée** (même règle que tout
le chantier : le web classique garde le texte simple).

**Nouveau `src/components/PwaSplash.jsx`** — vrai cylindre 3D CSS (pas un
simple `rotateY` à plat, qui aurait aplati l'icône à 90°/270° façon carte
qui se retourne plutôt qu'une sphère) : l'icône `icon-192.png` est
représentée par N fines tranches verticales (`SLICES = 40`) disposées en
cercle via `rotateY(i × angle) translateZ(rayon)`, `transform-style:
preserve-3d` sur le conteneur qui tourne en boucle (`rotateY` continu).

**2 itérations ratées avant la version actuelle**, retours utilisateur
pris en compte à chaque fois :
1. 1ère version : reflet (conic-gradient) qui balaie une bille immobile,
   PAS de vraie rotation de texture — "non ce n'est pas exactement cela"
   (l'utilisateur voulait que le "LB" bouge vraiment, pas juste un
   reflet).
2. 2e version : texture entière étirée sur toute la circonférence du
   cylindre (toutes les tranches affichaient un fragment du logo) — "le
   lettrage est deforme" (une image carrée étirée sur ~300px de large
   pour ~96px de haut déforme forcément les lettres).
3. **Version actuelle** : le logo n'est mappé QUE sur les tranches de la
   face avant (`FRONT_SLICES`, calculé pour que leur largeur cumulée
   colle à peu près au diamètre réel de l'icône — mapping quasi 1:1, zéro
   étirement notable), le reste du globe reste uni (couleur de fond de
   l'icône) — comme un vrai ballon avec un logo imprimé sur un seul
   panneau, pas un motif déroulé tout autour.

Ombrage statique (`::before`-like `.pwa-splash-shading`, radial-gradient
clair en haut à gauche/sombre en bas à droite + ombre portée) superposé,
ne tourne pas avec le cylindre — donne le volume de balle en permanence.

**Suite — "trop court le timing" / "presque invisible ou alors plus
lent"** : sur une connexion rapide, `loadBags()` répond parfois en
quelques centaines de ms, le ballon disparaissait avant d'avoir pu se
voir tourner. Corrigé par une durée plancher (`splashMinDone`, nouvel
état + `useEffect`/`setTimeout`) : le splash reste affiché au moins
3,6 secondes après le montage, même si les données arrivent plus tôt
(`if (bags === null || (isStandalone && !splashMinDone))`) — la vue PWA
normale ne s'affiche qu'une fois les deux conditions levées. Rotation
ralentie en cohérence (3,2s → 3,6s par tour, `pwa-splash-spin`). Testé en
local avec un délai artificiel de 15s sur le déclenchement du plancher
(retiré avant commit) : ballon net, "LB" bien centré et lisible, rotation
réelle confirmée sur plusieurs captures successives (le logo tourne
jusqu'à quasiment disparaître sur la tranche, comme attendu), transition
propre vers le contenu une fois le délai écoulé.

**Ajustement — durée -1/3 + lettrage translucide** : "reduis d'un tiers la
durée et les lettre doivent etre honey mais en transparence dans le navy".
Durée plancher 3,6s → 2,4s (×2/3), rotation ralentie en cohérence (même
valeur). Lettrage : plutôt que redessiner le texte en CSS, `opacity: 0.5`
appliqué directement aux tranches de face (image entière, fond navy +
lettres honey) — le fond navy de l'icône se fond dans le navy de la page
(aucune différence visible), seules les lettres honey en ressortent
affaiblies vers le navy derrière, exactement l'effet demandé, sans
dupliquer le dessin du logo en CSS pur.

**Correction finale — tracé seul, pas un remplissage** : "non les lettres
sont pleines il faudrait uniquement le tracé des lettres" — l'opacité
réduite (0.5) sur l'icône pleine ne suffisait pas, les lettres restaient
visuellement "remplies". Remplacé par un nouvel asset dédié
`public/splash-lb-outline.svg` ("LB" en `<text>` SVG, `fill="none"`,
`stroke="#e8a33d"`) — fond transparent, laisse le navy de la tranche
apparaître aussi bien derrière qu'à l'intérieur des lettres (contrairement
à l'icône pleine `icon-192.png`, qui reste inchangée pour l'icône d'app/
favicon, seul le splash utilise ce nouveau tracé). Opacité retirée
(plus nécessaire, le contour seul donne déjà l'effet voulu).

**2e réduction de durée** : "encore trop long reduire encore un tiers" —
2,4s → 1,6s (×2/3), rotation ralentie en cohérence (même valeur).

**Double rotation — "tourne ... egalement sur elle meme"** : la simple
rotation verticale (`rotateY`) paraissait trop plate/mécanique, façon
plateau tournant. Ajout d'un conteneur `.pwa-splash-tilt` qui incline
l'axe du globe (~23°, façon axe terrestre) ET fait précesser lentement
cette inclinaison (`rotateZ`, animation séparée `pwa-splash-precess`,
4s) — le globe tourne toujours sur lui-même (`rotateY`, inchangé) mais
autour d'un axe qui n'est plus parfaitement vertical, 2 rotations
simultanées et distinctes plutôt qu'un simple plateau penché.

**Bug "pas mal mais il tourne a l'envers"** : la précession complète
(0→360° en boucle `linear`) faisait passer la sphère par une orientation
où elle semblait inversée à mi-parcours — l'ombrage (`.pwa-splash-
shading`) reste fixe en haut à gauche pendant que la sphère bascule
dessous, ce qui lit comme "à l'envers" plutôt que "penché". Recherche
rapide sur le splash réel de TGTG (juste un logo qui apparaît sur fond
uni, pas de rotation 3D — aucune référence à copier ici). Corrigé en
bornant la précession à un balancement ±12° (`0%,100%: rotateZ(-12deg)`,
`50%: rotateZ(12deg)`, `ease-in-out`) au lieu d'un tour complet — la 2e
rotation reste visible sans jamais retourner le ballon.

**+0,3s** : "rajoute 0,3 secondes" — durée plancher 1,6s → 1,9s.

## Favicon/icônes officielles — vrai "b" mordu du logo (2026-12-23)

Retour utilisateur : "le soucis c'est que le B ne comporte pas la morsure
de la bouchée dans le favicon" — l'ancien favicon/icônes PWA utilisaient
un "LB" générique (police système, majuscules), sans rapport avec le
vrai logo officiel (`public/logo.svg`) dont le "b" minuscule de "bite"
porte une encoche mordue caractéristique.

Plutôt que redessiner une approximation, extraction directe des données
de tracé (`path d="..."`) de `logo.svg` par script Python : repérage des
sous-tracés par boîte englobante (le path navy "Last" et le path honey
"bite" contiennent chacun plusieurs sous-chemins, un par lettre/trou),
isolement du sous-tracé "L" (navy) et des 2 sous-tracés du "b" (honey,
contour + trou intérieur, combinés via `fill-rule="evenodd"` pour garder
le trou), puis rapprochement horizontal du "b" vers le "L" (dans le mot
complet ils sont séparés par "ast") pour former un monogramme compact —
**formes et couleurs strictement identiques à l'original**, seul
l'espacement entre les 2 lettres a été resserré.

**Itérations avant validation** (l'utilisateur suivait chaque rendu) :
1. 1er essai : lettres recréées en Arial bold — rejeté ("non rien a voir
   avec le logo SVG").
2. Vrais tracés extraits, fond navy plein, L en paper (comme
   `logo-light.svg`, pensé pour fond sombre) — rejeté ("le L n'est pas
   blanc normalement" : dans la vraie charte, le L est navy, pas clair).
3. Fond paper plein, L navy, b honey (couleurs d'origine) — rejeté ("le
   fond n'est pas le meme que sur le site web" : le header du site utilise
   un dégradé, pas un aplat).
4. Dégradé reproduit mais avec un palier plat avant la transition — rejeté
   ("pas du tout le meme css" : le vrai dégradé CSS
   (`linear-gradient(to bottom, paper 0, navy 90px, navy 100%)`) transitionne
   en un seul passage continu dès le haut, pas par paliers).
5. Dégradé continu correct, mais lettres décalées vers le haut (pour
   rester dans la zone claire) — rejeté ("lettres pas centrées").
6. Lettres centrées → le L (navy) devenait presque invisible sur la
   portion déjà sombre du dégradé à cette hauteur — point de transition
   reculé à 95% (au lieu de 60%) pour que tout le monogramme centré reste
   dans la zone encore claire. **Version finale validée.**

**Fichiers** : nouvelle source `public/icon-source.svg` (dégradé paper→
navy façon header du site, L navy + b honey avec la vraie morsure,
centrés) ; régénère `favicon.png` (32×32), `apple-touch-icon.png`
(180×180), `icon-192.png` (192×192), `icon-512.png` (512×512) — mêmes
noms de fichiers qu'avant, aucune référence à changer dans `index.html`/
`manifest.json`. Le splash PWA qui tourne (`PwaSplash.jsx`,
`splash-lb-outline.svg`) garde volontairement son propre style distinct
(tracé seul, sans remplissage) — pas concerné par ce changement, pas
demandé.

## Splash PWA aligné sur le nouveau favicon (2026-12-23)

Suite au favicon/icônes officiels (voir section précédente), demande
logique de l'utilisateur : "du coup il faut modifier le splash lors du
lancement de l'app" — le ballon qui tourne utilisait encore un "LB"
générique (texte SVG, majuscules, sans morsure), incohérent avec le
nouveau favicon.

`public/splash-lb-outline.svg` régénéré à partir des mêmes tracés réels
extraits de `logo.svg` (L + b, espacement resserré, voir section
précédente) — mais en **contour seul** (`fill="none"`, `stroke`, pas de
remplissage) pour garder le style déjà validé du splash ("les lettre
doivent etre ... uniquement le tracé des lettres"). Les 2 sous-tracés du
"b" (bordure extérieure mordue + trou intérieur) sont tous deux tracés en
contour plutôt que combinés en `fill-rule="evenodd"` (qui n'aurait aucun
sens sans remplissage) — donne un cercle intérieur + une bordure mordue,
bien lisible. Aucun changement dans `PwaSplash.jsx` : le viewBox du
nouveau SVG a été dimensionné pour rester compatible avec le même
mapping carré (face avant) déjà en place.

Vérifié en local (délai artificiel + isStandalone forcé, retirés avant
commit) : le ballon tourne avec "Lb" en contour honey, morsure bien
visible sur le "b", rendu cohérent avec le favicon.

## Ballon du splash : dégradé + L navy + correction cylindre (2026-12-23)

Suite au nouveau favicon, 2 demandes :
1. "le ballon doit aussi etre degradé et le L en navy" — `splash-lb-outline.svg` : stroke du "L" changé de honey à navy (`#16232C`), le "b" reste honey. `.pwa-splash-slice` (styles.css) : remplace l'aplat `background-color: var(--navy)` par le même dégradé `linear-gradient(to bottom, var(--paper), var(--navy) 90%)` que `.header-block`, posé sur **chaque** tranche. Les tranches de face (logo) superposent le tracé par-dessus ce même dégradé via 2 couches de `background-image` (sans la 2e valeur, la règle par défaut aurait été écrasée plutôt que complétée) — `PwaSplash.jsx` passe de `backgroundPositionX` à `backgroundPosition` à 2 valeurs pour viser indépendamment chaque couche.
2. "c'est un cylindre et plus un ballon ?" — remarque exacte de l'utilisateur en voyant le dégradé : la technique des tranches verticales (`rotateY`+`translateZ`) produit géométriquement un **cylindre** (bords haut/bas plats), pas une vraie sphère — ça passait inaperçu avec un aplat de couleur, mais devenait visible avec un dégradé vertical qui révèle les bords plats. Corrigé en ajoutant `border-radius: 100%; overflow: hidden;` sur `.pwa-splash-stage` : masque la silhouette en cercle, ne laisse voir que la partie ronde — lit à nouveau comme un ballon.

**Point signalé, pas encore traité** : de fines stries verticales restent
visibles sur la surface (jointures entre tranches, plus visibles
maintenant avec le dégradé qu'avec l'ancien aplat) — l'utilisateur a été
prévenu, pas encore tranché s'il faut les atténuer.

## Retour en arrière sur le dégradé du ballon (2026-12-23)

Après "le ballon doit aussi etre degradé et le L en navy", 2 tentatives
successives ont échoué :
1. Dégradé posé directement sur chaque tranche → stries verticales
   ("les stries c'est cata").
2. Base éclaircie (paper) + assombrissement via l'habillage statique
   pour garder le "L" (navy) lisible → "le L a disparu" puis, une fois
   corrigé (base paper + assombrissement réservé au bas), "c'est
   horrible".

Plutôt que continuer à itérer à l'aveugle sur un rendu déjà rejeté 2 fois
de suite, retour à la dernière version stable et déjà validée : aplat
navy sur chaque tranche, "L" et "b" tous les deux en honey (seule la
géométrie des tracés reste la vraie extraction du logo — voir section
précédente). Le masque circulaire (`border-radius: 100%` sur
`.pwa-splash-stage`, qui corrige l'effet cylindre) est conservé — jamais
remis en cause par l'utilisateur. L'idée "ballon dégradé" est abandonnée
pour l'instant, pas retentée sans nouvelle direction de l'utilisateur.

## App native Capacitor — Phase 1 + Phase 2 (Universal/App Links) — code prêt, Team ID Apple en attente (2026-12-25)

Motif d'origine : scanner le QR code d'une fiche panier ouvre toujours
Safari/Chrome, jamais la PWA installée — limite structurelle d'iOS (pas
d'API "déjà installée", Universal Links réservés aux vraies apps
natives). Reprise du chantier explicitement différé le 2026-12-23 ("de
toute façon il va falloir le preparer [...] on y revient plus tard").
Plan complet dans `/Users/mac/.claude/plans/transient-tickling-wombat.md`.
Décidé avec l'utilisateur : les 2 plateformes dès ce jalon, Universal/App
Links inclus tout de suite (pas reporté à un jalon séparé).

### Phase 1 — coquille (pattern relief-project/native/, adapté)

- Nouveau dossier `native/` (`package.json`, `capacitor.config.ts` —
  `appId: "eu.lastbite.app"`, `appName: "LastBite"` —,
  `scripts/sync-web.mjs`, `.gitignore`, `README.md`).
- `apps/pwa/vite.config.js` : `base`/`outDir` conditionnels à
  `CAPACITOR_BUILD=1` (`"./"` + `apps/pwa/dist-native/` au lieu de
  `"/app/"` + `apps/pwa/dist/`) — le build web réel écrit des chemins
  `/app/...` en dur, inutilisables servis depuis la racine de
  `native/www/` par Capacitor.
- `apps/pwa/src/components/InstallPrompt.jsx` : la bannière "Installer"
  se masque aussi quand `window.Capacitor?.isNativePlatform?.()`.

**Vérifié réellement en local, pas juste "ça compile"** : un JDK portable
(Temurin 17, téléchargé sans installation système) + le SDK Android déjà
présent sur cette machine ont permis un vrai `./gradlew assembleDebug` —
**build Gradle complet réussi**, `.apk` produit. C'est allé plus loin que
prévu (la machine n'a ni Xcode complet ni Android Studio configuré,
d'où l'hypothèse initiale "tout se passe en CI").

**Test visuel dans un émulateur — abandonné, limite matérielle confirmée** :
tentative de compléter l'image système Android incomplète de l'émulateur
local (`Pixel_3a_API_33_x86_64`, téléchargement ~1,6 Go) et de le faire
démarrer. Après 10+ minutes l'émulateur n'avait toujours pas fini de
démarrer, swappant lourdement — cause identifiée : **cette machine n'a que
4 Go de RAM** (confirmé via `sysctl`), déjà documentée comme limite connue
dans `relief-project/RELIEF.md`/README natif ("sa RAM (4 Go) est de toute
façon trop limitée"). Émulateur arrêté. Le build Gradle réussi (+ la
vérification de signature ci-dessous) reste la preuve retenue pour cette
machine — un vrai test visuel demandera un téléphone Android ou une
machine avec plus de RAM.

### Phase 2 — Universal Links (iOS) / App Links (Android)

`native/ios/` et `native/android/` sont désormais **committés** (plus
`cap add` à chaque run CI, seulement `cap sync` — voir
`.github/workflows/native-build.yml` mis à jour en conséquence) :
- `native/keystore/lastbite-debug.keystore` : clé de signature Android
  **fixe**, générée via `keytool` (mot de passe `lastbite-debug`, alias
  `lastbite` — un simple secret de debug, pas un secret de production).
  `android/app/build.gradle` la référence explicitement
  (`signingConfigs.debug`) au lieu du `~/.android/debug.keystore` éphémère
  par défaut, qui changerait de SHA-256 à chaque machine/run CI et
  casserait la vérification App Links.
- `android/app/src/main/AndroidManifest.xml` : `intent-filter
  android:autoVerify="true"` sur `https://lastbite.eu/app/*`.
- `public/.well-known/assetlinks.json` : empreinte SHA-256 de la clé
  ci-dessus — **vérifiée contre le vrai `.apk` signé** via `apksigner
  verify --print-certs` (pas seulement recalculée depuis le keystore à
  côté), digests identiques.
- `ios/App/App/App.entitlements` (nouveau) : capacité "Associated
  Domains" (`applinks:lastbite.eu`), référencée dans
  `App.xcodeproj/project.pbxproj` (`CODE_SIGN_ENTITLEMENTS`). Scaffold
  iOS testé en local (`npx cap add ios` fonctionne sans Xcode complet —
  seul `pod install`/`xcodebuild` échouent, attendu).
- `public/.well-known/apple-app-site-association` (nouveau) : `appID`
  avec un `TEAM_ID_A_REMPLACER` en placeholder.
- `apps/pwa/src/PwaRoot.jsx` : écoute `@capacitor/app` `appUrlOpen`
  (gardée par `isNativePlatform()`) + nouvel état `deepLinkTick`, pour que
  les 3 effets à paramètre d'URL existants (`?ref=`, `?paymentMethodsSetup=`,
  `?bag=`) se redéclenchent aussi quand un lien profond arrive pendant que
  l'app tourne déjà (pas seulement au lancement à froid).

**Team ID obtenu et renseigné** (2026-12-25, plus tard dans la même
session) : `developer.apple.com` ne montre le Team ID qu'après inscription
au programme payant (99$/an) — pas de palier gratuit visible sur le site
lui-même, contrairement à ce qui avait été annoncé au départ. Contournement
trouvé : Xcode (même en local, compte Apple ID gratuit = "Personal Team")
écrit le Team ID directement dans tout projet qui lui est confié, sans
dépendre du site web. Chemin suivi sur cette machine, assez accidenté :
- Émulateur Android abandonné (4 Go de RAM insuffisants, confirmé par
  test réel).
- 1er essai d'installation d'Xcode via l'App Store : pas compatible avec
  macOS 12.7.6 (trop ancien pour la dernière version Xcode).
- 2e essai : téléchargement direct d'Xcode 14.2 (compatible macOS 12.5+)
  depuis developer.apple.com/download/all — 2 échecs liés à l'espace
  disque (l'app installée pèse réellement ~13 Go, pas les 13-15 Go
  annoncés au départ avec assez de marge ; a fallu libérer de l'espace
  réel sur la machine — CleanMyMac X déjà installé, cache Chrome,
  vidage de la Corbeille — avant qu'un 3e essai réussisse enfin).
- Compte Apple ID `contact@relief.lu` ajouté dans Xcode → Preferences →
  Accounts : Team "Antonio Relief (Personal Team)" créé automatiquement,
  gratuit. Le Team ID lui-même n'apparaît dans aucun écran de ce panneau
  — trouvé en créant un projet iOS jetable (Signing & Capabilities,
  "Automatically manage signing") et en lisant directement
  `DEVELOPMENT_TEAM` dans le `project.pbxproj` généré : **`M253UU4865`**.
- `public/.well-known/apple-app-site-association` mis à jour avec
  `"appID": "M253UU4865.eu.lastbite.app"` — vérifié présent dans
  `apps/web/dist/.well-known/` après rebuild. Xcode.app (13 Go) et le
  projet test supprimés juste après, pour rendre l'espace disque.

**⚠️ Piège à anticiper si l'utilisateur passe un jour au programme Apple
Developer payant (99$/an)** : une inscription payante peut assigner un
**Team ID différent** à l'organisation (distinct du Personal Team gratuit
utilisé ici) — si ça arrive, revérifier/mettre à jour `apple-app-site-
association` en conséquence, sinon Universal Links cesserait de
fonctionner silencieusement (voir aussi l'avertissement équivalent côté
Android dans `native/README.md`, clé de signature).

**Pas encore fait** : `gh workflow run native-build.yml` n'a pas encore
été déclenché par l'utilisateur sur GitHub — aucun run CI réel, donc pas
de build iOS simulateur ni de 2e confirmation du build Android en dehors
de cette machine. Rien n'a été poussé (`git push`) non plus — en attente
d'un "pousse" explicite. Plus aucun blocage côté code : les 2 phases sont
complètes.

## Dashboard admin — vue d'ensemble, facturation, stats PWA, push marketing (2026-12-26)

L'admin ne faisait jusqu'ici que la vérification commerçant. 4 outils
ajoutés, adaptés de `relief-project` (plan complet dans
`/Users/mac/.claude/plans/transient-tickling-wombat.md`), mais
**simplifiés** : LastBite n'a ni paiement en espèces, ni commission
négociée par commerçant, ni TVA calculée (confirmé par grep sur tout
`db/*.sql`) — la facturation ne fait donc que brut/commission 21%/net,
pas le modèle plus riche de relief.lu.

- **`db/schema-26-admin-platform-stats.sql`** : nouvelle policy `"admin
  can read all reservations"` (email+aal2 en dur, jamais `is_admin()` —
  cette fonction reste volontairement hors RLS, voir
  `schema-10-admin-verification.sql`). `bags`/`merchants` étaient déjà
  lisibles intégralement, aucune policy supplémentaire nécessaire.
- **`packages/shared/lib/reservations.js`** : nouvelle `getAllReservations()`.
- **`apps/web/src/components/AdminStats.jsx`** (nouveau) : vue d'ensemble
  — ventes aujourd'hui/cette semaine/total (compte, brut, net 21%),
  commerçants total/vérifiés/actifs, sachets publiés. Même pattern
  d'agrégation client-side que le panneau "Ventes" de
  `MerchantDashboard.jsx`.
- **`packages/shared/lib/billing.js`** + **`AdminBilling.jsx`** (nouveaux) :
  facturation hebdomadaire par commerçant (semaine précédente
  pré-remplie), export CSV (Blob + `<a download>`). Pas de `paid_at` sur
  `reservations` (ni chez relief.lu ni ici) — `created_at` sert de proxy,
  raccourci assumé.
- **`db/schema-27-pwa-installs.sql`** (table `pwa_installs`, directement
  dans sa forme durcie email+aal2) + **`packages/shared/lib/pwaInstalls.js`**
  (`logPwaInstall`) + **`InstallPrompt.jsx`** (2 points d'appel : détection
  standalone+iOS une fois via `localStorage`, `appinstalled` pour
  Android/desktop) + **`PwaInstallsStats.jsx`** (nouveau, tally côté admin).
- **`supabase/functions/send-marketing-push/index.ts`** (nouveau) +
  **`packages/shared/lib/marketingPush.js`** + **`AdminMarketingPush.jsx`** :
  push à tous les abonnés. **Différence volontaire avec relief.lu** :
  pas de secret séparé (`admin_secret`) — la fonction décode directement
  les claims du vrai token de session admin (email+aal2), plus simple et
  plus cohérent puisque ce bouton vit à l'intérieur d'`AdminView` (déjà
  protégé par le TOTP natif Supabase), contrairement à la page marketing
  de relief.lu qui est une route cachée *en dehors* de son 2FA.
  **3e copie** du bloc VAPID/webpush (déjà dupliqué dans `notify-new-bag`
  et `send-daily-reminders`) — pas factorisé dans ce chantier pour ne pas
  toucher des fonctions déjà en prod sans y être invité ; piste de
  nettoyage à part, pas faite ici.

**`AdminView.jsx`** : les 4 nouveaux composants ajoutés dans l'ordre
`AdminStats` → `AdminBilling` → `PwaInstallsStats` → `AdminMarketingPush`
→ `MerchantVerification` (inchangée).

**Mis à jour (2026-12-26), testé en direct par l'utilisateur, OK** : SQL
(`schema-26`, `schema-27`) exécuté, `send-marketing-push` déployé sous le
nom **`quick-service`** (corrigé dans `marketingPush.js` + table de
correspondance ci-dessus), le tout poussé et vérifié avec le vrai compte
admin (`contact@lastbite.eu`, 2FA).

2 bugs réels trouvés et corrigés après ce premier test :
- **Libellé "Net LastBite" trompeur** (`AdminStats.jsx`/`AdminBilling.jsx`) :
  lu comme "le revenu de LastBite" alors que c'est ce qui revient aux
  commerçants — renommé partout en "Net commerçant(s)", ajout d'une stat
  "Commission LastBite" explicite dans la vue d'ensemble pour qu'aucun
  chiffre ne soit ambigu sur qui reçoit quoi. Commit `38dde8f`.
- **Ligne "Détails" de la facturation invisible** (`AdminBilling.jsx`) :
  le fond de la ligne dépliée utilisait `--paper-dim`, qui est AUSSI la
  couleur de texte de `.page-sub` (celle du contenu de cette même ligne)
  — texte de la même couleur que son fond, donc invisible bien que
  présent dans le DOM. Fond changé pour un gris neutre
  (`rgba(22,35,44,0.04)`). Diagnostiqué et vérifié visuellement en local
  (données de test temporaires, bypass 2FA local uniquement — jamais
  déployé, toujours annulé avant de committer) avant de pousser le vrai
  correctif. Commit `a7c00ee`.

**Push marketing testé en conditions réelles (iPhone PWA)** : 1er essai
"envoyé à 4 personnes" côté serveur mais rien reçu — pas un bug de code
(le Service Worker et la logique VAPID sont identiques à `notify-new-bag`,
déjà fonctionnel). Cause réelle : les notifications étaient désactivées
côté iOS pour la PWA (Réglages iPhone → LastBite → Notifications) —
réglage système séparé de l'abonnement applicatif, piège classique des
PWA iOS. Une fois réactivées, réception confirmée par l'utilisateur. Les
4 outils du dashboard admin sont donc maintenant tous vérifiés en
conditions réelles avec le vrai compte admin.

## Profil client — roue crantée en SVG + stats cliquables façon TGTG (2026-12-26)

Suite à une comparaison directe avec des captures TGTG fournies par
l'utilisateur :
- **Roue crantée** (`PwaApp.jsx`) : l'emoji ⚙️ remplacé par une icône SVG
  trait (`currentColor`, navy) — rendu net et cohérent avec les icônes
  Liste/Carte déjà en SVG côté web, plutôt que l'emoji dépendant de la
  police système.
- **Fond crème harmonisé** : la roue ET les 3 stats (réservations/
  commerces/économisé) utilisent maintenant `var(--paper)` au lieu du
  blanc — confirmé que `--paper` (#efe6d3) existe bien dans le CSS
  (malentendu initial de l'utilisateur).
- **Les 3 stats sont cliquables** (`PwaApp.jsx`, `PwaRoot.jsx`,
  `EconomiesScreen.jsx` nouveau) :
  - Réservations et Commerces ouvrent toutes les deux `ReservationsModal.jsx`
    existant (pas de concept "par commerçant" séparé chez TGTG non plus,
    confirmé par l'utilisateur — "commerces reprends les données commandes").
  - Économisé ouvre un nouvel écran avec navigation mois par mois (‹ Mois
    Année ›, calculée uniquement sur les réservations payées) : paniers
    sauvés, valeur initiale, payé, économies du mois + un total général
    en bas de l'écran — adapté des captures TGTG "Vos commandes"/
    "Économies réalisées".

Tout vérifié visuellement (clics, calculs, navigation entre mois) avec
des données de test temporaires avant de pousser. Commits `52da237`,
`65ba304`, `b6ac802`.

## À faire / points ouverts

- **Ballon du splash PWA — dégradé + "L" navy non résolu** (2026-12-23,
  voir section "Retour en arrière sur le dégradé du ballon") :
  l'utilisateur veut toujours "le L navy et le B honey" + "le ballon
  aussi en degradé comme tout le reste coherent", mais 2 tentatives
  concrètes ont échoué (stries aux jointures, puis — une fois les stries
  réglées via un habillage statique au lieu d'un dégradé par tranche —
  un bug non résolu où le "L" (navy) n'apparaît quasiment jamais au cours
  de la rotation alors que le "b" (honey) s'affiche normalement. Debug
  fait en direct (slices figées/zoomées à la volée, inspection de
  `backgroundPositionX` par tranche, rendu de `splash-lb-outline.svg` en
  isolation) : le fichier SVG lui-même est correct (vérifié standalone,
  "L" bien visible), le calcul `FRONT_SLICES`/`SLICE_WIDTH` est correct
  (vérifié via les valeurs réellement appliquées dans le DOM), mais le
  "L" ne s'affichait toujours pas aux angles de rotation qui auraient dû
  le montrer — cause exacte non identifiée avant l'arrêt de la session
  ("c'est la cata on revient à celui qui fonctionnait on perd son
  temps"). **Revenu à la version stable** (aplat navy, "L"/"b" tous deux
  en honey, masque circulaire conservé) — actuellement en ligne. À
  reprendre avec un œil neuf : prochaine piste à tester en premier,
  vérifier si le souci vient du fait que l'habillage statique
  (`.pwa-splash-shading`, repeint par-dessus TOUTE la sphère) masque
  spécifiquement les tranches où le logo est positionné à un endroit
  différent de ce qui était supposé (peut-être un décalage entre le
  repère angulaire utilisé pour le masque circulaire de `.pwa-splash-
  stage` et celui des tranches elles-mêmes), plutôt que redeviner à
  l'aveugle sans isoler le composant hors du contexte plein de l'app.
- **SEO — 2 points laissés ouverts volontairement** (audit du
  2026-12-23, voir section dédiée) : (1) `<head>` de la page d'accueil
  100% français alors que le marché allemand existe — pas de version
  localisée du title/meta description/`lang` pour un visiteur DE ; (2)
  aucune page statique par ville/commerçant (contrairement à relief.lu,
  `scripts/generate-merchant-pages.mjs`) — vrai levier de longue traîne
  locale, à envisager une fois assez de commerçants réels inscrits pour
  que ça vaille le coup.
- **Tester le process complet des notifications push de bout en bout**
  (activer le push dans `NotificationSettings.jsx`, cocher un jour de
  rappel, mettre un commerçant en favori puis publier un sachet dessus,
  vérifier la réception de la notification navigateur, vérifier le rappel
  via un déclenchement manuel du cron `rapid-worker` depuis le dashboard
  Supabase) — code+SQL+secrets+fonctions+cron tous en place (voir Phase
  11 ci-dessus) mais jamais encore vérifié avec un vrai abonnement
  navigateur. Remis à plus tard explicitement par l'utilisateur
  (2026-12-22) — pas commencé.
- Remplacer la photo Pexels du hero par une vraie photo LastBite dès que
  disponible (voir "Refonte visuelle" ci-dessus).
- **Traductions DE restantes** (gap signalé à l'utilisateur, pas encore
  tranché) : `BagCard.jsx` et les popups de `MapView.jsx` ("Pas de
  paniers", "disponible(s)", "Part vite", "Récupérer :"), les modales
  `NotificationSettings.jsx`/`CustomerAuth.jsx`/`MerchantAuth.jsx`/
  `AdminView.jsx`, et les textes de réservation/paiement ("Réserver...",
  "Payer", "Réservation confirmée") restent en français en dur — gap
  préexistant, partagé web + PWA, pas introduit par le chantier PWA.
- `.env.local` contient la clé anon réelle (gitignored, jamais commité) —
  si ce projet est un jour cloné ailleurs, repartir de `.env.local.example`.
