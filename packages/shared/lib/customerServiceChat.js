// Nom réel déployé dans le dashboard Supabase (voir LASTBITE.md) — peut
// différer du nom du dossier source si Supabase l'a renommée à la création,
// même pattern que payments.js.
const CHAT_FUNCTION_NAME = "quick-function";

export async function askCustomerService(message, history) {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${CHAT_FUNCTION_NAME}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ message, history }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur du service client.");
  return data.reply;
}
