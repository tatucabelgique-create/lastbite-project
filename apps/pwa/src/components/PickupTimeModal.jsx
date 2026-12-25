import { useEffect, useRef } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const ITEM_HEIGHT = 44;
// Nombre de lignes visibles autour de la ligne centrale sélectionnée —
// doit rester impair pour qu'une ligne tombe exactement au milieu.
const VISIBLE_ROWS = 5;
const PAD_ROWS = Math.floor(VISIBLE_ROWS / 2);

// Molette d'heures façon "time picker" natif (scroll-snap + ligne centrale
// surlignée) — demande explicite de l'utilisateur de reproduire le même
// design que la capture TGTG fournie pour le filtre "Heure de collecte".
function HourWheel({ value, onChange }) {
  const ref = useRef(null);
  const settleTimer = useRef(null);
  const isUserScroll = useRef(false);

  // Recentre la molette sur `value` quand il change depuis l'extérieur
  // (ex: ouverture de la modale) — jamais pendant que l'utilisateur est en
  // train de faire défiler, sinon ça lutte contre son geste.
  useEffect(() => {
    if (!ref.current || isUserScroll.current) return;
    ref.current.scrollTo({ top: value * ITEM_HEIGHT, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  }, [value]);

  function handleScroll() {
    isUserScroll.current = true;
    clearTimeout(settleTimer.current);
    // Pas d'évènement "scroll end" fiable multi-navigateurs — on détecte la
    // fin du défilement par un court silence sans nouvel évènement scroll.
    settleTimer.current = setTimeout(() => {
      isUserScroll.current = false;
      const index = Math.round(ref.current.scrollTop / ITEM_HEIGHT);
      const clamped = Math.min(HOURS.length - 1, Math.max(0, index));
      ref.current.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: "smooth" });
      if (clamped !== value) onChange(clamped);
    }, 120);
  }

  return (
    <div className="hour-wheel-col">
      <div className="hour-wheel-highlight" aria-hidden="true" />
      <div className="hour-wheel" ref={ref} onScroll={handleScroll}>
        <div style={{ height: PAD_ROWS * ITEM_HEIGHT }} />
        {HOURS.map((h) => (
          <div key={h} className={`hour-wheel-item ${h === value ? "active" : ""}`}>
            {String(h).padStart(2, "0")}:00
          </div>
        ))}
        <div style={{ height: PAD_ROWS * ITEM_HEIGHT }} />
      </div>
    </div>
  );
}

export default function PickupTimeModal({ day, from, to, onDayChange, onFromChange, onToChange, onClear, onClose }) {
  const { t } = useI18n();
  const hasFilter = day != null;

  return (
    <div className="category-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="category-modal">
        <div className="category-modal-header">
          <h2>{t("pwa.pickupTime")}</h2>
          <button type="button" className="category-modal-close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="category-modal-body">
          <div className="pickup-day-row">
            <button type="button" className={`pickup-day-btn ${day === "today" ? "active" : ""}`} onClick={() => onDayChange("today")}>
              {t("pwa.today")}
            </button>
            <button type="button" className={`pickup-day-btn ${day === "tomorrow" ? "active" : ""}`} onClick={() => onDayChange("tomorrow")}>
              {t("pwa.tomorrow")}
            </button>
          </div>
          <div className="hour-wheel-row">
            <HourWheel value={from} onChange={onFromChange} />
            <span className="hour-wheel-sep">{t("pwa.pickupTimeTo")}</span>
            <HourWheel value={to} onChange={onToChange} />
          </div>
        </div>
        <div className="category-modal-footer">
          <button type="button" className="btn secondary" disabled={!hasFilter} onClick={onClear}>
            {t("common.clearFilters")}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t("common.apply")}
          </button>
        </div>
      </div>
    </div>
  );
}
