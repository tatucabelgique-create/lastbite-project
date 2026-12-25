import { useEffect, useState } from "react";
import { getMerchantBags, createBag, cancelBag, uploadBagPhoto, computeDiscountedCents } from "@shared/lib/bags";
import { getMerchantReservations, markReservationPickedUp } from "@shared/lib/reservations";
import { notifyNewBag } from "@shared/lib/notify";
import { subcategoriesForCategory } from "@shared/lib/subcategories";

const CATEGORIES = ["boulangerie", "epicerie", "restaurant", "autre"];

const STATUS_LABEL = {
  active: "En vente",
  sold_out: "Épuisé",
  expired: "Expiré",
  cancelled: "Annulé",
};

const PAYMENT_STATUS_LABEL = {
  paid: "Payé",
  pending: "En attente",
  failed: "Échoué",
};

const RESERVATION_STATUS_LABEL = {
  confirmed: "Confirmée",
  picked_up: "Récupérée",
  cancelled: "Annulée",
  no_show: "Non présenté",
};

function formatReservationDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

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
  const [reservations, setReservations] = useState(null);
  const [msg, setMsg] = useState(null);

  const defaultStart = toLocalInputValue(new Date(Date.now() + 60 * 60 * 1000));
  const defaultEnd = toLocalInputValue(new Date(Date.now() + 4 * 60 * 60 * 1000));

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [subcategory, setSubcategory] = useState("");
  const [originalPrice, setOriginalPrice] = useState("15.00");
  const [quantity, setQuantity] = useState(1);
  const [pickupStart, setPickupStart] = useState(defaultStart);
  const [pickupEnd, setPickupEnd] = useState(defaultEnd);
  const [photo, setPhoto] = useState(null);
  const [isVegetarian, setIsVegetarian] = useState(false);
  const [isVegan, setIsVegan] = useState(false);
  const [publishing, setPublishing] = useState(false);

  async function refresh() {
    setBags(await getMerchantBags(merchant.id));
    setReservations(await getMerchantReservations(merchant.id));
  }

  useEffect(() => {
    refresh();
  }, [merchant.id]);

  async function handleMarkPickedUp(reservationId) {
    try {
      await markReservationPickedUp(reservationId);
      await refresh();
    } catch (err) {
      setMsg({ type: "error", text: err.message || "Erreur lors de la validation du retrait." });
    }
  }

  async function handlePublish(e) {
    e.preventDefault();
    setPublishing(true);
    setMsg(null);
    try {
      let imageUrl = null;
      if (photo) imageUrl = await uploadBagPhoto(merchant.id, photo);

      const originalPriceCents = Math.round(parseFloat(originalPrice.replace(",", ".")) * 100);

      const newBag = await createBag(merchant.id, {
        title,
        description,
        category,
        subcategory: subcategory || null,
        priceCents: computeDiscountedCents(originalPriceCents),
        originalPriceCents,
        quantityTotal: Number(quantity),
        pickupStart: new Date(pickupStart).toISOString(),
        pickupEnd: new Date(pickupEnd).toISOString(),
        imageUrl,
        isVegetarian,
        isVegan,
      });

      notifyNewBag(newBag);

      setTitle("");
      setDescription("");
      setSubcategory("");
      setOriginalPrice("15.00");
      setQuantity(1);
      setPhoto(null);
      setIsVegetarian(false);
      setIsVegan(false);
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

  return (
    <>
      <div className="panel">
        <h2>Publier un sachet</h2>
        {!merchant.stripe_account_id && (
          <p className="notice">
            Stripe n'est pas encore connecté — tu peux publier des sachets, mais tes clients ne pourront pas encore payer.
          </p>
        )}
        <form onSubmit={handlePublish}>
          <div className="field">
            <label>Titre</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Panier surprise boulangerie" required />
          </div>
          <div className="field">
            <label>Description (optionnel)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="field">
            <label>Catégorie</label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setSubcategory("");
              }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          {subcategoriesForCategory(category).length > 0 && (
            <div className="field">
              <label>Sous-catégorie (optionnel)</label>
              <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)}>
                <option value="">— Aucune —</option>
                {subcategoriesForCategory(category).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.emoji} {s.labelFr}
                  </option>
                ))}
              </select>
              <span className="field-hint">Aide les clients à filtrer plus finement dans l'onglet Parcourir.</span>
            </div>
          )}
          <div className="row-2">
            <div className="field">
              <label>Prix d'origine (€)</label>
              <input type="number" min="1" step="0.5" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} required />
              <span className="field-hint">
                Prix réduit affiché : {(computeDiscountedCents(Math.round(parseFloat(originalPrice.replace(",", ".") || 0) * 100)) / 100).toFixed(2)} €
                (-70%)
              </span>
            </div>
            <div className="field">
              <label>Quantité</label>
              <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label>Retrait à partir de</label>
            <input type="datetime-local" value={pickupStart} onChange={(e) => setPickupStart(e.target.value)} required />
          </div>
          <div className="field">
            <label>Retrait jusqu'à</label>
            <input type="datetime-local" value={pickupEnd} onChange={(e) => setPickupEnd(e.target.value)} required />
          </div>
          <div className="field">
            <label>Photo (optionnel)</label>
            <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
          </div>
          <div className="field">
            <label>Régime (optionnel)</label>
            <div style={{ display: "flex", gap: 16 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400 }}>
                <input type="checkbox" checked={isVegetarian} onChange={(e) => setIsVegetarian(e.target.checked)} />
                Végétarien
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400 }}>
                <input type="checkbox" checked={isVegan} onChange={(e) => setIsVegan(e.target.checked)} />
                Vegan
              </label>
            </div>
            <span className="field-hint">Aide les clients à filtrer plus finement dans l'onglet Parcourir.</span>
          </div>
          <button type="submit" className="btn block" disabled={publishing}>
            {publishing ? "…" : "Publier"}
          </button>
        </form>
        {msg && <p className={msg.type === "error" ? "error-msg" : "success-msg"}>{msg.text}</p>}
      </div>

      <div className="panel">
        <h2>Mes sachets</h2>
        {bags === null && <p className="page-sub">Chargement…</p>}
        {bags?.length === 0 && <p className="page-sub">Aucun sachet publié pour l'instant.</p>}
        {bags?.map((bag) => {
          // Rien ne fait jamais passer bag.status à "expired" en base (pas
          // de tâche planifiée côté LastBite, contrairement à relief.lu) —
          // un sachet dont le créneau de retrait est passé mais jamais
          // marqué épuisé/annulé restait donc affiché "En vente"
          // indéfiniment ici, alors qu'il n'est déjà plus réservable côté
          // client (voir reserve_bag()/sortedBags). Calculé à l'affichage
          // seulement, sans toucher à la vraie valeur stockée.
          const effectiveStatus = bag.status === "active" && new Date(bag.pickup_end).getTime() <= Date.now() ? "expired" : bag.status;
          return (
            <div key={bag.id} className="my-bag">
              <div className="info">
                <b>{bag.title}</b>
                <span>
                  {bag.original_price_cents > bag.price_cents && <s>{(bag.original_price_cents / 100).toFixed(2)} €</s>} {(bag.price_cents / 100).toFixed(2)}{" "}
                  € · {bag.quantity_left}/{bag.quantity_total} restant(s)
                </span>
                <span className={`chip-pill chip-${effectiveStatus}`} style={{ display: "inline-block", width: "fit-content", marginTop: 6 }}>
                  {STATUS_LABEL[effectiveStatus] || effectiveStatus}
                </span>
              </div>
              {bag.status === "active" && (
                <button type="button" className="btn secondary small" onClick={() => handleCancel(bag.id)}>
                  Annuler
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="panel">
        <h2>Réservations</h2>
        {reservations === null && <p className="page-sub">Chargement…</p>}
        {reservations?.length === 0 && <p className="page-sub">Aucune réservation pour l'instant.</p>}
        {reservations?.map((r) => (
          <div key={r.id} className="my-bag">
            <div className="info">
              <b>{r.bags?.title ?? "Sachet supprimé"}</b>
              <span>
                {r.email} · {r.quantity} sachet{r.quantity > 1 ? "s" : ""} · code <b>{r.pickup_code}</b>
              </span>
              <span className="page-sub" style={{ margin: 0 }}>
                {formatReservationDate(r.created_at)}
              </span>
              <span style={{ display: "flex", gap: 6, marginTop: 6 }}>
                <span className={`chip-pill chip-${r.payment_status}`}>{PAYMENT_STATUS_LABEL[r.payment_status] || r.payment_status}</span>
                <span className={`chip-pill chip-${r.status}`}>{RESERVATION_STATUS_LABEL[r.status] || r.status}</span>
              </span>
            </div>
            {r.status === "confirmed" && r.payment_status === "paid" && (
              <button type="button" className="btn secondary small" onClick={() => handleMarkPickedUp(r.id)}>
                Marquer récupéré
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
