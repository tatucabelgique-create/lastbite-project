import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

export async function getMyFavoriteMerchantIds(userId) {
  const { data, error } = await supabase.from("favorites").select("merchant_id").eq("user_id", userId);
  if (error) throw error;
  return new Set((data || []).map((f) => f.merchant_id));
}

export async function addFavorite(userId, merchantId) {
  const { error } = await supabase.from("favorites").insert({ user_id: userId, merchant_id: merchantId });
  if (error) throw error;
}

export async function removeFavorite(userId, merchantId) {
  const { error } = await supabase.from("favorites").delete().eq("user_id", userId).eq("merchant_id", merchantId);
  if (error) throw error;
}

// Même pattern que relief-project/src/lib/favorites.js : mise à jour
// optimiste (le cœur réagit tout de suite) avec retour en arrière silencieux
// en cas d'erreur réseau — un favori est un geste secondaire, pas la peine
// d'interrompre la navigation avec un message d'erreur pour ça.
export function useFavorites(user) {
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  // Même protection que isAdmin/myReservations dans App.jsx : ignore une
  // réponse réseau en retard si l'utilisateur a changé entre-temps (même
  // téléphone, déconnexion puis reconnexion avec un autre compte).
  const userIdRef = useRef(null);

  useEffect(() => {
    userIdRef.current = user?.id ?? null;
    if (!user) {
      setFavoriteIds(new Set());
      return;
    }
    const requestedUserId = user.id;
    getMyFavoriteMerchantIds(user.id).then((ids) => {
      if (requestedUserId === userIdRef.current) setFavoriteIds(ids);
    });
  }, [user]);

  const toggleFavorite = useCallback(
    async (merchantId) => {
      if (!user) return;
      const isFav = favoriteIds.has(merchantId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        isFav ? next.delete(merchantId) : next.add(merchantId);
        return next;
      });
      try {
        if (isFav) await removeFavorite(user.id, merchantId);
        else await addFavorite(user.id, merchantId);
      } catch {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          isFav ? next.add(merchantId) : next.delete(merchantId);
          return next;
        });
      }
    },
    [user, favoriteIds]
  );

  return { favoriteIds, toggleFavorite };
}
