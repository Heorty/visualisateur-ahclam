# Visualiseur 3D — Salle D3 (parcours de visite v3)

Application web statique (HTML5 / CSS3 / JavaScript ES Modules + Three.js) pour visiter virtuellement la **salle D3** de l'abbaye de Cluny, dans le parcours de visite « De la pierre au jumeau numérique ».

Version reprise du visualiseur de l'amphi du cloître ([Heorty/visualisateur-amphi-du-cloitre](https://github.com/Heorty/visualisateur-amphi-du-cloitre)) : même navigation, même interface, avec la géométrie et les points de vue de la salle D3.

## Fonctionnalités

- **Navigation libre** : clavier `ZQSD` / `WASD` / flèches (AZERTY et QWERTY via `event.code`), `Shift` pour accélérer, glisser à la souris ou mode *Immersion* (PointerLock, double-clic).
- **Vue d'ensemble** : bouton placé dans le plan 2D.
- **Mini-carte 2D** : plan de la salle (murs, fenêtres, portes, pièce phare, écran d'accueil), cliquable pour se téléporter.
- **Mobile** : un toucher bref fait avancer jusqu’à l’endroit visé (devant l’objet touché), glisser pour regarder, pincer pour zoomer (molette sur ordinateur), gyroscope (`DeviceOrientationEvent`).
- **Accueil** : un écran explique les commandes à la première visite (différent sur téléphone et sur ordinateur) ; le bouton « ? » le rouvre.
- **Flèches ‹ ›** : passer de stand en stand dans l'ordre de la visite (accueil, 15, 1, 11, 3, 2, 16, 12, 4, 14, 8, 5, 7, 13, 6, 10, 9). Le trajet contourne meubles, écran et poteaux.
- Hauteur des yeux fixée à 1,60 m, déplacements bornés dans la salle.

## Structure du dépôt

```text
.
├── index.html                  # Page principale + HUD
├── style.css                   # Styles (glassmorphism, mini-carte, responsive)
├── app.js                      # Scène Three.js, contrôles, points de vue, mini-carte
├── salle_d3_v16.glb             # Modèle « Après » exporté depuis Blender
├── salle_d3_ruine.glb          # Modèle « Avant »
├── descriptions.js             # Textes des ateliers
├── textures/                   # Parquet
└── README.md
```

## Modèle 3D

`salle_d3_v16.glb` est l'export allégé de la salle (version 16, 23/12/2026) : objets fusionnés par matériau, compression Draco, environ 170 000 triangles. Les positions des ateliers et le tracé au sol sont écrits dans `app.js`. Les textes du menu de proximité sont dans `descriptions.js`.

Repère : X ∈ [0 ; 20,28] m le long de la salle, Y ∈ [0 ; 13,15] m du mur des fenêtres au mur opposé. Dans `app.js`, la conversion Blender vers Three.js est faite par `bl(x, y)`.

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

Le bouton **Avant / Après** bascule entre la ruine (`salle_d3_ruine.glb`, téléchargée au premier clic) et la salle rénovée (`salle_d3_v16.glb`). Les lumières du parcours sont coupées dans l'état « Avant ».
