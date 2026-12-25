import { useRef, useState } from "react";
import { askCustomerService } from "@shared/lib/customerServiceChat";

// "Service client" (onglet Profil) — façon TGTG ("2G2G") : bulles de chat +
// puces de suggestion. Le chip "Besoin d'aide pour une commande en cours ?"
// répond avec les VRAIES données de la dernière réservation (déjà chargées
// côté App.jsx), sans appel IA — plus fiable et gratuit. Seul le texte libre
// (et le chip "Autre chose", qui se contente de révéler le champ de saisie)
// passe par l'assistant Gemini (customer-service-chat, tier gratuit Google
// AI Studio).
export default function CustomerServiceModal({ latestReservation, onClose }) {
  const [messages, setMessages] = useState([
    { role: "bot", text: "Bonjour ! Comment puis-je t'aider aujourd'hui ?" },
  ]);
  const [showChips, setShowChips] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  function scrollToBottom() {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  function pushMessage(msg) {
    setMessages((prev) => [...prev, msg]);
    scrollToBottom();
  }

  function handleOrderChip() {
    setShowChips(false);
    pushMessage({ role: "user", text: "Besoin d'aide pour une commande en cours ?" });
    if (!latestReservation) {
      pushMessage({ role: "bot", text: "Tu n'as pas de réservation en cours pour le moment." });
      return;
    }
    const r = latestReservation;
    const statusText =
      r.payment_status !== "paid"
        ? "en attente de paiement"
        : r.status === "picked_up"
          ? "déjà récupérée"
          : r.status === "cancelled"
            ? "annulée"
            : "confirmée, prête à être récupérée";
    pushMessage({
      role: "bot",
      text: `Ta dernière réservation chez ${r.bags?.merchants?.business_name ?? r.bags?.title ?? "ce commerçant"} est ${statusText}. Code de retrait : ${r.pickup_code}.`,
    });
  }

  function handleOtherChip() {
    setShowChips(false);
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setShowChips(false);
    setInput("");
    pushMessage({ role: "user", text });
    setSending(true);
    try {
      const history = messages.map((m) => ({ role: m.role, text: m.text }));
      const reply = await askCustomerService(text, history);
      pushMessage({ role: "bot", text: reply });
    } catch (err) {
      pushMessage({ role: "bot", text: err.message || "Désolé, une erreur est survenue. Écris-nous à contact@lastbite.eu." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>Service client</h2>
      </div>
      <div className="reservations-screen-body chat-body">
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble-row ${m.role}`}>
            <div className="chat-bubble">{m.text}</div>
          </div>
        ))}
        {sending && (
          <div className="chat-bubble-row bot">
            <div className="chat-bubble">…</div>
          </div>
        )}
        {showChips && (
          <div className="chat-chips">
            <button type="button" className="chat-chip" onClick={handleOrderChip}>
              🛍️ Besoin d'aide pour une commande en cours ?
            </button>
            <button type="button" className="chat-chip" onClick={handleOtherChip}>
              🤔 Autre chose
            </button>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <form className="chat-input-row" onSubmit={handleSend}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tapez un message" disabled={sending} />
        <button type="submit" className="btn" disabled={!input.trim() || sending}>
          →
        </button>
      </form>
    </div>
  );
}
