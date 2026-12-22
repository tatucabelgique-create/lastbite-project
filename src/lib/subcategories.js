// Taxonomie des sous-catégories de panier — filtre détaillé "Catégorie" de
// l'onglet Parcourir de la PWA, reproduisant la structure groupes/pastilles
// du filtre réel de TGTG (capture d'écran fournie par l'utilisateur).
//
// Chaque item porte la catégorie principale (bags.category) à laquelle il se
// rattache : le formulaire de publication commerçant (MerchantDashboard.jsx)
// ne propose que les sous-catégories de la catégorie choisie. Émoji réels,
// pas de photos (retour explicite de l'utilisateur sur les icônes de
// catégorie : "je ne veux pas de photos je veux du vrai icones/emotj").
//
// labelFr : utilisé tel quel côté tableau de bord commerçant, qui n'est pas
// encore internationalisé (comme le reste de ses champs, en dur en français).
// labelKey : clé i18n fr/de utilisée côté PWA cliente (src/lib/i18n.jsx).
export const SUBCATEGORY_GROUPS = [
  {
    key: "meals",
    labelKey: "subcat.group.meals",
    labelFr: "Plats préparés",
    category: "restaurant",
    items: [
      { key: "pizza", labelKey: "subcat.pizza", labelFr: "Pizza", emoji: "🍕" },
      { key: "poulet", labelKey: "subcat.poulet", labelFr: "Poulet", emoji: "🍗" },
      { key: "petit_dejeuner", labelKey: "subcat.breakfast", labelFr: "Petit déjeuner", emoji: "🍳" },
      { key: "sushi", labelKey: "subcat.sushi", labelFr: "Sushis & sashimis", emoji: "🍣" },
      { key: "bowls", labelKey: "subcat.bowls", labelFr: "Bowls", emoji: "🥗" },
      { key: "cuisine_asiatique", labelKey: "subcat.asian", labelFr: "Cuisine asiatique", emoji: "🍜" },
      { key: "plats_varies", labelKey: "subcat.varied", labelFr: "Plats variés", emoji: "🍱" },
    ],
  },
  {
    key: "bakery",
    labelKey: "subcat.group.bakery",
    labelFr: "Boulangerie",
    category: "boulangerie",
    items: [
      { key: "pain", labelKey: "subcat.bread", labelFr: "Pain", emoji: "🍞" },
      { key: "patisserie_sucree", labelKey: "subcat.sweetPastry", labelFr: "Pâtisseries sucrées", emoji: "🥐" },
      { key: "patisserie_salee", labelKey: "subcat.savoryPastry", labelFr: "Pâtisseries salées", emoji: "🥪" },
      { key: "donuts", labelKey: "subcat.donuts", labelFr: "Donuts", emoji: "🍩" },
      { key: "biscuits", labelKey: "subcat.cookies", labelFr: "Biscuits & cookies", emoji: "🍪" },
      { key: "assortiment_boulangerie", labelKey: "subcat.bakeryAssortment", labelFr: "Assortiment boulangerie", emoji: "🥖" },
    ],
  },
  {
    key: "grocery",
    labelKey: "subcat.group.grocery",
    labelFr: "Épicerie",
    category: "epicerie",
    items: [
      { key: "viandes_poissons", labelKey: "subcat.meatFish", labelFr: "Viandes & poissons", emoji: "🥩" },
      { key: "fruits_legumes", labelKey: "subcat.produce", labelFr: "Fruits & légumes", emoji: "🥦" },
      { key: "produits_laitiers", labelKey: "subcat.dairy", labelFr: "Produits laitiers & fromages", emoji: "🧀" },
      { key: "epicerie_seche", labelKey: "subcat.pantry", labelFr: "Essentiels du placard", emoji: "🥫" },
      { key: "boissons", labelKey: "subcat.drinks", labelFr: "Boissons", emoji: "🧃" },
      { key: "assortiment_epicerie", labelKey: "subcat.groceryAssortment", labelFr: "Assortiment épicerie", emoji: "🛒" },
    ],
  },
  {
    key: "other",
    labelKey: "subcat.group.other",
    labelFr: "Snacks & occasions",
    category: "autre",
    items: [
      { key: "bubble_tea", labelKey: "subcat.bubbleTea", labelFr: "Bubble tea", emoji: "🧋" },
      { key: "snacks_varies", labelKey: "subcat.snacks", labelFr: "Snacks sucrés & salés", emoji: "🍿" },
      { key: "noel", labelKey: "subcat.christmas", labelFr: "Noël", emoji: "🎄" },
    ],
  },
];

export function subcategoriesForCategory(category) {
  const group = SUBCATEGORY_GROUPS.find((g) => g.category === category);
  return group ? group.items : [];
}
