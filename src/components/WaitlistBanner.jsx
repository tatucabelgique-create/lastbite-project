import { useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";
import { joinWaitlist } from "@shared/lib/waitlist";

// Affiché (App.jsx) quand aucun commerçant vérifié n'est à moins d'~25 km
// du lieu sélectionné — "pas encore dans ma ville", pas "rien à vendre
// aujourd'hui" (voir isCovered, App.jsx). Même composant web + PWA.
export default function WaitlistBanner({ cityQuery, lat, lng }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("loading");
    try {
      await joinWaitlist({ email, cityQuery, lat, lng });
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="panel waitlist-panel">
        <h2 style={{ marginBottom: 10 }}>{t("waitlist.successTitle")}</h2>
        <p className="page-sub" style={{ marginBottom: 0, color: "var(--ink-dim)" }}>
          {t("waitlist.successText")}
        </p>
      </div>
    );
  }

  return (
    <div className="panel waitlist-panel">
      <h2 style={{ marginBottom: 10 }}>{t("waitlist.title")}</h2>
      <p className="page-sub" style={{ marginBottom: 0, color: "var(--ink-dim)" }}>
        {t("waitlist.text")}
      </p>
      <form className="waitlist-form" onSubmit={handleSubmit}>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("waitlist.emailPlaceholder")}
        />
        <button type="submit" className="btn" disabled={status === "loading"}>
          {t("waitlist.cta")}
        </button>
      </form>
      {status === "error" && <p className="error-msg">{t("waitlist.error")}</p>}
    </div>
  );
}
