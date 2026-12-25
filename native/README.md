# LastBite — build natif iOS / Android

Ce dossier encapsule la PWA existante (`apps/pwa`) dans une coquille
native avec [Capacitor](https://capacitorjs.com/), sans toucher au site
web déployé sur lastbite.eu. Même pattern que celui déjà en place pour
relief.lu (`relief-project/native/`).

## Build dans le cloud (recommandé)

Cette machine n'a ni Xcode complet (seulement les Command Line Tools), ni
CocoaPods, ni Android Studio configuré. Le build se fait donc entièrement
sur GitHub Actions, comme le déploiement web actuel.

**Déclencher un build :**

```bash
gh workflow run native-build.yml
```

Ou depuis GitHub : onglet **Actions** → **native-build** → **Run
workflow**.

**Récupérer le résultat :**

- Android : un fichier `.apk` de debug, téléchargeable comme artefact du
  run (installable directement sur un téléphone Android — pas besoin de
  compte Google Play pour ça).
- iOS : le workflow compile pour le **simulateur** uniquement (pas de
  signature requise), pour vérifier que tout s'assemble correctement. Pour
  un vrai build installable sur iPhone, il faudra un compte Apple
  Developer (voir plus bas).

## Build en local (si un jour la machine le permet)

`ios/` et `android/` sont committés (voir plus bas) — plus besoin de `cap
add`, seulement `cap sync` pour reporter le web buildé dedans :

```bash
cd ..
CAPACITOR_BUILD=1 npm run build:pwa
cd native
npm install
npm run sync          # prépare www/ à partir de apps/pwa/dist-native/
npx cap sync
npx cap open ios      # ouvre Xcode
npx cap open android  # ouvre Android Studio
```

Prérequis : Node.js, et pour iOS Xcode + CocoaPods (`brew install
cocoapods`), pour Android Android Studio avec `ANDROID_HOME` configuré.

**Note sur cette machine précise** : un JDK portable (Temurin 17) et le
SDK Android complet (émulateur + image système `android-33/google_apis/
x86_64`) ont été installés dans le cadre de ce chantier — un build Gradle
complet (`cd android && ./gradlew assembleDebug`) y fonctionne donc
réellement. En revanche, ses 4 Go de RAM ne suffisent pas à faire tourner
l'émulateur Android en plus de l'app Claude elle-même (testé : ça swap
lourdement et ne finit jamais de démarrer) — un vrai test visuel demande
soit un téléphone Android, soit une machine avec plus de RAM.

## Pourquoi un build web dédié (`dist-native/`, pas `dist/`)

`apps/pwa/dist/` (le vrai déploiement web, sous lastbite.eu/app/) a sa
base d'URL figée à `/app/` — chaque asset y est référencé en `/app/...`.
Capacitor sert `www/` depuis sa propre racine (pas sous `/app/`), donc ces
chemins absolus ne résolvent rien. `CAPACITOR_BUILD=1 npm run build:pwa`
(voir `apps/pwa/vite.config.js`) rebuild la même app avec une base
relative (`./`) dans un dossier séparé, `apps/pwa/dist-native/`, pour ne
jamais écraser le vrai build déployé.

## Pour aller plus loin (distribution réelle)

- **iOS** : un compte [Apple Developer Program](https://developer.apple.com/programs/)
  (99 $/an, vérification d'identité) est nécessaire pour signer un build
  destiné à un vrai iPhone, à TestFlight, ou à l'App Store. Un compte
  gratuit suffit en revanche pour obtenir un Team ID (nécessaire aux
  Universal Links, voir plus bas).
- **Android** : un compte [Google Play Developer](https://play.google.com/console/)
  (25 $ une fois, vérification d'identité) est nécessaire pour publier sur
  le Play Store — mais un `.apk` de debug se distribue déjà librement sans
  ce compte.
- **Icônes/splash screen** : une fois Node disponible en local, `npx
  @capacitor/assets generate` régénère toutes les tailles d'icônes à
  partir de `public/icon-512.png` (déjà le bon visuel).

## Universal Links / App Links

Le motif d'origine de cette coquille native : scanner le QR code d'une
fiche panier ouvre toujours Safari/Chrome, jamais l'app installée — limite
structurelle des PWA (voir LASTBITE.md). `ios/` et `android/` sont donc
committés (pas régénérés via `cap add` à chaque run) pour pouvoir y garder
ces réglages d'un build à l'autre :

- **Android** — `android/app/src/main/AndroidManifest.xml` porte un
  `intent-filter android:autoVerify="true"` sur `https://lastbite.eu/app/*`,
  vérifié automatiquement par Android au premier lancement contre
  `public/.well-known/assetlinks.json` (empreinte SHA-256 de la clé de
  signature `native/keystore/lastbite-debug.keystore` — fixe et committée,
  **jamais** la clé éphémère `~/.android/debug.keystore` générée par
  défaut, qui changerait d'une machine/run à l'autre et casserait la
  vérification). `android/app/build.gradle` force Gradle à toujours
  utiliser cette clé via `signingConfigs.debug`.
- **iOS** — `ios/App/App/App.entitlements` porte la capacité "Associated
  Domains" (`applinks:lastbite.eu`), référencée dans
  `App.xcodeproj/project.pbxproj` (`CODE_SIGN_ENTITLEMENTS`).
  `public/.well-known/apple-app-site-association` contient l'`appID`
  attendu (`<TEAM_ID>.eu.lastbite.app`) — **`TEAM_ID` doit être remplacé**
  par le vrai Team ID du compte Apple Developer (gratuit suffit, onglet
  Membership sur developer.apple.com) avant que ça fonctionne réellement.

**Côté app** : `apps/pwa/src/PwaRoot.jsx` écoute l'évènement
`@capacitor/app` `appUrlOpen` (uniquement en contexte natif,
`window.Capacitor?.isNativePlatform?.()`) pour que les liens profonds
(`?bag=`, `?ref=`, `?paymentMethodsSetup=`) fonctionnent aussi quand
l'app tourne déjà, pas seulement au lancement à froid.

**Si la clé de signature change un jour** (passage à une vraie clé de
release pour le Play Store) : regénérer l'empreinte (`keytool -list -v
-keystore <clé> -alias <alias>`) et mettre à jour
`public/.well-known/assetlinks.json` en conséquence — sinon App Links
cesse de fonctionner silencieusement (le lien rouvre le navigateur sans
erreur visible).
