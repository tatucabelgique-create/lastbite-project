// Splash de chargement PWA — icône LB en ballon 3D qui tourne ("comme la
// terre", demande explicite de l'utilisateur), pas un simple aplatissement
// 2D (un rotateY sur une image plate s'aplatit à 90°/270° et lit comme une
// carte qui se retourne, pas une sphère).
//
// Technique : un cylindre de fines tranches (SLICES) disposées via
// rotateY + translateZ (CSS 3D réel, transform-style: preserve-3d), qui
// tourne en continu. Seules les tranches de la face avant affichent le
// logo (mappé 1:1, sans étirement — contrairement à une 1ère version qui
// étirait l'image carrée sur toute la circonférence et déformait les
// lettres, retour utilisateur "le lettrage est deformé") ; le reste du
// globe reste uni, comme un vrai ballon avec un logo imprimé dessus.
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
  const iconUrl = `${import.meta.env.BASE_URL}icon-192.png`;

  return (
    <div className="pwa-splash">
      <div className="pwa-splash-stage">
        <div className="pwa-splash-globe">
          {Array.from({ length: SLICES }, (_, i) => {
            // Distance angulaire (en nombre de tranches) par rapport à la
            // tranche 0 — la plus proche de la caméra au repos — en tenant
            // compte du rebouclage (tranche SLICES-1 adjacente à 0).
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
                        backgroundImage: `url(${iconUrl})`,
                        backgroundSize: `${LOGO_WIDTH}px ${DIAMETER}px`,
                        backgroundPositionX: -((offset + FRONT_HALF) * SLICE_WIDTH),
                        // Opacité réduite sur l'image entière (fond navy +
                        // lettres honey) plutôt que recréer le texte en CSS :
                        // le fond navy de l'icône se fond dans le navy de la
                        // page (aucune différence visible), et seules les
                        // lettres honey se retrouvent affaiblies vers le
                        // navy derrière — effet "honey en transparence dans
                        // le navy" demandé, sans dupliquer le dessin du logo.
                        opacity: 0.5,
                      }
                    : null),
                }}
              />
            );
          })}
        </div>
        <div className="pwa-splash-shading" />
      </div>
    </div>
  );
}
