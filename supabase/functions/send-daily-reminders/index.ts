// Supabase Edge Function — rappel quotidien générique (façon TGTG), déclenchée
// par le job planifié pg_cron, pas par le client. Envoie un rappel à tous les
// utilisateurs ayant coché le jour courant dans NotificationSettings.jsx.
// Authentification : secret maison (CRON_SECRET, en-tête x-cron-secret) plutôt
// que le JWT Supabase — voir LASTBITE.md ("Git push bloqué...") et RELIEF.md
// pour le contexte (un JWT se corrompt trop facilement collé dans le SQL
// Editor ; "Enforce JWT Verification" doit rester décoché sur cette fonction).
// À déployer depuis le dashboard Supabase (Edge Functions → Code → coller
// ceci → Deploy) — vérifier le nom réellement attribué tout de suite après
// (voir la table de correspondance dans LASTBITE.md).

import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:contact@lastbite.eu";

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

// Même reconstruction de clés VAPID que notify-new-bag.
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok");

  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // ISO : 1 = lundi ... 7 = dimanche. Date.getUTCDay() renvoie 0 = dimanche,
  // d'où le mapping ci-dessous.
  const jsDay = new Date().getUTCDay();
  const isoDay = jsDay === 0 ? 7 : jsDay;

  const { data: reminders } = await supabase.from("daily_reminders").select("user_id").contains("days", [isoDay]);
  const userIds = (reminders ?? []).map((r) => r.user_id);
  if (!userIds.length) return new Response("no subscribers today", { status: 200 });

  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", userIds);

  // Jour en toutes lettres pour le titre ("Votre rappel du lundi !") — index 0
  // inutilisé, isoDay va de 1 (lundi) à 7 (dimanche), voir plus haut.
  const DAY_NAMES_FR = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const notification = JSON.stringify({
    title: `Votre rappel du ${DAY_NAMES_FR[isoDay]} !`,
    body: "Vous nous avez demandé de vous rappeler de vérifier quels paniers surprise sont disponibles aujourd'hui 🍕🥐🥙",
    url: "./",
  });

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
    headers: { "Content-Type": "application/json" },
  });
});
