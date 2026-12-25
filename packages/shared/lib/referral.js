import { supabase } from "./supabase";

// Parrainage (voir db/schema-24-referral-vouchers.sql) : capture le
// paramètre ?ref=<id du parrain> (lien partagé depuis l'écran "Inviter des
// amis") dans localStorage — doit survivre à une fermeture d'app avant que
// l'ami ne se connecte, contrairement aux autres effets à paramètre d'URL
// (?bag=, ?reservation=) qui s'appliquent immédiatement au montage.
const REFERRED_BY_KEY = "lastbite-referred-by";

// Appelé une fois au montage de la PWA (PwaRoot.jsx), même pattern que
// l'effet ?bag= déjà existant.
export function captureReferralParam() {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get("ref");
  if (!ref) return;
  localStorage.setItem(REFERRED_BY_KEY, ref);
  window.history.replaceState(null, "", window.location.pathname);
}

// Appelé dès qu'un user se connecte (useAppCore.js) — rattache le
// parrainage en attente à son profil, une seule fois (si referred_by est
// déjà défini, un parrain légitime a la priorité, jamais écrasé par un 2e
// lien ouvert plus tard). Anti-auto-parrainage : un lien partagé par
// mégarde à soi-même ne doit rien déclencher.
export async function claimReferral(currentUserId) {
  const referrerId = localStorage.getItem(REFERRED_BY_KEY);
  if (!referrerId) return;
  localStorage.removeItem(REFERRED_BY_KEY);
  if (referrerId === currentUserId) return;

  const { data: existing } = await supabase
    .from("customer_profiles")
    .select("referred_by")
    .eq("id", currentUserId)
    .maybeSingle();
  if (existing?.referred_by) return;

  await supabase.from("customer_profiles").upsert({ id: currentUserId, referred_by: referrerId });
}
