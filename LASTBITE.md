# LastBite — état du projet

Extension de l'activité de relief.lu (même société) vers la Belgique, la
France et l'Allemagne. Voir `/Users/mac/Downloads/relief-project/RELIEF.md`
pour les leçons générales (JWT fragile, secret maison, bouton Test, etc.) —
ce fichier ne documente que ce qui est spécifique à LastBite.

## Supabase Edge Functions — correspondance des noms

Le dialogue "Create new function" de Supabase assigne un nom aléatoire si le
texte pré-rempli n'est pas effacé avant de taper le vrai nom. Vérifié dès la
création de chaque fonction, pas après coup :

| Dossier local | Nom affiché sur Supabase |
|---|---|
| `create-checkout-session` | `smooth-function` |
| `stripe-webhook` | `clever-api` |
| `create-connect-account` | `bright-service` |

## Infrastructure

- **Repo** : https://github.com/tatucabelgique-create/lastbite-project
- **Domaine** : lastbite.eu (DNS chez LWS, GitHub Pages)
- **Supabase** : projet séparé de relief.lu (`zrafzmrqpxkmgakfwxjy`), plan gratuit
- **Email (Auth + SMTP)** : Resend, domaine `lastbite.eu` vérifié séparément de relief.lu, clé API dédiée (`lastbite-smtp`, accès "Sending access" uniquement)
- **Stripe** : même compte que relief.lu (choix du fondateur), mode test pour l'instant
