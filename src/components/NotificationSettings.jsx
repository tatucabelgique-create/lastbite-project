import { useEffect, useState } from "react";
import { isPushSupported, getCurrentSubscription, subscribeToPush, unsubscribeFromPush } from "@shared/lib/push";
import { getDailyReminderDays, setDailyReminderDays } from "@shared/lib/dailyReminders";

const DAYS = [
  { iso: 1, label: "Lun" },
  { iso: 2, label: "Mar" },
  { iso: 3, label: "Mer" },
  { iso: 4, label: "Jeu" },
  { iso: 5, label: "Ven" },
  { iso: 6, label: "Sam" },
  { iso: 7, label: "Dim" },
];

// Modal réglages notifications : activer/désactiver le push (favoris →
// nouveau panier) + choisir les jours du rappel quotidien. Un seul écran
// plutôt que 2 composants séparés comme relief.lu (NotificationToggle.jsx +
// DailyReminders.jsx) — LastBite n'a pas encore de page "mon compte" où les
// répartir, ça resterait de toute façon ouvert ensemble ici.
export default function NotificationSettings({ user, onClose }) {
  const [closing, setClosing] = useState(false);
  const [supported] = useState(() => isPushSupported());
  const [subscribed, setSubscribed] = useState(null); // null = pas encore vérifié
  const [days, setDays] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!supported) {
      setSubscribed(false);
      return;
    }
    getCurrentSubscription().then((sub) => setSubscribed(!!sub));
    getDailyReminderDays(user.id)
      .then(setDays)
      .catch(() => {});
  }, [supported, user.id]);

  function requestClose() {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 220);
  }

  async function handleTogglePush() {
    setBusy(true);
    setMsg(null);
    try {
      if (subscribed) {
        await unsubscribeFromPush();
        setSubscribed(false);
      } else {
        await subscribeToPush(user.id);
        setSubscribed(true);
      }
    } catch (err) {
      setMsg({
        type: "error",
        text:
          err.message === "permission-denied"
            ? "Autorisation refusée — active les notifications pour LastBite dans les réglages de ton navigateur."
            : "Erreur, réessaie.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function toggleDay(iso) {
    const next = days.includes(iso) ? days.filter((d) => d !== iso) : [...days, iso].sort((a, b) => a - b);
    setDays(next);
    try {
      await setDailyReminderDays(user.id, next);
    } catch {
      setMsg({ type: "error", text: "Erreur lors de l'enregistrement." });
    }
  }

  return (
    <div className={`overlay ${closing ? "closing" : "open"}`} onClick={(e) => e.target === e.currentTarget && requestClose()}>
      <div className="modal">
        <button type="button" className="close" onClick={requestClose}>
          ✕
        </button>
        <h2>Notifications</h2>
        <p className="desc">Reçois une alerte dès qu'un de tes commerçants favoris publie un nouveau panier.</p>

        {!supported && <p className="error-msg">Les notifications ne sont pas prises en charge par ce navigateur.</p>}

        {supported && (
          <>
            <button type="button" className="btn block" disabled={busy || subscribed === null} onClick={handleTogglePush}>
              {subscribed === null ? "…" : subscribed ? "Désactiver les notifications" : "Activer les notifications"}
            </button>

            {subscribed && (
              <div className="field" style={{ marginTop: 20 }}>
                <label>Rappel quotidien les</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {DAYS.map((d) => (
                    <button
                      key={d.iso}
                      type="button"
                      className={`filter-pill ${days.includes(d.iso) ? "active" : ""}`}
                      onClick={() => toggleDay(d.iso)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        {msg && <p className={msg.type === "error" ? "error-msg" : "success-msg"}>{msg.text}</p>}
      </div>
    </div>
  );
}
