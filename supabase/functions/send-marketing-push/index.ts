// Supabase Edge Function — dashboard admin, bouton "Push marketing" (voir
// AdminMarketingPush.jsx, LASTBITE.md). Envoie une notification à TOUS les
// abonnés push, pas juste ceux d'un commerçant favori (contrairement à
// notify-new-bag).
// À déployer depuis le dashboard Supabase (Edge Functions → Code → coller
// ceci → Deploy) — vérifier le nom réellement attribué tout de suite après
// et mettre à jour MARKETING_PUSH_FUNCTION_NAME côté client + la table de
// correspondance dans LASTBITE.md.
//
// Appelée avec le vrai token de session de l'admin (pas la clé anon, pas un
// secret séparé type relief.lu/MARKETING_PUSH_SECRET) : "Enforce JWT
// Verification" doit rester COCHÉ — la passerelle Supabase vérifie déjà la
// signature avant que ce code ne s'exécute. On décode juste le payload du
// JWT pour lire email+aal, même garde-fou que les policies RLS admin
// (`auth.jwt() ->> 'email'`/`'aal'`) plutôt qu'un 2e système de secret
// parallèle — pas besoin du contournement CORS que relief.lu doit faire
// pour passer un admin_secret dans le corps (son vrai motif : sa page
// marketing est une route cachée EN DEHORS du 2FA d'AdminView ; ici, ce
// bouton est nécessairement affiché à l'intérieur d'AdminView, déjà
// protégé par le TOTP natif de Supabase).
//
// Utilise @negrel/webpush (natif Deno) plutôt que le paquet npm "web-push"
// (pensé pour Node), qui plante sous Deno — même choix que relief.lu et
// notify-new-bag/send-daily-reminders.

import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:contact@lastbite.eu";
const ADMIN_EMAIL = "contact@lastbite.eu";

function b64urlToBytes(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToB64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Reconstruit la paire de clés VAPID existante (les mêmes clés déjà connues
// du navigateur des utilisateurs, indispensable pour ne pas invalider les
// abonnements déjà créés) au format JWK attendu par le crypto natif de Deno.
async function loadVapidKeys(): Promise<CryptoKeyPair> {
  const rawPublic = b64urlToBytes(VAPID_PUBLIC_KEY); // 0x04 || X(32) || Y(32)
  const x = bytesToB64url(rawPublic.slice(1, 33));
  const y = bytesToB64url(rawPublic.slice(33, 65));
  const d = bytesToB64url(b64urlToBytes(VAPID_PRIVATE_KEY));

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["verify"]
  );
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign"]
  );
  return { publicKey, privateKey };
}

const vapidKeys = await loadVapidKeys();
const appServer = await webpush.ApplicationServer.new({
  contactInformation: VAPID_SUBJECT,
  vapidKeys,
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Décode juste le payload (2e segment) du JWT déjà vérifié par la
// passerelle Supabase — pas de vérification de signature ici, elle a déjà
// eu lieu avant que cette fonction ne s'exécute ("Enforce JWT
// Verification"). Lit les mêmes claims que les policies RLS admin.
function decodeJwtPayload(token: string): { email?: string; aal?: string } {
  const payload = token.split(".")[1];
  const json = new TextDecoder().decode(b64urlToBytes(payload));
  return JSON.parse(json);
}

Deno.serve(async (req) => {
  // Le navigateur envoie d'abord une requête OPTIONS de vérification (sans
  // corps) avant le vrai POST.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  let claims: { email?: string; aal?: string } = {};
  try {
    claims = decodeJwtPayload(token);
  } catch {
    // claims reste vide, rejeté ci-dessous
  }

  if (claims.email !== ADMIN_EMAIL || claims.aal !== "aal2") {
    return new Response(JSON.stringify({ error: "Accès refusé." }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { title, body, url } = await req.json();
  if (!title || !body) {
    return new Response(JSON.stringify({ error: "Titre et message requis." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");

  const notification = JSON.stringify({ title, body, url: url || "./" });
  const staleIds: string[] = [];
  let sent = 0;

  await Promise.all(
    (subs ?? []).map(async (sub) => {
      try {
        const subscriber = appServer.subscribe({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        });
        await subscriber.pushTextMessage(notification, {});
        sent++;
      } catch (err) {
        // 404/410 = l'abonnement n'existe plus côté navigateur, on le nettoie.
        const status = err?.response?.status;
        if (status === 404 || status === 410) staleIds.push(sub.id);
      }
    })
  );

  if (staleIds.length) {
    await supabase.from("push_subscriptions").delete().in("id", staleIds);
  }

  return new Response(JSON.stringify({ sent, total: subs?.length ?? 0 }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
