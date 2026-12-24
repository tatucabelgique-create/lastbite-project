import { supabase } from "./supabase";

// Insertion seule (pas de lecture côté client — voir schema-16-waitlist.sql) :
// collecte les emails des visiteurs dans une zone pas encore couverte,
// traité manuellement pour l'instant (pas d'envoi d'email automatique).
export async function joinWaitlist({ email, cityQuery, lat, lng }) {
  const { error } = await supabase.from("waitlist_signups").insert({
    email,
    city_query: cityQuery || null,
    lat: lat ?? null,
    lng: lng ?? null,
  });
  if (error) throw error;
}
