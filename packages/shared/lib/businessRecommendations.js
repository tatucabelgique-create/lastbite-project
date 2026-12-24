import { supabase } from "./supabase";

export async function submitBusinessRecommendation({ userId, name, address, lat, lng, reasonKey }) {
  const { error } = await supabase.from("business_recommendations").insert({
    suggested_by: userId || null,
    business_name: name,
    address: address || null,
    lat: lat ?? null,
    lng: lng ?? null,
    reason_key: reasonKey,
  });
  if (error) throw error;
}
