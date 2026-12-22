// __BUILD_ID__ est remplacé par le SHA du commit à chaque déploiement (voir
// .github/workflows/deploy.yml) — ce fichier change donc toujours d'un
// déploiement à l'autre, ce qui déclenche systématiquement la détection de
// mise à jour côté navigateur et la bannière "Mettre à jour" (voir
// UpdatePrompt, main.jsx). Sans ce remplacement, le service worker ne
// changerait jamais d'octet entre deux mises en ligne et aucune mise à jour
// ne serait jamais détectée, quel que soit le nombre de déploiements.
const CACHE = "lastbite-eu-__BUILD_ID__";

// index.html n'est volontairement PAS préchargée ici : elle doit toujours
// passer par le réseau-prioritaire du fetch handler ci-dessous, jamais
// servie depuis une version figée au moment de l'installation du service
// worker (voir isHTML plus bas).
const ASSETS = ["./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  // Pas de skipWaiting() ici : le nouveau service worker reste en attente
  // jusqu'à ce que l'utilisateur clique "Mettre à jour" dans la bannière —
  // jamais de bascule silencieuse pendant qu'il utilise l'app.
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Le Cache API ne gère que les requêtes GET — laisser passer directement
  // au réseau tout le reste (POST vers les fonctions Edge Supabase pour le
  // paiement, etc.), sinon caches.match() sur une requête POST fait planter
  // toute la requête côté Safari.
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Sans ça, une requête tierce (pixel analytics, Tawk.to...) dont le
  // chemin se termine par "/" matcherait isHTML ci-dessous et se ferait
  // intercepter/mettre en cache par erreur, au lieu de partir normalement
  // au réseau sans passer par le SW.
  if (url.origin !== self.location.origin) return;

  const isHTML = url.pathname.endsWith(".html") || url.pathname.endsWith("/");

  if (isHTML) {
    // Réseau en priorité pour les pages HTML : index.html n'est pas hashée
    // par le build, donc une réponse mise en cache une fois serait resservie
    // pour toujours — une PWA installée ne verrait jamais les mises à jour.
    // On ne retombe sur le cache qu'en cas d'échec réseau (hors-ligne).
    // cache: "no-store" ignore aussi le cache HTTP du navigateur.
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => cached || fetch(req)))
    );
    return;
  }

  // Le reste (JS/CSS hashés par le build, icônes...) : sûr à servir depuis le
  // cache en priorité, le nom de fichier change si le contenu change.
  event.respondWith(caches.match(req).then((cached) => cached || fetch(req)));
});

self.addEventListener("push", (event) => {
  let payload = { title: "LastBite", body: "Nouveau panier disponible !" };
  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      data: { url: payload.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(url) && "focus" in client) return client.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
