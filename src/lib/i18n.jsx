import { createContext, useContext, useState } from "react";

// Dictionnaire minimal fr/de — même pattern que relief.lu (src/lib/i18n.jsx),
// juste beaucoup plus petit pour l'instant (Phase 4). S'étoffera au fil des
// phases suivantes (inscription, réservation, etc.).
const DICT = {
  fr: {
    "app.loading": "Chargement…",
    "app.empty": "Aucun sachet disponible pour l'instant.",
    "app.heroTitle": "Le bon repas, au bon prix, avant qu'il ne soit trop tard.",
    "app.heroSub": "Réserve les invendus des commerces près de chez toi.",
    "mission.title": "Pourquoi LastBite ?",
    "mission.text":
      "LastBite réunit les commerces qui ont des invendus et celles et ceux qui veulent bien manger sans gaspiller, en Belgique, en France et en Allemagne.",
    "bag.pickup": "Retrait",
    "cookies.text": "Nous utilisons uniquement des cookies techniques nécessaires au fonctionnement du site pour l'instant.",
    "cookies.decline": "Refuser",
    "cookies.accept": "OK",

    "common.nearMe": "Près de chez toi",
    "common.searchCities": "Bruxelles, Paris, Berlin…",
    "common.clear": "Effacer",
    "common.locating": "Localisation…",
    "common.useCurrentLocation": "Utiliser l'emplacement actuel",
    "common.list": "Liste",
    "common.map": "Carte",
    "common.discover": "Découvrir",
    "common.browse": "Parcourir",
    "common.favorites": "Favoris",
    "common.profile": "Profil",
    "common.help": "Aide",
    "common.logout": "Se déconnecter",
    "common.login": "Se connecter",
    "common.admin": "Admin",
    "common.registerBusiness": "Inscrivez votre commerce",
    "common.partnerLogin": "Espace partenaire",
    "common.legalMentions": "Mentions légales",
    "common.confidentiality": "Confidentialité",
    "common.cguClients": "CGU Clients",
    "common.cookies": "Cookies",

    "category.all": "Tout",
    "category.meals": "Repas",
    "category.bakery": "Boulangerie",
    "category.grocery": "Épicerie",
    "category.now": "À récupérer maintenant",

    "pwa.locationSelected": "Lieu sélectionné",
    "pwa.nearbyTop": "Les tops à proximité",
    "pwa.closingSoon": "À sauver avant qu'il ne soit trop tard",
    "pwa.searchPlacesOffers": "Rechercher des lieux et des offres",
    "pwa.category": "Catégorie",
    "pwa.sortDistance": "Trier : Distance",
    "pwa.sortClosing": "Trier : Ferme bientôt",
    "pwa.myFavorites": "Mes favoris",
    "pwa.restockNew": "Nouveau",
    "pwa.restockTitle": "Épuisé ? Recevoir une notification",
    "pwa.restockText": "Ne manque pas le retour des paniers de tes commerçants favoris.",
    "pwa.noFavorites": "Aucun favori pour l'instant — le cœur ♡ sur une carte ajoute son commerçant ici.",
    "pwa.loggedInAs": "Connecté en tant que",
    "pwa.notifications": "🔔 Notifications",
    "pwa.loginPrompt": "Connecte-toi pour sauvegarder tes favoris et laisser des avis.",
    "pwa.merchantSpace": "Espace commerçant",
    "pwa.language": "Langue",
    "pwa.faqTitle": "Questions fréquentes",
    "pwa.contactUs": "Nous contacter",
    "pwa.legalInfo": "Informations légales",

    "pwa.faq.q1": "Comment fonctionne LastBite ?",
    "pwa.faq.a1":
      "Parcours les paniers disponibles autour de toi, réserve et règle ta commande en quelques clics sur l'application, puis récupère ton panier en boutique sur le créneau indiqué.",
    "pwa.faq.q2": "Quels sont les moyens de paiement acceptés ?",
    "pwa.faq.a2":
      "Le règlement s'effectue directement en ligne de manière sécurisée au moment de ta réservation. Aucun paiement n'est à prévoir sur place lors du retrait.",
    "pwa.faq.q3": "Comment récupérer ma commande en boutique ?",
    "pwa.faq.a3":
      "Présente-toi en boutique durant le créneau indiqué muni de ton code de retrait. Le commerçant le valide instantanément sur son espace et te remet ton panier en toute simplicité.",
    "pwa.faq.q4": "Je suis commerçant, comment devenir partenaire ?",
    "pwa.faq.a4": "Clique simplement sur le bouton \"Inscrivez votre commerce\" : l'inscription ne prend que quelques minutes.",
    "pwa.faq.q5": "Puis-je modifier ou annuler ma réservation ?",
    "pwa.faq.a5":
      "Oui, jusqu'à 2 heures avant le début du créneau de retrait. Tu peux annuler directement depuis ton compte pour obtenir un remboursement intégral. Passé ce délai, le commerçant a déjà préparé ton panier : l'annulation n'est donc plus possible. En revanche, si le commerçant doit annuler de son côté, tu es remboursé(e) automatiquement.",
  },
  de: {
    "app.loading": "Wird geladen…",
    "app.empty": "Momentan keine verfügbaren Tüten.",
    "app.heroTitle": "Die gute Mahlzeit, zum guten Preis, bevor es zu spät ist.",
    "app.heroSub": "Reserviere unverkaufte Lebensmittel von Geschäften in deiner Nähe.",
    "mission.title": "Warum LastBite?",
    "mission.text":
      "LastBite bringt Geschäfte mit überschüssigen Lebensmitteln und Menschen zusammen, die gut essen wollen, ohne zu verschwenden — in Belgien, Frankreich und Deutschland.",
    "bag.pickup": "Abholung",
    "cookies.text": "Wir verwenden derzeit nur technisch notwendige Cookies für den Betrieb der Website.",
    "cookies.decline": "Ablehnen",
    "cookies.accept": "OK",

    "common.nearMe": "In deiner Nähe",
    "common.searchCities": "Brüssel, Paris, Berlin…",
    "common.clear": "Löschen",
    "common.locating": "Standort wird ermittelt…",
    "common.useCurrentLocation": "Aktuellen Standort verwenden",
    "common.list": "Liste",
    "common.map": "Karte",
    "common.discover": "Entdecken",
    "common.browse": "Durchsuchen",
    "common.favorites": "Favoriten",
    "common.profile": "Profil",
    "common.help": "Hilfe",
    "common.logout": "Abmelden",
    "common.login": "Anmelden",
    "common.admin": "Admin",
    "common.registerBusiness": "Geschäft registrieren",
    "common.partnerLogin": "Partnerbereich",
    "common.legalMentions": "Impressum",
    "common.confidentiality": "Datenschutz",
    "common.cguClients": "AGB Kunden",
    "common.cookies": "Cookies",

    "category.all": "Alles",
    "category.meals": "Mahlzeiten",
    "category.bakery": "Bäckerei",
    "category.grocery": "Lebensmittel",
    "category.now": "Jetzt abholbereit",

    "pwa.locationSelected": "Ausgewählter Ort",
    "pwa.nearbyTop": "Die Top-Angebote in deiner Nähe",
    "pwa.closingSoon": "Rette sie, bevor es zu spät ist",
    "pwa.searchPlacesOffers": "Orte und Angebote durchsuchen",
    "pwa.category": "Kategorie",
    "pwa.sortDistance": "Sortieren: Entfernung",
    "pwa.sortClosing": "Sortieren: Schließt bald",
    "pwa.myFavorites": "Meine Favoriten",
    "pwa.restockNew": "Neu",
    "pwa.restockTitle": "Ausverkauft? Benachrichtigung erhalten",
    "pwa.restockText": "Verpasse nicht die Rückkehr der Tüten deiner Lieblingsgeschäfte.",
    "pwa.noFavorites": "Noch keine Favoriten — das Herz ♡ auf einer Karte fügt das Geschäft hier hinzu.",
    "pwa.loggedInAs": "Angemeldet als",
    "pwa.notifications": "🔔 Benachrichtigungen",
    "pwa.loginPrompt": "Melde dich an, um deine Favoriten zu speichern und Bewertungen abzugeben.",
    "pwa.merchantSpace": "Händlerbereich",
    "pwa.language": "Sprache",
    "pwa.faqTitle": "Häufig gestellte Fragen",
    "pwa.contactUs": "Kontaktiere uns",
    "pwa.legalInfo": "Rechtliche Hinweise",

    "pwa.faq.q1": "Wie funktioniert LastBite?",
    "pwa.faq.a1":
      "Du durchstöberst die verfügbaren Tüten in deiner Nähe, reservierst und bezahlst direkt in der App und holst deine Tüte dann im Laden zur angegebenen Zeit ab.",
    "pwa.faq.q2": "Wie bezahle ich?",
    "pwa.faq.a2": "Die Bezahlung erfolgt direkt und sicher online bei der Reservierung. Bei der Abholung ist keine Zahlung mehr nötig.",
    "pwa.faq.q3": "Wie hole ich meine Tüte ab?",
    "pwa.faq.a3": "Gehe zur angegebenen Zeit ins Geschäft und zeige deinen Abholcode: er wird eingegeben und deine Reservierung erscheint sofort.",
    "pwa.faq.q4": "Ich bin Händler, wie kann ich mitmachen?",
    "pwa.faq.a4": "Melde dein Geschäft direkt über den Button \"Geschäft registrieren\" an — dauert nur wenige Minuten.",
    "pwa.faq.q5": "Kann ich meine Reservierung stornieren?",
    "pwa.faq.a5":
      "Ja, bis zu 2 Stunden vor der Abholzeit, direkt über dein Konto — du wirst vollständig erstattet. Danach ist keine Stornierung mehr möglich: das Geschäft hat deine Tüte schon zurückgelegt. Storniert das Geschäft, wirst du automatisch erstattet.",
  },
};

const LangContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLang] = useState("fr");
  function t(key) {
    return (DICT[lang] && DICT[lang][key]) || key;
  }
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useI18n() {
  return useContext(LangContext);
}
