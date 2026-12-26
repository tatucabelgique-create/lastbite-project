import { useState } from "react";
import { sendMarketingPush } from "@shared/lib/marketingPush";

// Adapté de relief-project/src/components/MarketingPush.jsx — pas de champ
// "clé secrète" ici : ce bouton vit à l'intérieur d'AdminView, déjà
// protégé par le TOTP natif de Supabase (aal2), la fonction vérifie ce
// même niveau côté serveur (voir send-marketing-push/index.ts).
export default function AdminMarketingPush() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function handleSend(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await sendMarketingPush({ title, body, url: "./" });
      setResult(data);
      setTitle("");
      setBody("");
    } catch (err) {
      setError(err.message || "Erreur d'envoi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <h2>Push marketing</h2>
      <p className="page-sub">Envoie une notification à tous les utilisateurs abonnés aux notifications push.</p>
      <form onSubmit={handleSend}>
        <div className="field">
          <label>Titre</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="field">
          <label>Message</label>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} required />
        </div>
        <button className="btn small" type="submit" disabled={busy || !title || !body}>
          {busy ? "Envoi…" : "Envoyer"}
        </button>
      </form>
      {result && (
        <p className="success-msg">
          Envoyée à {result.sent} personne{result.sent > 1 ? "s" : ""} sur {result.total} abonnée{result.total > 1 ? "s" : ""}.
        </p>
      )}
      {error && <p className="error-msg">{error}</p>}
    </div>
  );
}
