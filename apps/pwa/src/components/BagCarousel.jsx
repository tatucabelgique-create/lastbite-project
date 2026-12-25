import BagCard from "@shared/components/BagCard.jsx";

// Rangée de cartes en défilement horizontal (onglet Découvrir de la PWA
// installée uniquement — voir App.jsx, useIsStandalone) — même BagCard que
// la grille web, juste disposé en carrousel façon app TGTG plutôt qu'en
// grille.
export default function BagCarousel({ title, bags, onReserve, ratings, favoriteIds, onToggleFavorite }) {
  if (!bags.length) return null;

  return (
    <section className="bag-carousel">
      <div className="bag-carousel-head">
        <h2>{title}</h2>
      </div>
      <div className="bag-carousel-row">
        {bags.map((bag) => (
          <div className="bag-carousel-item" key={bag.id}>
            <BagCard
              bag={bag}
              onReserve={onReserve}
              rating={ratings[bag.merchant_id]}
              isFavorite={favoriteIds.has(bag.merchant_id)}
              onToggleFavorite={onToggleFavorite}
              showReserveButton
            />
          </div>
        ))}
      </div>
    </section>
  );
}
