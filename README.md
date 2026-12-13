# Pixel Raider

Shoot'em up spatial arcade en pixel art — **tout le jeu tient dans un seul fichier `index.html`** (HTML + CSS + JS inline, zéro dépendance, zéro asset externe).

## Gameplay
- **Glisse** le doigt (ou la souris) pour piloter le vaisseau — le tir est **automatique**
- Sur desktop : flèches/WASD, `P` pause, `M` son — sur mobile : bouton son en bas à droite, tap pour reprendre
- Survis aux vagues d'ennemis (3 types), un **BOSS** toutes les 3 vagues
- Power-ups : **TIR x2/x3** (vert), **BOUCLIER** (cyan), **VIE** (cœur)
- **Pause automatique** dès que l'onglet perd le focus

## Intégration Playgama Bridge
Le SDK est chargé depuis le CDN directement dans `index.html` :
- `bridge.initialize()` puis `game_ready` après l'init (étape obligatoire de soumission)
- **Sauvegarde cloud** du meilleur score via `bridge.storage` (fallback `localStorage` en dev)
- **Interstitielle au game over** via `bridge.advertisement.showInterstitial()` — la plateforme choisit et sert la pub, avec 60 s minimum entre deux
- Mute/pause automatiques sur les événements plateforme
- En local, le SDK utilise sa plateforme mock : aucune pub, aucune erreur

## Tester en local
Ouvrir simplement `index.html` dans un navigateur — aucun serveur requis.

## Publier sur Playgama
1. Zipper `index.html` :
   ```bash
   zip pixel-raider.zip index.html
   ```
2. Sur playgama.com : « Add game » → uploader le zip
3. Titre, description, captures d'écran, catégorie **Arcade/Shooter**
