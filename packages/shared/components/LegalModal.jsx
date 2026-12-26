import { useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";

// Contenu juridique repris tel quel de relief.lu (même société, même
// fondateur — voir décision du 2026-12-18 : LastBite est une extension de
// relief.lu, pas une entité séparée) — seul le nom de marque affiché change
// ("LASTBITE by RELIEF.LU" au lieu de "relief.lu"). Le nom légal de la
// société, l'adresse et l'hébergement restent identiques, c'est la même
// entité. Pas d'adaptation BE/FR/DE pour l'instant (choix explicite de
// l'utilisateur, malgré la réserve soulevée plus tôt sur les règles de
// consommation/sécurité alimentaire propres à chaque pays).
const BRAND = "LASTBITE by RELIEF.LU";
const CONTACT = "contact@lastbite.eu";
const COMPANY = "RELIEF.LU SARL-S";
const ADDRESS = "2, rue Dr. Elvire Engel, L-8346 Grass, Luxembourg";

const LINKABLE_URLS = {
  "ec.europa.eu/consumers/odr": "https://ec.europa.eu/consumers/odr",
  "securite-alimentaire.public.lu": "https://securite-alimentaire.public.lu/fr/publications/conseils/ddm-mhd-carte.html",
};
const LINK_SPLIT_REGEX = new RegExp(`(${Object.keys(LINKABLE_URLS).map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
function linkify(text) {
  return text.split(LINK_SPLIT_REGEX).map((part, i) =>
    LINKABLE_URLS[part] ? (
      <a key={i} href={LINKABLE_URLS[part]} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      part
    )
  );
}

const CONTENT = {
  fr: {
    mentions: {
      title: "Mentions légales",
      paragraphs: [
        `En vertu de l'article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique, il est précisé aux utilisateurs du site internet ${BRAND} l'identité des différents intervenants dans le cadre de sa réalisation et de son suivi :`,
        `Propriétaire : ${COMPANY} (société en cours de constitution) — Contact : ${CONTACT} — Adresse : ${ADDRESS}.`,
        `Responsable de la publication : ${COMPANY} — Contact : ${CONTACT}.`,
        `Webmaster : ${COMPANY} — Contact : ${CONTACT}.`,
        "Hébergeur : GitHub, Inc. — 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis (GitHub Pages).",
        "Base de données, authentification et stockage : Supabase, Inc.",
        "Paiements en ligne : Stripe Payments Europe, Ltd. — LASTBITE ne stocke aucune donnée de carte bancaire, celles-ci sont traitées exclusivement par Stripe.",
      ],
    },
    confidentialite: {
      title: "Politique de confidentialité",
      paragraphs: [
        `Cette politique explique quelles données personnelles ${BRAND} traite, pourquoi, sur quelle base légale, avec qui elles sont partagées et comment les faire corriger, exporter ou supprimer. Le responsable du traitement est ${COMPANY} (SARL-S en cours de constitution), ${ADDRESS}, contact : ${CONTACT}.`,
        {
          heading: "1. Données que nous collectons",
          text: "Pour tous les utilisateurs : votre email (inscription, compte), le contenu de vos réservations (sachet, quantité, statut de paiement, code de retrait), vos favoris, les avis que vous laissez, et — si vous l'activez — votre position approximative (pour trier par distance) ainsi qu'un identifiant technique d'abonnement aux notifications push. Pour les commerçants, en plus : nom du commerce, adresse et position sur la carte, numéro de téléphone, numéro d'immatriculation le cas échéant, photos et logo publiés, données liées aux ventes réalisées sur la plateforme. Les données de paiement (numéro de carte, etc.) ne transitent jamais par nos serveurs : elles sont saisies et traitées directement par Stripe.",
        },
        {
          heading: "2. Base légale et finalités du traitement",
          text: `Nous traitons ces données parce qu'elles sont nécessaires à l'exécution du contrat qui nous lie à vous (créer et gérer votre compte, traiter vos réservations et paiements, permettre aux commerçants de publier et suivre leurs ventes), sur la base de notre intérêt légitime à faire fonctionner et améliorer ${BRAND} (affichage des favoris et avis, notifications de nouveaux sachets, sécurité et prévention de la fraude), ou, lorsque la loi l'exige, sur la base de votre consentement (notamment pour la géolocalisation et les cookies non essentiels, voir notre politique de cookies).`,
        },
        {
          heading: "3. Avec qui ces données sont partagées",
          text: "Avec les prestataires techniques nécessaires au fonctionnement du service, agissant comme sous-traitants : Supabase (base de données, authentification, stockage des photos), Stripe (traitement des paiements en ligne), les services de notification push de votre navigateur (Google, Mozilla ou Apple selon le cas) pour l'acheminement technique des notifications, ainsi qu'avec OpenStreetMap (fourniture des fonds de carte affichés dans l'application, ce qui implique la transmission de votre adresse IP et de la zone géographique consultée). Nous pouvons également divulguer des données aux autorités compétentes si la loi nous y oblige. Aucune donnée n'est vendue, et aucune n'est utilisée à des fins publicitaires en dehors du consentement donné via le bandeau cookies.",
        },
        {
          heading: "4. Transferts hors Union européenne",
          text: "Certains de nos prestataires (notamment Stripe et GitHub, sociétés basées aux États-Unis) peuvent traiter des données en dehors de l'Union européenne. C'est également le cas, uniquement après votre consentement explicite aux cookies marketing (voir notre politique de cookies), de Google (Google Analytics), Meta (Meta Pixel) et Microsoft (Microsoft Clarity). Dans ces cas, nous nous assurons que le transfert repose sur un mécanisme reconnu par le RGPD (clauses contractuelles types de la Commission européenne ou équivalent).",
        },
        {
          heading: "5. Durée de conservation",
          text: "Vos données sont conservées tant que votre compte est actif. Elles peuvent être conservées plus longtemps lorsqu'une obligation légale nous y contraint (notamment en matière comptable et fiscale pour les données de facturation des commerçants) ou en cas de litige en cours. Vous pouvez demander la suppression de votre compte à tout moment.",
        },
        {
          heading: "6. Sécurité",
          text: "L'accès aux données est protégé par des règles techniques (chaque utilisateur ne peut voir/modifier que ses propres réservations, favoris et sachets) et le site est servi en HTTPS. Nous ne faisons appel qu'à des prestataires appliquant des mesures de sécurité appropriées.",
        },
        {
          heading: "7. Vos droits",
          text: `Vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation et d'opposition au traitement, ainsi que d'un droit à la portabilité de vos données personnelles, et d'un droit de retirer votre consentement à tout moment lorsque le traitement en repose. Pour les exercer, écrivez-nous à ${CONTACT}.`,
        },
        {
          heading: "8. Réclamation auprès de l'autorité de contrôle",
          text: "Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de la Commission Nationale pour la Protection des Données (CNPD), l'autorité de contrôle luxembourgeoise : 15, Boulevard du Jazz, L-4370 Belvaux, Luxembourg — cnpd.public.lu. Nous vous encourageons à nous contacter d'abord afin que nous puissions tenter de résoudre votre demande directement.",
        },
        {
          heading: "9. Protection des mineurs",
          text: `${BRAND} s'adresse à des utilisateurs majeurs ou légalement en capacité de conclure un contrat. Nous ne collectons pas sciemment de données concernant des mineurs n'ayant pas cette capacité.`,
        },
        { heading: "10. Modification de cette politique", text: "Nous pouvons modifier cette politique à tout moment ; vous serez informé des changements significatifs via l'application ou par email." },
        { heading: "11. Contact", text: `Pour toute question relative à cette politique : ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
    cguClients: {
      title: "Conditions Générales d'Utilisation — Clients",
      paragraphs: [
        `Les présentes Conditions Générales d'Utilisation ("CGU Clients") régissent l'utilisation de la plateforme ${BRAND} par les utilisateurs souhaitant réserver des sachets, éditée par ${COMPANY} (SARL-S en cours de constitution), dont le siège social est situé ${ADDRESS}. Les commerçants sont soumis à des conditions distinctes (voir les CGU Commerçants).`,
        {
          heading: "1. Objet et rôle de LASTBITE",
          text: `${BRAND} est une plateforme de mise en relation entre des commerçants (boulangeries, restaurants, épiceries, traiteurs, supermarchés...) disposant d'invendus alimentaires et des utilisateurs souhaitant les acquérir à prix réduit sous forme de "sachets surprise". ${BRAND} agit exclusivement en tant qu'intermédiaire technique : elle n'est ni producteur, ni vendeur, ni propriétaire des denrées proposées, et n'est partie à aucun moment au contrat de vente conclu directement entre le commerçant et l'utilisateur.`,
        },
        {
          heading: "2. Inscription et compte",
          text: "L'inscription se fait par adresse email, sans mot de passe (lien de connexion à usage unique). Chaque utilisateur garantit l'exactitude des informations fournies, doit être en mesure de conclure un contrat au regard du droit applicable, et est seul responsable de l'utilisation de son compte et de la confidentialité de son accès.",
        },
        {
          heading: "3. Réservation et paiement",
          text: "La réservation d'un sachet donne lieu à un paiement immédiat et intégral en ligne, traité par notre prestataire de paiement Stripe (carte bancaire). Le prix affiché est fixé librement par le commerçant ; aucun paiement en espèces ou sur place n'est requis ou accepté.",
        },
        {
          heading: "4. Absence de droit de rétractation légal",
          text: `Conformément à la réglementation européenne relative aux droits des consommateurs (denrées susceptibles de se détériorer ou de se périmer rapidement), le droit de rétractation de 14 jours applicable aux achats en ligne ne s'applique pas aux sachets réservés sur ${BRAND}. La faculté d'annulation avant retrait décrite à l'article suivant est une facilité propre à ${BRAND}, distincte de ce droit légal.`,
        },
        {
          heading: "5. Annulation, non-disponibilité et remboursement",
          text: `L'utilisateur peut annuler sa réservation directement dans l'application jusqu'à 2 heures avant le début du créneau de retrait ; le montant payé lui est alors intégralement remboursé. Passé ce délai, toute annulation doit être demandée directement auprès du commerçant. En cas d'indisponibilité du sachet (annulation par le commerçant) ou d'échec du paiement, la réservation est automatiquement annulée et l'utilisateur est intégralement remboursé sans démarche de sa part. En cas de non-retrait par l'utilisateur dans le créneau indiqué sans annulation préalable, le sachet est considéré comme retiré et le montant payé n'est pas remboursé ; ${BRAND} se réserve le droit de suspendre le compte concerné en cas de non-retrait répété.`,
        },
        {
          heading: "6. Retrait du sachet",
          text: "L'utilisateur récupère son sachet directement auprès du commerçant, dans le créneau indiqué lors de la réservation, en présentant le code de retrait affiché dans l'application. Le respect du créneau est essentiel au bon fonctionnement du service et à la gestion des stocks du commerçant.",
        },
        {
          heading: "7. Avis et évaluations",
          text: `Un utilisateur ayant effectivement retiré un sachet peut laisser un avis et une note sur le commerçant concerné. Les avis doivent refléter une expérience réelle et rester respectueux ; ${BRAND} se réserve le droit de retirer tout avis manifestement abusif, mensonger ou contraire à la loi.`,
        },
        {
          heading: "8. Responsabilité",
          text: `${BRAND} ne garantit pas la qualité, la fraîcheur, la composition exacte ou l'innocuité des produits proposés — cette responsabilité incombe exclusivement au commerçant. Les sachets peuvent contenir des denrées dont la Date de Durabilité Minimale (DDM, "à consommer de préférence avant") est dépassée : cela n'affecte que leurs qualités gustatives optimales, pas leur sécurité. En revanche, aucune denrée dont la Date Limite de Consommation (DLC, "à consommer jusqu'au") est dépassée ne peut légalement être vendue, quelle que soit sa nature. La responsabilité de ${BRAND}, en tant qu'intermédiaire technique, ne saurait être engagée au titre du contenu des annonces, de la qualité des produits ou de l'exécution de la transaction entre commerçant et utilisateur, sauf faute propre et directe de ${BRAND} dans le fonctionnement de la plateforme.`,
        },
        {
          heading: "9. Réclamations et résolution des litiges",
          text: "Pour toute réclamation, contactez-nous d'abord directement à l'adresse ci-dessous. Conformément au règlement européen relatif au règlement en ligne des litiges de consommation, vous pouvez également recourir à la plateforme européenne de résolution des litiges en ligne (ODR), accessible à l'adresse ec.europa.eu/consumers/odr.",
        },
        {
          heading: "10. Compte et résiliation",
          text: `Tout utilisateur peut cesser d'utiliser ${BRAND} à tout moment en nous contactant, avec suppression de son compte et de ses données conformément à la politique de confidentialité. ${BRAND} se réserve le droit de suspendre ou supprimer un compte, avec ou sans préavis selon la gravité, en cas d'usage abusif, frauduleux ou contraire aux présentes CGU.`,
        },
        {
          heading: "11. Propriété intellectuelle",
          text: `La marque ${BRAND}, le logo, le nom de domaine et l'ensemble des éléments graphiques et logiciels de la plateforme sont la propriété exclusive de ${COMPANY} et ne peuvent être reproduits sans autorisation préalable.`,
        },
        { heading: "12. Modification des CGU", text: `${BRAND} peut modifier les présentes CGU à tout moment ; les utilisateurs seront informés des changements significatifs via l'application ou par email.` },
        { heading: "13. Droit applicable et juridiction", text: "Les présentes CGU sont soumises au droit luxembourgeois. Tout litige relatif à l'utilisation de la plateforme relève des tribunaux compétents du Grand-Duché de Luxembourg, sauf disposition légale impérative contraire, notamment en matière de protection des consommateurs." },
        { heading: "14. Contact", text: `Pour toute question relative aux présentes CGU : ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
    cguCommercants: {
      title: "Conditions Générales d'Utilisation — Commerçants",
      paragraphs: [
        `Les présentes Conditions Générales d'Utilisation ("CGU Commerçants") régissent l'inscription et l'utilisation de la plateforme ${BRAND} par les commerçants souhaitant y publier des sachets, éditées par ${COMPANY} (SARL-S en cours de constitution), dont le siège social est situé ${ADDRESS}. Les clients sont soumis à des conditions distinctes (voir les CGU Clients).`,
        {
          heading: "1. Objet et rôle de LASTBITE",
          text: `${BRAND} est une plateforme de mise en relation entre des commerçants disposant d'invendus alimentaires et des utilisateurs souhaitant les acquérir à prix réduit sous forme de "sachets surprise". ${BRAND} agit exclusivement en tant qu'intermédiaire technique : elle n'est ni acheteur, ni revendeur, ni propriétaire des denrées proposées, et n'est partie à aucun moment au contrat de vente conclu directement entre le commerçant et l'utilisateur.`,
        },
        {
          heading: "2. Inscription, vérification et activation du compte",
          text: `L'inscription du commerçant nécessite la fourniture d'informations exactes (nom du commerce, adresse, contact, numéro d'immatriculation le cas échéant). La publication de sachets n'est activée qu'après vérification manuelle de ces informations par ${BRAND}, destinée à s'assurer que le compte correspond à un commerce réel et légitime. ${BRAND} peut refuser ou différer une activation sans avoir à en justifier le motif.`,
        },
        {
          heading: "3. Obligations du commerçant",
          text: `Le commerçant est seul responsable du contenu de ses annonces (description, quantité, prix, créneau de retrait) et garantit être légalement habilité à vendre les denrées proposées, dans le respect intégral de la réglementation applicable en matière d'hygiène et de sécurité alimentaire. Il s'engage notamment à indiquer, lorsque la réglementation européenne relative à l'information des consommateurs sur les denrées alimentaires l'exige, la présence des substances allergènes à déclaration obligatoire. En particulier, aucune denrée dont la Date Limite de Consommation (DLC, "à consommer jusqu'au") est dépassée ne peut être proposée à la vente, quelle que soit sa nature, y compris pour les produits secs ou non périssables. Seules les denrées dont la Date de Durabilité Minimale (DDM, "à consommer de préférence avant") est dépassée peuvent être commercialisées sur la plateforme. Le commerçant s'engage à honorer chaque réservation payée dans le créneau annoncé.`,
        },
        {
          heading: "4. Non-exclusivité",
          text: `L'inscription sur ${BRAND} n'est assortie d'aucune exclusivité : le commerçant reste libre de proposer ses invendus, simultanément, sur d'autres plateformes ou par tout autre moyen de son choix.`,
        },
        {
          heading: "5. Prix, réservation et paiement",
          text: "Le prix de chaque sachet est fixé librement par le commerçant. Le paiement est réalisé intégralement par l'utilisateur au moment de la réservation, via notre prestataire Stripe ; le commerçant n'a aucun encaissement à gérer en caisse pour les ventes réalisées sur la plateforme.",
        },
        {
          heading: "6. Commission et versement des fonds",
          text: `${BRAND} perçoit le paiement du client pour le compte du commerçant et prélève une commission de service, dont le taux est communiqué à chaque commerçant lors de son inscription. Le solde dû au commerçant lui est reversé selon la périodicité et les modalités convenues à l'inscription (notamment par virement bancaire) ; ces modalités peuvent faire l'objet d'un accord commercial individuel complémentaire.`,
        },
        {
          heading: "7. Fiscalité et obligations comptables",
          text: `Le commerçant demeure seul responsable de la déclaration et du paiement de la TVA et de toute autre taxe applicable à ses ventes réalisées via ${BRAND}, ainsi que de leur enregistrement comptable. ${BRAND} n'agit pas en tant que représentant fiscal du commerçant.`,
        },
        {
          heading: "8. Contenus fournis par le commerçant",
          text: `Le commerçant garantit détenir les droits nécessaires sur les noms, logos, descriptions et photographies qu'il met en ligne, et accorde à ${BRAND} une licence non exclusive d'utilisation de ces contenus, limitée à l'affichage sur la plateforme et à des fins de promotion de son activité de commerçant partenaire, révocable à la fermeture de son compte.`,
        },
        {
          heading: "9. Annulation ou non-respect d'une réservation par le commerçant",
          text: `Si un sachet réservé et payé ne peut être fourni (annulation par le commerçant, indisponibilité), le client est intégralement remboursé. ${BRAND} se réserve le droit de suspendre ou résilier le compte d'un commerçant en cas de manquements répétés à ses engagements.`,
        },
        {
          heading: "10. Avis clients",
          text: `Les utilisateurs ayant retiré un sachet peuvent laisser un avis public sur le commerçant. ${BRAND} ne modère ces avis que s'ils sont manifestement abusifs, mensongers ou contraires à la loi ; elle n'intervient pas dans les avis reflétant une expérience réelle, même négative.`,
        },
        {
          heading: "11. Responsabilité",
          text: `Le commerçant est seul responsable de la qualité, de la fraîcheur, de la composition exacte et de l'innocuité des produits qu'il propose, ainsi que du respect de la réglementation applicable. La responsabilité de ${BRAND}, en tant qu'intermédiaire technique, ne saurait être engagée à ce titre, sauf faute propre et directe de ${BRAND} dans le fonctionnement de la plateforme.`,
        },
        {
          heading: "12. Suspension et résiliation du compte commerçant",
          text: `Le commerçant peut cesser d'utiliser ${BRAND} à tout moment en nous contactant. ${BRAND} se réserve le droit de suspendre ou supprimer un compte commerçant, avec ou sans préavis selon la gravité, notamment en cas de manquement aux règles d'hygiène et de sécurité alimentaire, de non-respect répété des réservations, ou d'usage frauduleux de la plateforme.`,
        },
        {
          heading: "13. Propriété intellectuelle",
          text: `La marque ${BRAND}, le logo, le nom de domaine et l'ensemble des éléments graphiques et logiciels de la plateforme sont la propriété exclusive de ${COMPANY} et ne peuvent être reproduits sans autorisation préalable.`,
        },
        { heading: "14. Modification des CGU", text: `${BRAND} peut modifier les présentes CGU à tout moment ; les commerçants seront informés des changements significatifs via l'application ou par email.` },
        { heading: "15. Droit applicable et juridiction", text: "Les présentes CGU sont soumises au droit luxembourgeois. Tout litige relatif à l'utilisation de la plateforme relève des tribunaux compétents du Grand-Duché de Luxembourg." },
        { heading: "16. Contact", text: `Pour toute question relative aux présentes CGU : ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
    cookies: {
      title: "Politique de cookies",
      paragraphs: [
        `${BRAND} utilise des cookies ainsi que des technologies de stockage similaires — principalement le stockage local (localStorage) de votre navigateur, et ponctuellement le stockage de session (sessionStorage, effacé à la fermeture de l'onglet). Cette politique détaille ceux que nous utilisons, leur finalité et leur durée.`,
        {
          heading: "1. Cookies et stockages strictement nécessaires",
          text: "Toujours actifs, sans demande de consentement, car indispensables au fonctionnement du service : lastbite_cookie_consent (mémorise votre choix en matière de cookies, 12 mois), lastbite-pending-view (retrouver la bonne page après un clic sur un lien de connexion par email, quelques minutes), le jeton de session déposé par notre prestataire d'authentification Supabase (garder votre connexion active).",
        },
        {
          heading: "2. Cookies de mesure d'audience",
          text: "Déposés uniquement après votre consentement explicite via le bandeau : les cookies Google Analytics (notamment _ga, _ga_*, _gid), qui nous permettent de mesurer la fréquentation du site de façon agrégée, jusqu'à 13 mois ; ainsi que les cookies Microsoft Clarity (_clck, _clsk), qui nous permettent d'analyser l'ergonomie du site de façon agrégée, jusqu'à 12 mois.",
        },
        {
          heading: "3. Cookies publicitaires",
          text: "Déposés uniquement après votre consentement explicite via le bandeau : le cookie Meta Pixel (_fbp), qui nous permet de mesurer l'efficacité de nos campagnes publicitaires sur Facebook/Instagram, jusqu'à 3 mois.",
        },
        {
          heading: "4. Gérer vos choix",
          text: "Vous pouvez à tout moment modifier votre choix via le lien « Gérer les cookies » en bas de page, ou en supprimant les cookies directement dans les réglages de votre navigateur. Le refus des cookies non essentiels n'affecte pas votre accès au service — seule la mesure d'audience et la publicité en sont affectées.",
        },
      ],
    },
    parrainage: {
      title: "Conditions du programme de parrainage",
      paragraphs: [
        `Les présentes conditions complètent les CGU Clients et régissent le programme de parrainage ${BRAND}, édité par ${COMPANY}, ${ADDRESS}.`,
        {
          heading: "1. Comment fonctionne le programme",
          text: `Le programme permet à un utilisateur ayant déjà un compte (le "Parrain") d'inviter des amis n'ayant pas encore de compte (les "Utilisateurs parrainés"). Dès que l'Utilisateur parrainé effectue et paie sa première réservation d'un panier surprise sur ${BRAND}, le Parrain reçoit automatiquement un bon de réduction de 2,50 €.`,
        },
        {
          heading: "2. Comment parrainer un ami",
          text: "Partagez votre lien de parrainage unique depuis l'onglet « Profil » (encart « Ensemble, c'est mieux ») ou depuis « Gestion de compte » > « Inviter des amis ». Votre ami doit utiliser ce lien pour s'inscrire : une inscription sans passer par ce lien n'ouvre droit à aucun bon.",
        },
        {
          heading: "3. Conditions de participation",
          text: "Le programme est réservé aux utilisateurs n'ayant jamais effectué de réservation payée sur notre plateforme. Un utilisateur ne peut pas se parrainer lui-même. Le bon est crédité automatiquement, sans démarche supplémentaire de la part du Parrain ou de l'Utilisateur parrainé.",
        },
        {
          heading: "4. Utilisation du bon",
          text: `Le bon est appliqué automatiquement (déduit du montant dû) lors de la prochaine réservation payante du Parrain sur ${BRAND} — il ne peut pas être choisi comme moyen de paiement alternatif, ni transféré, revendu ou échangé contre de l'argent. À la date des présentes conditions, les bons de parrainage n'ont pas de date d'expiration ; nous vous informerions avant toute évolution de cette politique.`,
        },
        {
          heading: "5. Modification et fin du programme",
          text: `${BRAND} peut à tout moment modifier, suspendre ou mettre fin au programme de parrainage. En cas de suspension ou de fin du programme, aucun nouveau bon ne sera délivré, mais les bons déjà crédités restent utilisables normalement.`,
        },
        {
          heading: "6. Usage abusif",
          text: `${BRAND} se réserve le droit de suspendre ou révoquer la participation d'un utilisateur, et le cas échéant son compte, en cas d'usage frauduleux ou abusif du programme (comptes fictifs, parrainages croisés organisés entre comptes détenus par la même personne, etc.).`,
        },
        {
          heading: "7. Données personnelles",
          text: "Les données nécessaires au fonctionnement du programme (lien de parrainage utilisé, association entre le compte du Parrain et celui de l'Utilisateur parrainé) sont traitées dans les conditions décrites dans notre politique de confidentialité.",
        },
        { heading: "8. Contact", text: `Pour toute question relative au programme de parrainage : ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
  },
  de: {
    mentions: {
      title: "Impressum",
      paragraphs: [
        `Den Nutzer:innen der Website ${BRAND} wird hiermit die Identität der an ihrer Erstellung und Betreuung beteiligten Akteure mitgeteilt:`,
        `Eigentümer: ${COMPANY} (Gesellschaft in Gründung) — Kontakt: ${CONTACT} — Adresse: ${ADDRESS}.`,
        `Für den Inhalt Verantwortliche/r: ${COMPANY} — Kontakt: ${CONTACT}.`,
        `Webmaster: ${COMPANY} — Kontakt: ${CONTACT}.`,
        "Hosting-Anbieter: GitHub, Inc. — 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA (GitHub Pages).",
        "Datenbank, Authentifizierung und Speicherung: Supabase, Inc.",
        `Online-Zahlungen: Stripe Payments Europe, Ltd. — ${BRAND} speichert keine Kreditkartendaten, diese werden ausschließlich von Stripe verarbeitet.`,
      ],
    },
    confidentialite: {
      title: "Datenschutzerklärung",
      paragraphs: [
        `Diese Erklärung beschreibt, welche personenbezogenen Daten ${BRAND} verarbeitet, warum, auf welcher Rechtsgrundlage, mit wem sie geteilt werden und wie Sie diese berichtigen, exportieren oder löschen lassen können. Verantwortlicher ist ${COMPANY} (SARL-S in Gründung), ${ADDRESS}, Kontakt: ${CONTACT}.`,
        {
          heading: "1. Erhobene Daten",
          text: "Für alle Nutzer:innen: Ihre E-Mail (Registrierung, Konto), der Inhalt Ihrer Reservierungen (Tüte, Menge, Zahlungsstatus, Abholcode), Ihre Favoriten, von Ihnen abgegebene Bewertungen sowie — bei Aktivierung — Ihr ungefährer Standort (zur Sortierung nach Entfernung) und eine technische Push-Abonnement-Kennung. Für Geschäfte zusätzlich: Name und Adresse des Geschäfts, Position auf der Karte, Telefonnummer, Handelsregisternummer sofern vorhanden, veröffentlichte Fotos und Logo, Daten zu den auf der Plattform getätigten Verkäufen. Zahlungsdaten (Kartennummer usw.) laufen niemals über unsere Server: sie werden ausschließlich von Stripe erfasst und verarbeitet.",
        },
        {
          heading: "2. Rechtsgrundlage und Zwecke der Verarbeitung",
          text: `Wir verarbeiten diese Daten, weil sie zur Erfüllung des mit Ihnen bestehenden Vertrags erforderlich sind (Konto erstellen und verwalten, Reservierungen und Zahlungen abwickeln, Geschäften die Veröffentlichung und Nachverfolgung ihrer Verkäufe ermöglichen), aufgrund unseres berechtigten Interesses am Betrieb und an der Verbesserung von ${BRAND} (Anzeige von Favoriten und Bewertungen, Benachrichtigungen über neue Tüten, Sicherheit und Betrugsprävention), oder, wo gesetzlich vorgeschrieben, auf Grundlage Ihrer Einwilligung (insbesondere für Standortdaten und nicht notwendige Cookies, siehe unsere Cookie-Richtlinie).`,
        },
        {
          heading: "3. Weitergabe an Dritte",
          text: "An die für den Betrieb notwendigen technischen Dienstleister als Auftragsverarbeiter: Supabase (Datenbank, Authentifizierung, Foto-Speicherung), Stripe (Abwicklung von Online-Zahlungen), die Push-Benachrichtigungsdienste Ihres Browsers (je nach Fall Google, Mozilla oder Apple) für die technische Zustellung, sowie mit OpenStreetMap (Bereitstellung der in der App angezeigten Kartenausschnitte, was die Übermittlung Ihrer IP-Adresse und des angezeigten geografischen Bereichs einschließt). Wir können Daten zudem an zuständige Behörden weitergeben, wenn wir gesetzlich dazu verpflichtet sind. Keine Daten werden verkauft oder außerhalb der über das Cookie-Banner erteilten Einwilligung zu Werbezwecken genutzt.",
        },
        {
          heading: "4. Übermittlung außerhalb der EU",
          text: "Einige unserer Dienstleister (insbesondere Stripe und GitHub, beide mit Sitz in den USA) können Daten außerhalb der Europäischen Union verarbeiten. Dies gilt, ausschließlich nach Ihrer ausdrücklichen Einwilligung zu Marketing-Cookies (siehe unsere Cookie-Richtlinie), auch für Google (Google Analytics), Meta (Meta Pixel) und Microsoft (Microsoft Clarity). In diesen Fällen stellen wir sicher, dass die Übermittlung auf einem von der DSGVO anerkannten Mechanismus beruht (Standardvertragsklauseln der Europäischen Kommission oder gleichwertig).",
        },
        {
          heading: "5. Speicherdauer",
          text: "Ihre Daten werden gespeichert, solange Ihr Konto aktiv ist. Eine längere Speicherung ist möglich, wenn eine gesetzliche Verpflichtung dazu besteht (insbesondere buchhalterische und steuerliche Pflichten bei Abrechnungsdaten von Geschäften) oder ein laufender Rechtsstreit dies erfordert. Sie können die Löschung Ihres Kontos jederzeit beantragen.",
        },
        {
          heading: "6. Sicherheit",
          text: "Der Zugriff auf die Daten ist durch technische Regeln geschützt (jeder Nutzer sieht/ändert nur seine eigenen Reservierungen, Favoriten und Tüten); die Website wird über HTTPS ausgeliefert. Wir beauftragen ausschließlich Dienstleister mit angemessenen Sicherheitsmaßnahmen.",
        },
        {
          heading: "7. Ihre Rechte",
          text: `Sie haben ein Recht auf Auskunft, Berichtigung, Löschung, Einschränkung und Widerspruch gegen die Verarbeitung sowie ein Recht auf Datenübertragbarkeit und, soweit die Verarbeitung darauf beruht, ein Recht auf jederzeitigen Widerruf Ihrer Einwilligung. Zur Ausübung schreiben Sie uns an ${CONTACT}.`,
        },
        {
          heading: "8. Beschwerde bei der Aufsichtsbehörde",
          text: "Wenn Sie der Ansicht sind, dass Ihre Rechte nicht gewahrt werden, können Sie eine Beschwerde bei der Commission Nationale pour la Protection des Données (CNPD), der luxemburgischen Aufsichtsbehörde, einreichen: 15, Boulevard du Jazz, L-4370 Belvaux, Luxemburg — cnpd.public.lu. Wir empfehlen, uns zuerst zu kontaktieren, damit wir versuchen können, Ihr Anliegen direkt zu klären.",
        },
        {
          heading: "9. Schutz Minderjähriger",
          text: `${BRAND} richtet sich an volljährige oder rechtlich vertragsfähige Nutzer:innen. Wir erheben wissentlich keine Daten von Minderjährigen ohne diese Fähigkeit.`,
        },
        { heading: "10. Änderung dieser Erklärung", text: "Wir können diese Erklärung jederzeit ändern; Sie werden über wesentliche Änderungen über die App oder per E-Mail informiert." },
        { heading: "11. Kontakt", text: `Bei Fragen zu dieser Erklärung: ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
    cguClients: {
      title: "Allgemeine Nutzungsbedingungen — Kund:innen",
      paragraphs: [
        `Diese Allgemeinen Nutzungsbedingungen ("AGB Kund:innen") regeln die Nutzung der Plattform ${BRAND} durch Nutzer:innen, die Tüten reservieren möchten, herausgegeben von ${COMPANY} (SARL-S in Gründung) mit Sitz ${ADDRESS}. Für Geschäfte gelten gesonderte Bedingungen (siehe AGB Geschäfte).`,
        {
          heading: "1. Gegenstand und Rolle von LASTBITE",
          text: `${BRAND} ist eine Vermittlungsplattform zwischen Geschäften (Bäckereien, Restaurants, Lebensmittelgeschäfte, Caterer, Supermärkte usw.) mit überschüssigen Lebensmitteln und Nutzer:innen, die diese zu reduzierten Preisen als "Überraschungstüte" erwerben möchten. ${BRAND} handelt ausschließlich als technischer Vermittler: sie ist weder Hersteller noch Verkäufer noch Eigentümer der angebotenen Waren und zu keinem Zeitpunkt Vertragspartei des Kaufvertrags zwischen Geschäft und Nutzer.`,
        },
        { heading: "2. Registrierung und Konto", text: "Die Registrierung erfolgt per E-Mail, ohne Passwort (einmaliger Login-Link). Jede:r Nutzer:in garantiert die Richtigkeit der angegebenen Informationen, muss vertragsfähig sein und ist allein für die Nutzung seines Kontos und die Vertraulichkeit seines Zugangs verantwortlich." },
        {
          heading: "3. Reservierung und Zahlung",
          text: "Die Reservierung einer Tüte erfordert eine sofortige und vollständige Online-Zahlung, abgewickelt über unseren Zahlungsdienstleister Stripe (Kreditkarte). Der angezeigte Preis wird vom Geschäft frei festgelegt; keine Barzahlung oder Zahlung vor Ort ist erforderlich oder wird akzeptiert.",
        },
        {
          heading: "4. Kein gesetzliches Widerrufsrecht",
          text: `Gemäß den europäischen Verbraucherschutzvorschriften (Waren, die schnell verderben oder deren Verfallsdatum schnell überschritten wird) gilt das bei Online-Käufen übliche 14-tägige Widerrufsrecht nicht für über ${BRAND} reservierte Tüten. Die im folgenden Artikel beschriebene Stornierungsmöglichkeit vor Abholung ist eine eigene Kulanzregelung von ${BRAND}, unabhängig von diesem gesetzlichen Recht.`,
        },
        {
          heading: "5. Stornierung, Nichtverfügbarkeit und Erstattung",
          text: `Der Nutzer kann seine Reservierung direkt in der App bis zu 2 Stunden vor Beginn des Abholzeitfensters stornieren; der gezahlte Betrag wird dann vollständig erstattet. Nach Ablauf dieser Frist ist eine Stornierung nur noch direkt beim Geschäft möglich. Bei Nichtverfügbarkeit der Tüte (Stornierung durch das Geschäft) oder fehlgeschlagener Zahlung wird die Reservierung automatisch storniert und der Nutzer ohne eigenes Zutun vollständig erstattet. Bei Nichtabholung durch den Nutzer im angegebenen Zeitfenster ohne vorherige Stornierung gilt die Tüte als abgeholt, der gezahlte Betrag wird nicht erstattet; ${BRAND} behält sich bei wiederholter Nichtabholung das Recht vor, das betreffende Konto zu sperren.`,
        },
        {
          heading: "6. Abholung der Tüte",
          text: "Der Nutzer holt seine Tüte direkt beim Geschäft ab, im bei der Reservierung angegebenen Zeitfenster, unter Vorlage des in der App angezeigten Abholcodes. Die Einhaltung des Zeitfensters ist wesentlich für das reibungslose Funktionieren des Dienstes und die Lagerplanung des Geschäfts.",
        },
        {
          heading: "7. Bewertungen",
          text: `Ein:e Nutzer:in, die eine Tüte tatsächlich abgeholt hat, kann eine Bewertung des betreffenden Geschäfts abgeben. Bewertungen müssen eine reale Erfahrung widerspiegeln und respektvoll bleiben; ${BRAND} behält sich das Recht vor, offensichtlich missbräuchliche, falsche oder rechtswidrige Bewertungen zu entfernen.`,
        },
        {
          heading: "8. Haftung",
          text: `${BRAND} übernimmt keine Garantie für Qualität, Frische, genaue Zusammensetzung oder Unbedenklichkeit der angebotenen Produkte — diese Verantwortung liegt ausschließlich beim Geschäft. Die Tüten können Lebensmittel enthalten, deren Mindesthaltbarkeitsdatum ("mindestens haltbar bis") überschritten ist: Dies beeinträchtigt nur die optimale Geschmacksqualität, nicht die Sicherheit. Lebensmittel, deren Verbrauchsdatum ("zu verbrauchen bis") überschritten ist, dürfen dagegen unabhängig von ihrer Art nicht legal verkauft werden. Die Haftung von ${BRAND} als technischem Vermittler ist ausgeschlossen für Inhalt der Angebote, Produktqualität oder Durchführung der Transaktion zwischen Geschäft und Nutzer, außer bei eigenem, unmittelbarem Verschulden von ${BRAND} beim Betrieb der Plattform.`,
        },
        {
          heading: "9. Beschwerden und Streitbeilegung",
          text: "Bei Beschwerden kontaktieren Sie uns bitte zunächst direkt über die unten stehende Adresse. Gemäß der europäischen Verordnung über die Online-Streitbeilegung in Verbraucherangelegenheiten können Sie zudem die europäische Plattform zur Online-Streitbeilegung (OS-Plattform) unter ec.europa.eu/consumers/odr nutzen.",
        },
        {
          heading: "10. Konto und Kündigung",
          text: `Jede:r Nutzer:in kann die Nutzung von ${BRAND} jederzeit durch Kontaktaufnahme beenden, mit Löschung von Konto und Daten gemäß der Datenschutzerklärung. ${BRAND} behält sich das Recht vor, ein Konto je nach Schwere mit oder ohne Vorankündigung bei missbräuchlicher, betrügerischer oder gegen diese AGB verstoßender Nutzung zu sperren oder zu löschen.`,
        },
        {
          heading: "11. Geistiges Eigentum",
          text: `Die Marke ${BRAND}, das Logo, die Domain und sämtliche grafischen und softwaretechnischen Elemente der Plattform sind ausschließliches Eigentum von ${COMPANY} und dürfen ohne vorherige Genehmigung nicht reproduziert werden.`,
        },
        { heading: "12. Änderung der AGB", text: `${BRAND} kann diese AGB jederzeit ändern; Nutzer werden über wesentliche Änderungen über die App oder per E-Mail informiert.` },
        { heading: "13. Anwendbares Recht und Gerichtsstand", text: "Diese AGB unterliegen luxemburgischem Recht. Streitigkeiten im Zusammenhang mit der Nutzung der Plattform unterliegen der Zuständigkeit der Gerichte des Großherzogtums Luxemburg, soweit zwingendes Recht — insbesondere zum Verbraucherschutz — nicht anderes vorsieht." },
        { heading: "14. Kontakt", text: `Bei Fragen zu diesen AGB: ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
    cguCommercants: {
      title: "Allgemeine Nutzungsbedingungen — Geschäfte",
      paragraphs: [
        `Diese Allgemeinen Nutzungsbedingungen ("AGB Geschäfte") regeln die Registrierung und Nutzung der Plattform ${BRAND} durch Geschäfte, die dort Tüten veröffentlichen möchten, herausgegeben von ${COMPANY} (SARL-S in Gründung) mit Sitz ${ADDRESS}. Für Kund:innen gelten gesonderte Bedingungen (siehe AGB Kund:innen).`,
        {
          heading: "1. Gegenstand und Rolle von LASTBITE",
          text: `${BRAND} ist eine Vermittlungsplattform zwischen Geschäften mit überschüssigen Lebensmitteln und Nutzer:innen, die diese zu reduzierten Preisen als "Überraschungstüte" erwerben möchten. ${BRAND} handelt ausschließlich als technischer Vermittler: sie ist weder Käufer noch Wiederverkäufer noch Eigentümer der angebotenen Waren und zu keinem Zeitpunkt Vertragspartei des Kaufvertrags zwischen Geschäft und Nutzer.`,
        },
        {
          heading: "2. Registrierung, Prüfung und Aktivierung des Kontos",
          text: `Die Registrierung als Geschäft erfordert korrekte Angaben (Name, Adresse, Kontakt, ggf. Handelsregisternummer). Die Veröffentlichung von Tüten wird erst nach manueller Prüfung dieser Angaben durch ${BRAND} freigeschaltet, um sicherzustellen, dass es sich um ein reales, legitimes Geschäft handelt. ${BRAND} kann eine Freischaltung ohne Angabe von Gründen ablehnen oder verzögern.`,
        },
        {
          heading: "3. Pflichten des Geschäfts",
          text: "Das Geschäft ist allein verantwortlich für den Inhalt seiner Angebote (Beschreibung, Menge, Preis, Abholzeitraum) und garantiert, im vollen Einklang mit den geltenden Hygiene- und Lebensmittelsicherheitsvorschriften zum Verkauf berechtigt zu sein. Es verpflichtet sich insbesondere, gemäß der europäischen Verordnung zur Information der Verbraucher über Lebensmittel die kennzeichnungspflichtigen Allergene anzugeben, sofern erforderlich. Insbesondere darf kein Lebensmittel, dessen Verbrauchsdatum (\"zu verbrauchen bis\") überschritten ist, zum Verkauf angeboten werden, unabhängig von seiner Art, auch nicht bei trockenen oder nicht verderblichen Produkten. Nur Lebensmittel, deren Mindesthaltbarkeitsdatum (\"mindestens haltbar bis\") überschritten ist, dürfen auf der Plattform verkauft werden. Das Geschäft verpflichtet sich, jede bezahlte Reservierung im angekündigten Zeitfenster zu erfüllen.",
        },
        {
          heading: "4. Keine Exklusivität",
          text: `Die Registrierung bei ${BRAND} ist an keine Exklusivität geknüpft: Das Geschäft kann seine überschüssigen Lebensmittel weiterhin gleichzeitig über andere Plattformen oder auf andere Weise anbieten.`,
        },
        {
          heading: "5. Preis, Reservierung und Zahlung",
          text: "Der Preis jeder Tüte wird vom Geschäft frei festgelegt. Die Zahlung erfolgt vollständig durch den Nutzer bei der Reservierung über unseren Dienstleister Stripe; das Geschäft muss für über die Plattform getätigte Verkäufe keine eigene Kassenabwicklung vornehmen.",
        },
        {
          heading: "6. Provision und Auszahlung",
          text: `${BRAND} vereinnahmt die Zahlung des Kunden im Namen des Geschäfts und erhebt eine Servicegebühr, deren Satz jedem Geschäft bei der Registrierung mitgeteilt wird. Der dem Geschäft zustehende Restbetrag wird gemäß der bei der Registrierung vereinbarten Periodizität und Modalitäten ausgezahlt (insbesondere per Banküberweisung); diese Modalitäten können Gegenstand einer zusätzlichen individuellen Geschäftsvereinbarung sein.`,
        },
        {
          heading: "7. Steuern und buchhalterische Pflichten",
          text: `Das Geschäft bleibt allein verantwortlich für die Meldung und Zahlung der Mehrwertsteuer und aller weiteren auf seine über ${BRAND} getätigten Verkäufe anwendbaren Abgaben sowie deren buchhalterische Erfassung. ${BRAND} handelt nicht als steuerlicher Vertreter des Geschäfts.`,
        },
        {
          heading: "8. Vom Geschäft bereitgestellte Inhalte",
          text: `Das Geschäft garantiert, über die erforderlichen Rechte an den von ihm veröffentlichten Namen, Logos, Beschreibungen und Fotografien zu verfügen, und räumt ${BRAND} eine nicht ausschließliche Nutzungslizenz für diese Inhalte ein, beschränkt auf die Anzeige auf der Plattform und die Bewerbung seiner Tätigkeit als Partnergeschäft, widerruflich bei Schließung seines Kontos.`,
        },
        {
          heading: "9. Stornierung oder Nichteinhaltung einer Reservierung durch das Geschäft",
          text: `Kann eine reservierte und bezahlte Tüte nicht bereitgestellt werden (Stornierung durch das Geschäft, Nichtverfügbarkeit), wird der Kunde vollständig erstattet. ${BRAND} behält sich das Recht vor, das Konto eines Geschäfts bei wiederholten Pflichtverstößen zu sperren oder zu kündigen.`,
        },
        {
          heading: "10. Kundenbewertungen",
          text: `Nutzer:innen, die eine Tüte abgeholt haben, können eine öffentliche Bewertung des Geschäfts abgeben. ${BRAND} moderiert diese Bewertungen nur, wenn sie offensichtlich missbräuchlich, falsch oder rechtswidrig sind; sie greift nicht in Bewertungen ein, die eine reale, auch negative Erfahrung widerspiegeln.`,
        },
        {
          heading: "11. Haftung",
          text: `Das Geschäft ist allein verantwortlich für Qualität, Frische, genaue Zusammensetzung und Unbedenklichkeit der von ihm angebotenen Produkte sowie für die Einhaltung der geltenden Vorschriften. Die Haftung von ${BRAND} als technischem Vermittler ist insoweit ausgeschlossen, außer bei eigenem, unmittelbarem Verschulden von ${BRAND} beim Betrieb der Plattform.`,
        },
        {
          heading: "12. Sperrung und Kündigung des Geschäftskontos",
          text: `Das Geschäft kann die Nutzung von ${BRAND} jederzeit durch Kontaktaufnahme beenden. ${BRAND} behält sich das Recht vor, ein Geschäftskonto je nach Schwere mit oder ohne Vorankündigung zu sperren oder zu löschen, insbesondere bei Verstößen gegen Hygiene- und Lebensmittelsicherheitsvorschriften, wiederholter Nichteinhaltung von Reservierungen oder betrügerischer Nutzung der Plattform.`,
        },
        {
          heading: "13. Geistiges Eigentum",
          text: `Die Marke ${BRAND}, das Logo, die Domain und sämtliche grafischen und softwaretechnischen Elemente der Plattform sind ausschließliches Eigentum von ${COMPANY} und dürfen ohne vorherige Genehmigung nicht reproduziert werden.`,
        },
        { heading: "14. Änderung der AGB", text: `${BRAND} kann diese AGB jederzeit ändern; Geschäfte werden über wesentliche Änderungen über die App oder per E-Mail informiert.` },
        { heading: "15. Anwendbares Recht und Gerichtsstand", text: "Diese AGB unterliegen luxemburgischem Recht. Streitigkeiten im Zusammenhang mit der Nutzung der Plattform unterliegen der Zuständigkeit der Gerichte des Großherzogtums Luxemburg." },
        { heading: "16. Kontakt", text: `Bei Fragen zu diesen AGB: ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
    cookies: {
      title: "Cookie-Richtlinie",
      paragraphs: [
        `${BRAND} verwendet Cookies sowie ähnliche Speichertechnologien — hauptsächlich den lokalen Speicher (localStorage) Ihres Browsers und punktuell den Sitzungsspeicher (sessionStorage, der beim Schließen des Tabs gelöscht wird). Diese Richtlinie beschreibt, welche wir verwenden, zu welchem Zweck und für wie lange.`,
        {
          heading: "1. Technisch notwendige Cookies und Speicher",
          text: "Immer aktiv, ohne Zustimmungspflicht, da für den Betrieb unerlässlich: lastbite_cookie_consent (speichert Ihre Cookie-Wahl, 12 Monate), lastbite-pending-view (Rückkehr zur richtigen Seite nach Klick auf einen Login-Link per E-Mail, einige Minuten), das von unserem Authentifizierungsdienstleister Supabase gesetzte Sitzungstoken (Anmeldung aufrechterhalten).",
        },
        {
          heading: "2. Reichweitenmessungs-Cookies",
          text: "Nur nach ausdrücklicher Zustimmung über das Banner gesetzt: die Google-Analytics-Cookies (u. a. _ga, _ga_*, _gid), die uns eine aggregierte Besuchermessung ermöglichen, bis zu 13 Monate; sowie die Microsoft-Clarity-Cookies (_clck, _clsk), die uns eine aggregierte Analyse der Benutzerfreundlichkeit ermöglichen, bis zu 12 Monate.",
        },
        {
          heading: "3. Werbe-Cookies",
          text: "Nur nach ausdrücklicher Zustimmung über das Banner gesetzt: das Meta-Pixel-Cookie (_fbp), das uns die Erfolgsmessung unserer Werbekampagnen auf Facebook/Instagram ermöglicht, bis zu 3 Monate.",
        },
        {
          heading: "4. Ihre Wahl verwalten",
          text: "Sie können Ihre Wahl jederzeit über den Link „Cookies verwalten“ am Seitenende ändern oder Cookies direkt in Ihren Browser-Einstellungen löschen. Die Ablehnung nicht notwendiger Cookies beeinträchtigt Ihren Zugang zum Dienst nicht — nur die Reichweitenmessung und Werbung sind betroffen.",
        },
      ],
    },
    parrainage: {
      title: "Bedingungen des Empfehlungsprogramms",
      paragraphs: [
        `Diese Bedingungen ergänzen die AGB Kund:innen und regeln das Empfehlungsprogramm von ${BRAND}, herausgegeben von ${COMPANY}, ${ADDRESS}.`,
        {
          heading: "1. Wie das Programm funktioniert",
          text: `Das Programm erlaubt es Nutzer:innen mit bestehendem Konto (den "Werbenden"), Freund:innen ohne Konto (die "geworbenen Nutzer:innen") einzuladen. Sobald die geworbene Person ihre erste Reservierung einer Überraschungstüte auf ${BRAND} abschließt und bezahlt, erhält die werbende Person automatisch einen Gutschein über 2,50 €.`,
        },
        {
          heading: "2. Wie Sie Freund:innen einladen",
          text: "Teilen Sie Ihren persönlichen Empfehlungslink über den Tab „Profil“ (Banner „Gemeinsam ist besser“) oder über „Kontoeinstellungen“ > „Freunde einladen“. Ihre Freund:innen müssen diesen Link zur Registrierung verwenden — eine Registrierung ohne diesen Link begründet keinen Anspruch auf einen Gutschein.",
        },
        {
          heading: "3. Teilnahmebedingungen",
          text: "Das Programm steht nur Personen offen, die noch nie eine bezahlte Reservierung auf unserer Plattform abgeschlossen haben. Eine Selbstempfehlung ist ausgeschlossen. Der Gutschein wird automatisch gutgeschrieben, ohne weiteres Zutun der werbenden oder geworbenen Person.",
        },
        {
          heading: "4. Einlösung des Gutscheins",
          text: `Der Gutschein wird automatisch (vom fälligen Betrag abgezogen) bei der nächsten kostenpflichtigen Reservierung der werbenden Person auf ${BRAND} angewendet — er kann nicht als alternative Zahlungsmethode gewählt, übertragen, weiterverkauft oder gegen Geld eingetauscht werden. Zum Zeitpunkt dieser Bedingungen haben Empfehlungsgutscheine kein Ablaufdatum; wir würden Sie vor einer Änderung dieser Regelung informieren.`,
        },
        {
          heading: "5. Änderung und Beendigung des Programms",
          text: `${BRAND} kann das Empfehlungsprogramm jederzeit ändern, aussetzen oder beenden. Bei Aussetzung oder Beendigung werden keine neuen Gutscheine mehr ausgestellt, bereits gutgeschriebene Gutscheine bleiben jedoch normal nutzbar.`,
        },
        {
          heading: "6. Missbrauch",
          text: `${BRAND} behält sich das Recht vor, die Teilnahme einer Person und gegebenenfalls deren Konto bei betrügerischer oder missbräuchlicher Nutzung des Programms zu sperren (Fake-Konten, organisierte Kreuzempfehlungen zwischen Konten derselben Person usw.).`,
        },
        {
          heading: "7. Personenbezogene Daten",
          text: "Die für den Betrieb des Programms erforderlichen Daten (verwendeter Empfehlungslink, Verknüpfung zwischen dem Konto der werbenden und der geworbenen Person) werden gemäß unserer Datenschutzrichtlinie verarbeitet.",
        },
        { heading: "8. Kontakt", text: `Für Fragen zum Empfehlungsprogramm: ${CONTACT} — ${COMPANY}, ${ADDRESS}.` },
      ],
    },
  },
};

export default function LegalModal({ type, onClose }) {
  const { lang } = useI18n();
  const [closing, setClosing] = useState(false);
  function requestClose() {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 220);
  }

  if (!type) return null;
  const content = (CONTENT[lang] || CONTENT.fr)[type];
  if (!content) return null;

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && requestClose()}
      className={`overlay ${closing ? "closing" : "open"}`}
    >
      <div className="modal wide">
        <button onClick={requestClose} className="close">
          ✕
        </button>
        <h2>{content.title}</h2>
        {content.paragraphs.map((p, i) =>
          typeof p === "string" ? (
            <p key={i} className="desc">
              {linkify(p)}
            </p>
          ) : (
            <div key={i} style={{ marginTop: 16 }}>
              <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 16, fontWeight: 560 }}>{p.heading}</h3>
              <p className="desc">{linkify(p.text)}</p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
