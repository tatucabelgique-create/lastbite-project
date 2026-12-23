// Splash de chargement PWA — icône LB en ballon 3D qui tourne ("comme la
// terre"), avec en plus un axe légèrement incliné ("tourne ... egalement
// sur elle meme" — demande explicite de l'utilisateur : la simple
// rotation verticale paraissait trop plate/mécanique, façon plateau
// tournant). L'inclinaison fixe (.pwa-splash-tilt) imite l'axe incliné de
// la Terre : le globe tourne toujours autour de son propre axe
// (rotateY, inchangé), mais cet axe n'est plus parfaitement vertical.
//
// Technique de base (inchangée) : un cylindre de fines tranches (SLICES)
// disposées via rotateY + translateZ (CSS 3D réel, transform-style:
// preserve-3d), qui tourne en continu. Seules les tranches de la face
// avant affichent le logo (mappé 1:1, sans étirement — contrairement à
// une 1ère version qui étirait l'image carrée sur toute la circonférence
// et déformait les lettres, retour utilisateur "le lettrage est
// deformé") ; le reste du globe reste uni, comme un vrai ballon avec un
// logo imprimé dessus.
const SLICES = 40;
const DIAMETER = 96; // px — même taille que l'ancienne icône statique
const RADIUS = DIAMETER / 2;
const SLICE_ANGLE = 360 / SLICES;
// Corde du polygone à SLICES côtés inscrit dans le cercle de rayon RADIUS.
const SLICE_WIDTH = 2 * RADIUS * Math.sin(Math.PI / SLICES);
// Nombre de tranches couvrant la face avant pour que leur largeur cumulée
// colle à peu près à DIAMETER — le logo (carré) s'y mappe donc sans
// étirement notable, au lieu d'être déroulé sur toute la circonférence.
const FRONT_SLICES = Math.max(1, Math.round(DIAMETER / SLICE_WIDTH));
const LOGO_WIDTH = FRONT_SLICES * SLICE_WIDTH;
const FRONT_HALF = Math.floor(FRONT_SLICES / 2);

export default function PwaSplash() {
  // Tracé seul (fill="none", juste le contour honey) plutôt que l'icône
  // pleine (icon-192.png, lettres remplies) — retour utilisateur : "les
  // lettre doivent etre ... uniquement le tracé des lettres", pas un
  // remplissage honey même en transparence (déjà essayé, rejeté : "les
  // lettres sont pleines"). Fichier dédié au splash, icon-192.png reste
  // inchangée pour l'icône d'app/favicon.
  const iconUrl = `${import.meta.env.BASE_URL}splash-lb-outline.svg`;

  return (
    <div className="pwa-splash">
      <div className="pwa-splash-stage">
        <div className="pwa-splash-tilt">
          <div className="pwa-splash-globe">
            {Array.from({ length: SLICES }, (_, i) => {
              // Distance angulaire (en nombre de tranches) par rapport à la
              // tranche 0 — la plus proche de la caméra au repos — en
              // tenant compte du rebouclage (tranche SLICES-1 adjacente à 0).
              const offset = i <= SLICES / 2 ? i : i - SLICES;
              const isFront = Math.abs(offset) <= FRONT_HALF;
              return (
                <div
                  key={i}
                  className="pwa-splash-slice"
                  style={{
                    width: SLICE_WIDTH,
                    height: DIAMETER,
                    left: RADIUS - SLICE_WIDTH / 2,
                    transform: `rotateY(${i * SLICE_ANGLE}deg) translateZ(${RADIUS}px)`,
                    ...(isFront
                      ? {
                          // 2 couches : le tracé du logo par-dessus le même
                          // dégradé paper->navy que le reste du ballon (posé
                          // par défaut via .pwa-splash-slice) — sans la 2e
                          // valeur ici, cette règle CSS par défaut serait
                          // écrasée plutôt que complétée.
                          backgroundImage: `url(${iconUrl}), linear-gradient(to bottom, var(--paper), var(--navy) 90%)`,
                          backgroundSize: `${LOGO_WIDTH}px ${DIAMETER}px, 100% 100%`,
                          backgroundPosition: `${-((offset + FRONT_HALF) * SLICE_WIDTH)}px 0, 0 0`,
                        }
                      : null),
                  }}
                />
              );
            })}
          </div>
        </div>
        <div className="pwa-splash-shading" />
      </div>
    </div>
  );
}
