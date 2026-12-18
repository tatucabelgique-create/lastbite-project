import { useEffect, useState } from "react";
import { getMerchantBags, createBag, cancelBag, uploadBagPhoto } from "../lib/bags";

const CATEGORIES = ["boulangerie", "epicerie", "restaurant", "autre"];

const STATUS_LABEL = {
  active: "En vente",
  sold_out: "Épuisé",
  expired: "Expiré",
  cancelled: "Annulé",
};

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Phase 11 — tableau de bord minimal : publier un sachet, voir ses propres
// sachets, les annuler. Pas de modification d'un sachet déjà publié, pas de
// paniers récurrents (ça aussi, c'est reporté) — chaque publication est un
// geste manuel et ponctuel, comme la toute première version de relief.lu.
export default function MerchantDashboard({ merchant }) {
  const [bags, setBags] = useState(null);
  const [msg, setMsg] = useState(null);

  const defaultStart = toLocalInputValue(new Date(Date.now() + 60 * 60 * 1000));
  const defaultEnd = toLocalInputValue(new Date(Date.now() + 4 * 60 * 60 * 1000));

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState("3.00");
  const [quantity, setQuantity] = useState(1);
  const [pickupStart, setPickupStart] = useState(defaultStart);
  const [pickupEnd, setPickupEnd] = useState(defaultEnd);
  const [photo, setPhoto] = useState(null);
  const [publishing, setPublishing] = useState(false);

  async function refresh() {
    setBags(await getMerchantBags(merchant.id));
  }

  useEffect(() => {
    refresh();
  }, [merchant.id]);

  async function handlePublish(e) {
    e.preventDefault();
    setPublishing(true);
    setMsg(null);
    try {
      let imageUrl = null;
      if (photo) imageUrl = await uploadBagPhoto(merchant.id, photo);

      await createBag(merchant.id, {
        title,
        description,
        category,
        priceCents: Math.round(parseFloat(price.replace(",", ".")) * 100),
        quantityTotal: Number(quantity),
        pickupStart: new Date(pickupStart).toISOString(),
        pickupEnd: new Date(pickupEnd).toISOString(),
        imageUrl,
      });

      setTitle("");
      setDescription("");
      setPrice("3.00");
      setQuantity(1);
      setPhoto(null);
      setMsg({ type: "success", text: "Sachet publié." });
      await refresh();
    } catch (err) {
      setMsg({ type: "error", text: err.message || "Erreur lors de la publication." });
    } finally {
      setPublishing(false);
    }
  }

  async function handleCancel(bagId) {
    try {
      await cancelBag(bagId);
      await refresh();
    } catch (err) {
      setMsg({ type: "error", text: err.message || "Erreur lors de l'annulation." });
    }
  }

  const inputStyle = { width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 };

  return (
    <div style={{ marginTop: 24 }}>
      {!merchant.stripe_account_id && (
        <p style={{ background: "#fff3cd", padding: 10, borderRadius: 8, fontSize: 14 }}>
          Stripe n'est pas encore connecté — tu peux publier des sachets, mais tes clients ne pourront pas encore payer.
        </p>
      )}

      <h3>Publier un sachet</h3>
      <form onSubmit={handlePublish}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre (ex : Panier surprise boulangerie)" required style={inputStyle} />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optionnel)" rows={2} style={inputStyle} />
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            type="number"
            min="0.5"
            step="0.5"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Prix (€)"
            required
            style={{ ...inputStyle, flex: 1 }}
          />
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Quantité"
            required
            style={{ ...inputStyle, flex: 1 }}
          />
        </div>
        <label style={{ fontSize: 13, color: "#666" }}>Retrait à partir de</label>
        <input type="datetime-local" value={pickupStart} onChange={(e) => setPickupStart(e.target.value)} required style={inputStyle} />
        <label style={{ fontSize: 13, color: "#666" }}>Retrait jusqu'à</label>
        <input type="datetime-local" value={pickupEnd} onChange={(e) => setPickupEnd(e.target.value)} required style={inputStyle} />
        <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} style={inputStyle} />
        <button type="submit" disabled={publishing} style={{ width: "100%", padding: 10 }}>
          {publishing ? "…" : "Publier"}
        </button>
      </form>
      {msg && <p style={{ color: msg.type === "error" ? "crimson" : "green" }}>{msg.text}</p>}

      <h3 style={{ marginTop: 32 }}>Mes sachets</h3>
      {bags === null && <p>Chargement…</p>}
      {bags?.length === 0 && <p style={{ color: "#666" }}>Aucun sachet publié pour l'instant.</p>}
      {bags?.map((bag) => (
        <div key={bag.id} style={{ border: "1px solid #eee", borderRadius: 8, padding: 10, marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong>{bag.title}</strong>
            <div style={{ fontSize: 13, color: "#666" }}>
              {(bag.price_cents / 100).toFixed(2)} € · {bag.quantity_left}/{bag.quantity_total} restant(s) · {STATUS_LABEL[bag.status] || bag.status}
            </div>
          </div>
          {bag.status === "active" && (
            <button type="button" onClick={() => handleCancel(bag.id)} style={{ padding: "6px 10px" }}>
              Annuler
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
