import { supabase } from "./supabase";

// Nom réel déployé dans le dashboard Supabase (voir LASTBITE.md pour la
// table de correspondance) — Supabase a assigné "hyper-action" au lieu de
// "manage-payment-methods" (piège connu : le texte pré-rempli du dialogue
// "Create new function" écrase le nom tapé s'il n'est pas effacé avant).
const MANAGE_PAYMENT_METHODS_FUNCTION_NAME = "hyper-action";

async function callManagePaymentMethods(body) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${MANAGE_PAYMENT_METHODS_FUNCTION_NAME}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur de paiement.");
  return data;
}

export async function listPaymentMethods() {
  const { methods } = await callManagePaymentMethods({ action: "list" });
  return methods;
}

export async function createSetupSession() {
  const { url } = await callManagePaymentMethods({ action: "create_setup_session" });
  return url;
}

export async function deletePaymentMethod(paymentMethodId) {
  await callManagePaymentMethods({ action: "delete", payment_method_id: paymentMethodId });
}
