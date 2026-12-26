import { getAllReservations } from "./reservations";

// Adapté de relief-project/src/lib/billing.js, mais SIMPLIFIÉ : LastBite
// n'a ni paiement en espèces, ni taux de commission négocié par
// commerçant, ni frais Stripe par commerçant, ni TVA calculée (confirmé :
// aucune de ces notions n'existe dans tout db/*.sql) — un seul taux
// global, même valeur que create-checkout-session/MerchantDashboard.jsx.
const COMMISSION_RATE = 0.21;

// Semaine précédente complète (lundi-dimanche), jamais la semaine en
// cours (incomplète) — même convention que relief.lu.
export function getPreviousWeekRange() {
  const now = new Date();
  const day = now.getDay(); // 0 = dimanche
  const diffToMonday = day === 0 ? 6 : day - 1;
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
  const start = new Date(thisMonday);
  start.setDate(start.getDate() - 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start, end };
}

export function toDateInputValue(date) {
  return date.toISOString().slice(0, 10);
}

// Pas de paid_at sur reservations (ni chez relief.lu, ni ici) — created_at
// sert de proxy à la date de paiement, raccourci assumé plutôt qu'une
// vraie date de paiement.
export async function generateWeeklyInvoices(weekStart, weekEnd) {
  const rangeStart = new Date(weekStart);
  rangeStart.setHours(0, 0, 0, 0);
  const rangeEnd = new Date(weekEnd);
  rangeEnd.setHours(23, 59, 59, 999);

  const all = await getAllReservations();
  const inRange = all.filter((r) => {
    if (r.payment_status !== "paid") return false;
    const createdAt = new Date(r.created_at);
    return createdAt >= rangeStart && createdAt <= rangeEnd;
  });

  const byMerchant = {};
  for (const r of inRange) {
    const merchantId = r.bags?.merchant_id;
    if (!merchantId) continue; // sachet orphelin (supprimé depuis) — ignoré, défensif
    if (!byMerchant[merchantId]) {
      byMerchant[merchantId] = {
        merchantId,
        businessName: r.bags?.merchants?.business_name ?? "(commerçant inconnu)",
        reservationCount: 0,
        unitsSold: 0,
        grossCents: 0,
        lines: [],
      };
    }
    const m = byMerchant[merchantId];
    const unitPriceCents = r.bags?.price_cents ?? 0;
    const lineTotalCents = unitPriceCents * r.quantity;
    m.reservationCount += 1;
    m.unitsSold += r.quantity;
    m.grossCents += lineTotalCents;
    m.lines.push({
      title: r.bags?.title ?? "(sachet supprimé)",
      quantity: r.quantity,
      unitPriceCents,
      createdAt: r.created_at,
    });
  }

  return Object.values(byMerchant)
    .map((m) => {
      const commissionCents = Math.round(m.grossCents * COMMISSION_RATE);
      return {
        ...m,
        commissionCents,
        netCents: m.grossCents - commissionCents,
      };
    })
    .sort((a, b) => b.grossCents - a.grossCents);
}

export function invoicesToCsv(invoices, weekStart, weekEnd) {
  const header = ["Commerçant", "Réservations", "Unités vendues", "CA brut (€)", "Commission 21% (€)", "Net LastBite (€)"];
  const rows = invoices.map((inv) => [
    inv.businessName,
    inv.reservationCount,
    inv.unitsSold,
    (inv.grossCents / 100).toFixed(2),
    (inv.commissionCents / 100).toFixed(2),
    (inv.netCents / 100).toFixed(2),
  ]);
  const lines = [
    `Facturation LastBite — semaine du ${toDateInputValue(weekStart)} au ${toDateInputValue(weekEnd)}`,
    "",
    header.join(";"),
    ...rows.map((r) => r.join(";")),
  ];
  return lines.join("\n");
}
