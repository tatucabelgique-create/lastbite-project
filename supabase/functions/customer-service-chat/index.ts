// Assistant "Service client" (onglet Profil) — appelle Gemini (tier gratuit
// Google AI Studio) plutôt qu'un modèle payant, choix explicite de
// l'utilisateur pour démarrer à coût nul. Secret requis (Supabase Dashboard
// → Edge Functions → Secrets) : GEMINI_API_KEY (récupérée sur
// https://aistudio.google.com/apikey).
//
// Pas d'accès aux vraies données de réservation ici volontairement — le chip
// "Besoin d'aide pour une commande en cours ?" affiche la dernière
// réservation du client directement depuis le front (lib/reservations.js,
// déjà chargé), sans passer par l'IA : plus fiable, plus rapide, et ça
// économise un appel payant pour une info qu'on a déjà en base.
//
// Limites volontaires pour contenir le coût (le tier gratuit Gemini a un
// quota par minute/jour) : message plafonné à 500 caractères, historique
// limité aux 6 derniers échanges envoyés par le client.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
// Repli automatique : le tier gratuit peut être surchargé par intermittence
// ("high demand" ou timeout, constaté en test) — on essaie le modèle le
// plus récent d'abord, et si ça échoue (erreur OU délai > 12s), on retente
// avec un modèle moins demandé plutôt que de faire attendre le client ou de
// lui renvoyer une erreur pour un simple pic de charge chez Google.
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
const PER_MODEL_TIMEOUT_MS = 12000;

const SYSTEM_PROMPT = `Tu es l'assistant du service client de LastBite, une marketplace anti-gaspillage alimentaire (Belgique, France, Allemagne). Les clients réservent et paient en ligne des "sachets surprise" de commerçants (boulangeries, épiceries...) à prix réduit, puis les récupèrent en magasin sur un créneau donné (retrait en magasin UNIQUEMENT, aucune livraison). Réponds en français, de façon brève et utile. Si tu ne sais pas répondre avec certitude, invite poliment à écrire à contact@lastbite.eu plutôt que d'inventer une information.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { message, history } = await req.json();
    const trimmed = (message || "").toString().slice(0, 500);
    if (!trimmed.trim()) {
      return new Response(JSON.stringify({ error: "Message vide." }), { status: 400, headers: corsHeaders });
    }

    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
    const contents = [
      { role: "user", parts: [{ text: SYSTEM_PROMPT }] },
      { role: "model", parts: [{ text: "Compris." }] },
      ...recentHistory.map((h: { role: string; text: string }) => ({
        role: h.role === "bot" ? "model" : "user",
        parts: [{ text: (h.text || "").toString().slice(0, 500) }],
      })),
      { role: "user", parts: [{ text: trimmed }] },
    ];

    let lastError = "Erreur du service IA.";
    for (const model of MODELS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), PER_MODEL_TIMEOUT_MS);
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        const data = await res.json();
        if (!res.ok) {
          lastError = data.error?.message || lastError;
          continue; // essaie le modèle suivant (surcharge, modèle retiré, etc.)
        }
        const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (reply) {
          return new Response(JSON.stringify({ reply }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        lastError = "Réponse vide du modèle.";
      } catch (err) {
        clearTimeout(timer);
        lastError = err instanceof Error && err.name === "AbortError" ? "Le modèle met trop de temps à répondre." : String(err);
      }
    }

    // Tous les modèles ont échoué — pas d'erreur technique affichée au
    // client, un message utile à la place (voir CustomerServiceModal.jsx,
    // qui affiche déjà ce genre de texte en filet de sécurité de son côté).
    console.error("Tous les modèles Gemini ont échoué:", lastError);
    return new Response(
      JSON.stringify({ reply: "Désolé, le service est momentanément surchargé. Écris-nous à contact@lastbite.eu si c'est urgent." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Erreur inconnue." }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
