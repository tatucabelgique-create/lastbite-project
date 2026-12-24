import { useState } from "react";
import { addReview } from "@shared/lib/reviews";
import { getErrorMessage } from "@shared/lib/auth";

// Proposé juste après une réservation payée (voir App.jsx, modale de
// confirmation) — un seul avis par réservation (contrainte unique en base,
// db/schema-04-favorites-reviews.sql), donc ce formulaire ne réapparaît
// plus une fois soumis.
export default function ReviewForm({ reservationId, merchantId, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      await addReview(reservationId, merchantId, rating, comment);
      onDone();
    } catch (err) {
      // Affiche le vrai message (RLS, contrainte unique, etc.) plutôt qu'un
      // texte générique qui masquait la cause réelle en cas d'échec.
      setError(getErrorMessage(err, "Tu ne peux laisser un avis que pour tes propres réservations."));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: 20, textAlign: "left" }}>
      <label style={{ display: "block", fontSize: 13, color: "var(--ink-dim)", marginBottom: 6 }}>
        Laisser un avis sur ce commerçant
      </label>
      <div style={{ display: "flex", gap: 4, marginBottom: 10 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            style={{ background: "none", border: "none", fontSize: 24, cursor: "pointer", color: n <= rating ? "var(--honey)" : "var(--line)" }}
          >
            ★
          </button>
        ))}
      </div>
      <div className="field">
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Un commentaire (optionnel)" rows={2} />
      </div>
      {error && <p className="error-msg">{error}</p>}
      <button type="submit" className="btn secondary block" disabled={!rating || sending}>
        {sending ? "…" : "Envoyer l'avis"}
      </button>
    </form>
  );
}
