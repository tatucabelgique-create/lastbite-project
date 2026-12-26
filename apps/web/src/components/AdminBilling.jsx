import { Fragment, useState } from "react";
import { getPreviousWeekRange, toDateInputValue, generateWeeklyInvoices, invoicesToCsv } from "@shared/lib/billing";

function fmt(cents) {
  return (cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatLineDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

// Adapté de relief-project/src/components/MerchantBilling.jsx — usage
// interne (réconciliation manuelle), rien n'est envoyé automatiquement aux
// commerçants. Colonnes réduites par rapport à relief.lu (pas de TVA,
// espèces ou frais Stripe — voir packages/shared/lib/billing.js).
export default function AdminBilling() {
  const initialRange = getPreviousWeekRange();
  const [weekStart, setWeekStart] = useState(toDateInputValue(initialRange.start));
  const [weekEnd, setWeekEnd] = useState(toDateInputValue(initialRange.end));
  const [invoices, setInvoices] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openMerchantId, setOpenMerchantId] = useState(null);

  async function handleGenerate() {
    setBusy(true);
    setError("");
    setOpenMerchantId(null);
    try {
      setInvoices(await generateWeeklyInvoices(new Date(weekStart), new Date(weekEnd)));
    } catch (err) {
      setError(err.message || "Erreur lors de la génération.");
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv() {
    const csv = invoicesToCsv(invoices, new Date(weekStart), new Date(weekEnd));
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `facturation-lastbite-${weekStart}-au-${weekEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const totalBalance = invoices?.reduce((sum, inv) => sum + inv.netCents, 0) ?? 0;

  return (
    <div className="panel">
      <h2>Facturation</h2>
      <p className="page-sub">Usage interne — rien n'est envoyé aux commerçants.</p>

      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap", margin: "12px 0" }}>
        <div className="field">
          <label>Du</label>
          <input type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
        </div>
        <div className="field">
          <label>Au</label>
          <input type="date" value={weekEnd} onChange={(e) => setWeekEnd(e.target.value)} />
        </div>
        <button className="btn small" onClick={handleGenerate} disabled={busy}>
          {busy ? "…" : "Générer"}
        </button>
        {invoices && invoices.length > 0 && (
          <button className="btn secondary small" onClick={handleExportCsv}>
            Exporter CSV
          </button>
        )}
      </div>

      {error && <p className="error-msg">{error}</p>}

      {invoices && invoices.length === 0 && <p className="page-sub">Aucune réservation payée sur cette période.</p>}

      {invoices && invoices.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table className="admin-billing-table">
            <thead>
              <tr>
                <th>Commerçant</th>
                <th>Résa.</th>
                <th>Unités</th>
                <th>CA brut</th>
                <th>Commission 21%</th>
                <th>Net commerçant</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <Fragment key={inv.merchantId}>
                  <tr>
                    <td>{inv.businessName}</td>
                    <td>{inv.reservationCount}</td>
                    <td>{inv.unitsSold}</td>
                    <td>{fmt(inv.grossCents)} €</td>
                    <td>{fmt(inv.commissionCents)} €</td>
                    <td>{fmt(inv.netCents)} €</td>
                    <td>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => setOpenMerchantId(openMerchantId === inv.merchantId ? null : inv.merchantId)}
                      >
                        {openMerchantId === inv.merchantId ? "Masquer" : "Détails"}
                      </button>
                    </td>
                  </tr>
                  {openMerchantId === inv.merchantId && (
                    <tr key={`${inv.merchantId}-detail`}>
                      <td colSpan={7} style={{ background: "rgba(22, 35, 44, 0.04)" }}>
                        {inv.lines.map((line, i) => (
                          <div key={i} className="page-sub" style={{ padding: "2px 0" }}>
                            {formatLineDate(line.createdAt)} — {line.title} × {line.quantity} ({fmt(line.unitPriceCents * line.quantity)} €)
                          </div>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>
                  <strong>Total net commerçants</strong>
                </td>
                <td colSpan={2}>
                  <strong>{fmt(totalBalance)} €</strong>
                </td>
              </tr>
            </tfoot>
          </table>
          <span className="field-hint">
            Commission 21% = ce que LastBite garde. Net commerçant = le reste, à verser/déjà versé au commerçant.
          </span>
        </div>
      )}
    </div>
  );
}
