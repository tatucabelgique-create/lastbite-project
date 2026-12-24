// Vérification côté serveur (is_admin(), voir db/schema-10-admin-verification.sql)
// plutôt qu'une constante email comparée ici — même raison que relief.lu
// (lib/admin.js) : sinon l'adresse admin serait lisible en clair dans le
// bundle JS livré à chaque visiteur (devtools → Sources).
import { supabase } from "./supabase";

export async function checkIsAdmin() {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) {
    console.error(error);
    return false;
  }
  return data === true;
}
