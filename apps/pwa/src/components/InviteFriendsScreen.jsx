import { useState } from "react";

// "Inviter des amis" (Profil → Gestion de compte) — voir
// db/schema-24-referral-vouchers.sql et lib/referral.js. Le lien pointe
// directement vers /app/?ref=<son id> : capturé par captureReferralParam()
// (PwaRoot.jsx) au prochain montage de l'ami, puis rattaché à son profil
// dès qu'il se connecte (claimReferral(), useAppCore.js). Partage natif si
// possible (même repli que InstallPrompt.jsx pour l'installation), sinon
// copie dans le presse-papier.
export default function InviteFriendsScreen({ t, userId, onClose }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/app/?ref=${userId}`;

  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ text: t("pwa.referral.shareText"), url: link });
        return;
      } catch {
        // Partage annulé par l'utilisateur — pas une erreur, rien à faire.
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papier indisponible (contexte non sécurisé, permission
      // refusée) — le lien reste visible et sélectionnable à la main.
    }
  }

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.referral.title")}</h2>
      </div>
      <div className="reservations-screen-body">
        <div className="panel">
          <h2 style={{ marginBottom: 10 }}>{t("pwa.referral.heading")}</h2>
          <p className="page-sub" style={{ color: "var(--ink-dim)" }}>
            {t("pwa.referral.text")}
          </p>
          <div className="field" style={{ marginTop: 14 }}>
            <input type="text" readOnly value={link} onFocus={(e) => e.target.select()} />
          </div>
          <button type="button" className="btn block" style={{ marginTop: 10 }} onClick={handleShare}>
            {copied ? t("pwa.referral.copied") : t("pwa.referral.share")}
          </button>
        </div>
      </div>
    </div>
  );
}
