# Visualiseur 3D — Salle D3 (parcours de visite v3)

Application web statique (HTML5 / CSS3 / JavaScript ES Modules + Three.js) pour visiter virtuellement la **salle D3** de l'abbaye de Cluny, dans le parcours de visite **v3** « De la pierre au jumeau numérique ».

Version reprise du visualiseur de l'amphi du cloître ([Heorty/visualisateur-amphi-du-cloitre](https://github.com/Heorty/visualisateur-amphi-du-cloitre)) : même navigation, même interface, avec la géométrie et les points de vue de la salle D3.

## Fonctionnalités

- **Navigation libre** : clavier `ZQSD` / `WASD` / flèches (AZERTY et QWERTY via `event.code`), `Shift` pour accélérer, glisser à la souris ou mode *Immersion* (PointerLock, double-clic).
- **Points de vue** : Accueil, Stations, Pièce phare, Vue d'ensemble (transitions fluides).
- **Mini-carte 2D** : plan de la salle (murs, fenêtres, portes, pièce phare, écran d'accueil), cliquable pour se téléporter.
- **Mobile** : gyroscope (`DeviceOrientationEvent`) et glisser tactile.
- Hauteur des yeux fixée à 1,60 m, déplacements bornés dans la salle.

## Structure du dépôt

```text
.
├── index.html                  # Page principale + HUD
├── style.css                   # Styles (glassmorphism, mini-carte, responsive)
├── app.js                      # Scène Three.js, contrôles, points de vue, mini-carte
├── salle_d3_parcours_v3.glb    # Modèle allégé exporté depuis Blender (glTF 2.0 binaire)
└── README.md
```

## Modèle 3D

Le `.glb` est une **copie allégée** du fichier Blender `Salle_D3_parcours_v2.blend` (parcours v3 : collection `Parcours_v3`), sans les éléments extérieurs (abbaye, cadastre, orthophoto), sans lumières ni caméras, sans animations, sans les textes 3D (panneaux et frises), sans les silhouettes fictives, avec plafond, couleurs de base des matériaux et compression Draco. Script : `parcours_v3b_couleurs_export.py` (dépôt local, dossier modelisation parcours v2). Le fichier Blender source n'est pas modifié.

Repère : X ∈ [0 ; 20,28] m du pignon d'entrée au pignon du fond, Y ∈ [0 ; 13,15] m du mur des fenêtres au mur opposé. Dans `app.js`, la conversion Blender → Three.js est faite par `bl(x, y)`.

## Lancer en local

Les modules ES et le chargement `.glb` nécessitent un serveur HTTP local (pas d'ouverture directe `file://`) :

```bash
python -m http.server 8000
```

Puis ouvrir `http://localhost:8000`.

## Déploiement sur GitHub Pages

1. Pousser le contenu de ce dossier sur la branche `main` du dépôt `Heorty/visualisateur-ahclam`.
2. Aller dans **Settings → Pages**.
3. Sélectionner **Deploy from a branch** → branche `main` → dossier `/ (root)`.
4. Le visualiseur sera accessible à l'adresse : `https://heorty.github.io/visualisateur-ahclam/`

## Avant / Après rénovation

Le bouton **Avant / Après** (haut de l'écran) bascule entre la ruine actuelle (`salle_d3_ruine.glb`, exportée d'une copie de `Salle_D3_ruine_v1.blend`) et le parcours v3 (`salle_d3_parcours_v3.glb`). Les lumières du parcours sont coupées dans l'état « Avant ». Script d'export de la ruine : `modelisation etat actuel/ruine/export_ruine_glb.py` (dépôt local).

## Parcours v3 (ateliers) — mise à jour du 22/12/2026

Le modèle « Après » est l'export définitif de la salle avec les 11 ateliers (`salle_d3_parcours_v3.glb`, issu de `modelisation ateliers v3/export_visualiseur/`). Le tracé complet de la mini-carte vient de `parcours_courbe_points_v3.json` (départ à l'entrée, pignon X = 20,28). Le parquet est texturé par l'appli (`textures/parquet_lames.jpg`, UV calculés au chargement). Un badge nomme l'atelier le plus proche. `outils/` : correction de secours des couleurs d'un GLB.
