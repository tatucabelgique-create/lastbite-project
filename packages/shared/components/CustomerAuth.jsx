import { useState } from "react";
import { sendMagicLink, verifyOtpCode, getErrorMessage } from "@shared/lib/auth";

// Connexion client optionnelle (Phase 11 — favoris/avis) : même lien
// magique que l'espace commerçant (lib/auth.js, déjà générique), mais pas de
// ligne de profil à créer ici — contrairement à un commerçant (table
// merchants), un client authentifié n'a besoin que de son auth.uid(), rien
// d'autre à afficher ou éditer pour l'instant. Réserver sans se connecter
// reste possible (email libre, Phase 7) : se connecter n'est qu'une option
// qui débloque favoris/avis/historique.
export default function CustomerAuth({ onClose }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState(null);
  const [closing, setClosing] = useState(false);

  function requestClose() {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 220);
  }

  async function handleSend() {
    try {
      // Pas de 2e argument (view) : ce paramètre ne sert qu'à restaurer la
      // vue "merchant"/"admin" de WebRoot.jsx après un clic de lien magique
      // (voir MerchantAuth.jsx) — une connexion client n'en a jamais besoin
      // (consumePendingView n'est même jamais appelé côté PWA), passer
      // "public" ici n'avait d'effet nulle part, juste une valeur morte
      // trouvée pendant l'audit demandé suite au bug de retour de paiement.
      await sendMagicLink(email.trim());
      setSent(true);
      setMsg({ type: "success", text: "Lien envoyé — vérifie tes emails." });
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    }
  }

  async function handleVerifyCode() {
    try {
      await verifyOtpCode(email.trim(), code.trim());
      requestClose();
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    }
  }

  return (
    <div className={`overlay ${closing ? "closing" : "open"}`} onClick={(e) => e.target === e.currentTarget && requestClose()}>
      <div className="modal">
        <button type="button" className="close" onClick={requestClose}>
          ✕
        </button>
        <h2>Se connecter</h2>
        <p className="desc">Pour sauvegarder tes favoris et laisser un avis.</p>
        <div className="field">
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@email.com" />
        </div>
        <button type="button" className="btn block" onClick={handleSend}>
          Recevoir un lien de connexion
        </button>
        {msg && <p className={msg.type === "error" ? "error-msg" : "success-msg"}>{msg.text}</p>}
        {sent && (
          <div className="field" style={{ marginTop: 16 }}>
            <label>Code reçu par email</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="12345678" inputMode="numeric" />
            <button type="button" className="btn secondary block" style={{ marginTop: 8 }} onClick={handleVerifyCode}>
              Valider le code
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
