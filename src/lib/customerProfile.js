import { supabase } from "./supabase";

// "Détails du compte" (onglet Profil) — tout est optionnel, le client ne
// remplit que ce qu'il souhaite. null si jamais rien renseigné (pas de ligne
// créée tant qu'aucun champ n'a été sauvegardé une fois).
export async function getMyProfile() {
  const { data, error } = await supabase.from("customer_profiles").select("*").maybeSingle();
  if (error) throw error;
  return data;
}

// upsert plutôt qu'update : la ligne peut ne pas exister encore (1re
// modification) — policy RLS "users manage own customer profile" couvre
// aussi bien l'insert que l'update, un seul id possible (auth.uid()).
export async function saveMyProfileField(userId, field, value) {
  const { error } = await supabase
    .from("customer_profiles")
    .upsert({ id: userId, [field]: value, updated_at: new Date().toISOString() });
  if (error) throw error;
}
