import { supabase } from "./supabase";

// Jours ISO : 1 = lundi ... 7 = dimanche (même convention que l'Edge
// Function send-daily-reminders, qui convertit new Date().getUTCDay() vers
// ce format avant de comparer).
export async function getDailyReminderDays(userId) {
  const { data, error } = await supabase.from("daily_reminders").select("days").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data?.days ?? [];
}

export async function setDailyReminderDays(userId, days) {
  const { error } = await supabase
    .from("daily_reminders")
    .upsert({ user_id: userId, days, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
}
