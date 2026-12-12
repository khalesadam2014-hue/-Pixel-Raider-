# Pixel Raider

Shoot'em up spatial arcade en pixel art, 100% HTML5 (JavaScript pur + Canvas, zéro dépendance, zéro asset externe), intégré au **Playgama Bridge SDK**.

## Gameplay
- **Glisse** le doigt (ou la souris) pour piloter le vaisseau — le tir est **automatique**
- Sur desktop : flèches/WASD, `P` pause, `M` son — sur mobile : bouton son en bas à droite, tap pour reprendre
- Survis aux vagues d'ennemis (3 types), un **BOSS** toutes les 3 vagues
- Power-ups : **TIR x2/x3** (vert), **BOUCLIER** (cyan), **VIE** (cœur)
- **Pause automatique** dès que l'onglet perd le focus

## Intégration Playgama Bridge
Le SDK est chargé depuis le CDN (`index.html`) et piloté par `game.js` :
- `bridge.initialize()` puis `game_ready` envoyé après l'init
- **Sauvegarde cloud** du meilleur score via `bridge.storage` (fallback `localStorage` en dev)
- **Interstitielle** au game over (placement `game_over`), uniquement si supportée
- Mute/pause automatiques sur les événements plateforme (`AUDIO_STATE_CHANGED`, `PAUSE_STATE_CHANGED`)
- En local, le SDK passe sur sa plateforme mock : aucune erreur, tout fonctionne normalement
- `playgama-bridge-config.json` : config des placements publicitaires

## Tester en local
```bash
cd pixel-raider
python3 -m http.server 8080
# ouvrir http://localhost:8080
```

## Publier sur Playgama
1. Créer un compte développeur sur playgama.com
2. Zipper le contenu du dossier :
   ```bash
   cd pixel-raider && zip -r ../pixel-raider.zip index.html style.css game.js playgama-bridge-config.json
   ```
3. Sur Playgama : « Add game » / « Upload game » → uploader `pixel-raider.zip`
4. Renseigner : titre, description, captures d'écran, catégorie **Arcade/Shooter**

## Fichiers
| Fichier | Rôle |
|---|---|
| `index.html` | Page hôte + canvas responsive + script Bridge CDN |
| `style.css` | Plein écran, rendu pixelated, tactile |
| `game.js` | Tout le jeu : sprites pixel art générés en code, sons WebAudio, vagues, boss, power-ups, pause, Bridge SDK |
| `playgama-bridge-config.json` | Config SDK Bridge (placements interstitielles) |
