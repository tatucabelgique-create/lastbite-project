import { useEffect, useMemo, useState } from "react";
import { getAllReservations } from "@shared/lib/reservations";
import { listMerchants } from "@shared/lib/merchants";
import { supabase } from "@shared/lib/supabase";

// Même taux que supabase/functions/create-checkout-session/index.ts et
// MerchantDashboard.jsx (COMMISSION_RATE) — dupliqué ici pour les mêmes
// raisons (affichage uniquement, LastBite n'a ni taux négocié par
// commerçant ni TVA calculée, contrairement à relief.lu).
const COMMISSION_RATE = 0.21;

function startOfWeek(date) {
  const day = date.getDay(); // 0 = dimanche
  const diffToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - diffToMonday);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

// Vue d'ensemble du dashboard admin — chiffres globaux tous commerçants
// confondus, n'existe nulle part ailleurs (même pas chez relief.lu). Même
// pattern que le panneau "Ventes" de MerchantDashboard.jsx : agrégation
// client-side sur un tableau déjà chargé, pas de requête dédiée par chiffre.
export default function AdminStats() {
  const [reservations, setReservations] = useState(null);
  const [merchants, setMerchants] = useState(null);
  const [bagsMeta, setBagsMeta] = useState(null); // [{merchant_id, created_at}]
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [res, merch, bagsRes] = await Promise.all([
          getAllReservations(),
          listMerchants(),
          supabase.from("bags").select("merchant_id, created_at"),
        ]);
        if (bagsRes.error) throw bagsRes.error;
        setReservations(res);
        setMerchants(merch);
        setBagsMeta(bagsRes.data);
      } catch (err) {
        setError(err.message || "Erreur de chargement.");
      }
    })();
  }, []);

  const stats = useMemo(() => {
    if (!reservations || !merchants || !bagsMeta) return null;
    const now = new Date();
    const todayKey = now.toDateString();
    const weekStart = startOfWeek(now);

    function summarize(list) {
      const grossCents = list.reduce((sum, r) => sum + (r.bags?.price_cents ?? 0) * r.quantity, 0);
      const commissionCents = Math.round(grossCents * COMMISSION_RATE);
      return { count: list.length, grossCents, commissionCents, netCents: grossCents - commissionCents };
    }

    const paid = reservations.filter((r) => r.payment_status === "paid");
    const today = paid.filter((r) => new Date(r.created_at).toDateString() === todayKey);
    const week = paid.filter((r) => new Date(r.created_at) >= weekStart);

    const verifiedCount = merchants.filter((m) => m.verified).length;
    // "Actif" = a publié au moins un sachet, un jour ou l'autre (pas limité
    // à la période affichée — un commerçant qui ne publie plus mais a
    // déjà vendu reste "actif" au sens où il existe un historique réel).
    const activeMerchantIds = new Set(bagsMeta.map((b) => b.merchant_id));

    return {
      today: summarize(today),
      week: summarize(week),
      total: summarize(paid),
      bagsCount: bagsMeta.length,
      merchantsTotal: merchants.length,
      merchantsVerified: verifiedCount,
      merchantsActive: activeMerchantIds.size,
    };
  }, [reservations, merchants, bagsMeta]);

  if (error) return <p className="error-msg">{error}</p>;
  if (!stats) return <p className="page-sub">Chargement…</p>;

  const periods = [
    { label: "Aujourd'hui", data: stats.today },
    { label: "Cette semaine", data: stats.week },
    { label: "Depuis le début", data: stats.total },
  ];

  return (
    <div className="panel">
      <h2>Vue d'ensemble</h2>

      {periods.map(({ label, data }) => (
        <div key={label}>
          <p className="page-sub" style={{ marginBottom: 6 }}>
            {label}
          </p>
          <div className="profile-stats-row" style={{ marginBottom: 16 }}>
            <div className="profile-stat">
              <b>{data.count}</b>
              <span>vente{data.count > 1 ? "s" : ""}</span>
            </div>
            <div className="profile-stat">
              <b>{(data.grossCents / 100).toFixed(2)} €</b>
              <span>brut</span>
            </div>
            <div className="profile-stat">
              <b>{(data.commissionCents / 100).toFixed(2)} €</b>
              <span>commission LastBite</span>
            </div>
            <div className="profile-stat">
              <b>{(data.netCents / 100).toFixed(2)} €</b>
              <span>net commerçants</span>
            </div>
          </div>
        </div>
      ))}

      <p className="page-sub" style={{ marginBottom: 6 }}>
        Commerçants &amp; sachets
      </p>
      <div className="profile-stats-row">
        <div className="profile-stat">
          <b>{stats.merchantsTotal}</b>
          <span>commerçants</span>
        </div>
        <div className="profile-stat">
          <b>{stats.merchantsVerified}</b>
          <span>vérifiés</span>
        </div>
        <div className="profile-stat">
          <b>{stats.merchantsActive}</b>
          <span>actifs</span>
        </div>
        <div className="profile-stat">
          <b>{stats.bagsCount}</b>
          <span>sachets publiés</span>
        </div>
      </div>
      <span className="field-hint">
        "Net commerçants" = ce qui revient aux commerçants (brut moins la commission LastBite, 21% hors TVA) — pas le revenu de
        LastBite, qui est la commission elle-même.
      </span>
    </div>
  );
}
