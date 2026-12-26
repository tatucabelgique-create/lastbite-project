import { useEffect, useState } from "react";
import { supabase } from "@shared/lib/supabase";

// Adapté de relief-project/src/components/PwaInstallsStats.jsx — échec
// silencieux volontaire (pas admin, policy non-2FA, etc.) : ce panneau
// n'est qu'un comptage indicatif, pas une fonctionnalité critique.
export default function PwaInstallsStats() {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("pwa_installs").select("platform");
      if (error || !data) return;
      const tally = { ios: 0, android: 0, other: 0 };
      for (const row of data) {
        if (tally[row.platform] !== undefined) tally[row.platform] += 1;
      }
      setCounts(tally);
    })();
  }, []);

  if (!counts) return null;

  const total = counts.ios + counts.android + counts.other;

  return (
    <div className="panel">
      <h2>Installations PWA</h2>
      <div className="profile-stats-row">
        <div className="profile-stat">
          <b>{total}</b>
          <span>total</span>
        </div>
        <div className="profile-stat">
          <b>{counts.ios}</b>
          <span>iOS</span>
        </div>
        <div className="profile-stat">
          <b>{counts.android}</b>
          <span>Android</span>
        </div>
        <div className="profile-stat">
          <b>{counts.other}</b>
          <span>Ordinateur</span>
        </div>
      </div>
    </div>
  );
}
