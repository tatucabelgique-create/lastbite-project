import { supabase } from "./supabase";

// La vue (public/merchant) n'est jamais reflétée dans l'URL (juste un state
// React) — sans ça, le clic sur le lien magique recharge la page et retombe
// toujours sur la vue par défaut, même si la demande venait de l'espace
// commerçant (bug trouvé en testant la Phase 6, même piège déjà résolu sur
// relief.lu de la même façon).
const PENDING_VIEW_KEY = "lastbite-pending-view";

// Connexion par lien magique — pas de mot de passe à gérer, même mécanisme
// que relief.lu (src/lib/auth.js), réutilisé pour les commerçants ici aussi.
// `view` (optionnel) : la vue à restaurer après le clic sur le lien.
export async function sendMagicLink(email, view) {
  if (view) localStorage.setItem(PENDING_VIEW_KEY, view);
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.href },
  });
  if (error) throw error;
}

export function consumePendingView() {
  const view = localStorage.getItem(PENDING_VIEW_KEY);
  localStorage.removeItem(PENDING_VIEW_KEY);
  return view;
}

// Alternative au clic sur le lien : saisir le code reçu par email. Utile en
// PWA installée (le lien ouvre parfois un navigateur externe sans la même
// session) — même raison que sur relief.lu, garder ce filet dès le départ.
export async function verifyOtpCode(email, token) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
}

export async function logout() {
  await supabase.auth.signOut();
}

export async function getCurrentUser() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user ?? null;
}

export function onAuthChange(callback) {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => callback(session?.user ?? null));
  return () => subscription.unsubscribe();
}

export function getErrorMessage(err, fallback = "Une erreur est survenue, réessaie dans un instant.") {
  const msg = err?.message || err?.msg || err?.error_description;
  return msg && msg !== "{}" && msg !== "[object Object]" ? msg : fallback;
}
