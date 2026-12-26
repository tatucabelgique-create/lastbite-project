import { useState } from "react";

const STEP_ICONS = ["👤", "🔗", "🔔", "✅"];

// "Inviter des amis" — voir db/schema-24-referral-vouchers.sql et
// lib/referral.js. Redesigné façon TGTG (captures fournies par
// l'utilisateur) : photo + CTA simple (plus de champ lien visible, le
// partage natif/presse-papier suffit), lien "Voir les conditions
// complètes" (ouvre LegalModal type="parrainage" — texte propre à
// LastBite, PAS une copie des conditions TGTG envoyées en référence par
// l'utilisateur : adapté au fonctionnement réel du programme ici, sans
// date d'expiration ni restriction géographique puisque notre système n'en
// applique aucune), section "Comment ça marche" à 4 étapes. Le lien pointe
// directement vers /app/?ref=<son id> : capturé par captureReferralParam()
// (PwaRoot.jsx) au prochain montage de l'ami, puis rattaché à son profil
// dès qu'il se connecte (claimReferral(), useAppCore.js).
export default function InviteFriendsScreen({ t, userId, onClose, onOpenLegal, onOpenNotifications }) {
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
      // refusée) — rien d'autre à proposer ici, pas de champ texte en repli
      // (design volontairement épuré, voir capture TGTG).
    }
  }

  const steps = [
    { title: t("pwa.referral.step1Title"), text: t("pwa.referral.step1Text") },
    { title: t("pwa.referral.step2Title"), text: t("pwa.referral.step2Text") },
    { title: t("pwa.referral.step3Title"), text: t("pwa.referral.step3Text"), link: t("pwa.referral.step3Link"), onLink: onOpenNotifications },
    { title: t("pwa.referral.step4Title"), text: t("pwa.referral.step4Text") },
  ];

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.referral.title")}</h2>
      </div>
      <div className="reservations-screen-body">
        <div className="referral-hero-panel">
          <h2>{t("pwa.referral.heading")}</h2>
          <p className="page-sub" style={{ color: "var(--ink-dim)" }}>
            {t("pwa.referral.text")}
          </p>
          <div
            className="referral-hero-photo"
            style={{ backgroundImage: "url('https://images.pexels.com/photos/8165323/pexels-photo-8165323.jpeg?auto=compress&cs=tinysrgb&w=800')" }}
          />
          <button type="button" className="btn block" onClick={handleShare}>
            {copied ? t("pwa.referral.copied") : t("pwa.referral.share")}
          </button>
          <button type="button" className="link-btn" style={{ display: "block", margin: "12px auto 0" }} onClick={() => onOpenLegal("parrainage")}>
            {t("pwa.referral.terms")}
          </button>
        </div>

        <h3 className="settings-section-title" style={{ marginTop: 24 }}>
          {t("pwa.referral.howItWorks")}
        </h3>
        <div className="panel">
          {steps.map((step, i) => (
            <div key={i} className="referral-step-row">
              <span className="referral-step-icon">{STEP_ICONS[i]}</span>
              <div>
                <b>{step.title}</b>
                <p className="page-sub" style={{ margin: "2px 0 0" }}>
                  {step.text}
                  {step.link && (
                    <>
                      {" "}
                      <button type="button" className="link-btn" onClick={step.onLink}>
                        {step.link}
                      </button>
                    </>
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
