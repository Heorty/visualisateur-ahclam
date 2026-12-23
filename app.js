import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DESCRIPTIONS } from './descriptions.js';

// ============================================================
// Configuration géométrique — salle D3, parcours de visite v3
// Le GLB est exporté de Blender (Z-up) : X ∈ [0, 20,28] = pignon d'entrée → pignon du fond,
// Y ∈ [0, 13,15] = mur des fenêtres → mur opposé, Z = hauteur (sol Z = 0).
// Dans la scène Three.js le modèle est pivoté de +90° autour de Y et décalé de +6,575 m en X,
// pour que l'entrée soit en Z = 0 et le fond en Z = -20,28 (axe long vers -Z, comme l'ancien visualiseur).
// Conversion Blender (X, Y) → Three.js : x = 6,575 − Y ; z = −X ; y = hauteur.
// ============================================================
const MODEL_URL = './salle_d3_v17.glb';
const RUINE_URL = './salle_d3_ruine.glb';  // état avant rénovation (ruine)
const EYE_HEIGHT = 1.60;
const ROOM_W = 13.15;   // largeur (Blender Y)
const ROOM_L = 20.28;   // longueur (Blender X)
const MODEL_OFFSET_X = ROOM_W / 2;

// Coordonnées de plan Blender (X, Y) → position Three.js à hauteur des yeux
function bl(xb, yb) {
  return new THREE.Vector3(MODEL_OFFSET_X - yb, EYE_HEIGHT, -xb);
}

const GALLERY = {
  wallMinX: -ROOM_W / 2,
  wallMaxX: ROOM_W / 2,
  wallMaxZ: 0.0,       // Pignon d'entrée
  wallMinZ: -ROOM_L,   // Pignon du fond (pièce phare)
  // Limites de déplacement (garde-fous intérieurs)
  walkMinX: -ROOM_W / 2 + 0.6,
  walkMaxX:  ROOM_W / 2 - 0.6,
  walkMaxZ: -0.6,
  walkMinZ: -ROOM_L + 0.6,
};

// Points de vue prédéfinis (coordonnées de plan, puis conversion)
const PRESETS = {
  entree: {
    label: 'Accueil',
    pos: bl(19.5, 11.5),      // départ du tracé (19,7 ; 11,9), pignon d'entrée X = 20,28, regard vers l'écran courbe
    target: bl(14.7, 8.3),
  },
  ensemble: {
    label: "Vue d'ensemble",
    pos: bl(19.3, 0.8),       // coin entrée / fenêtres, regard vers le pignon du tableau
    target: bl(2.0, 9.0),
  },
};

// ------------------------------------------------------------
// Parcours complet : ateliers (centre et emprise en repère Blender, d'après le cahier des charges 3D
// et les décalages appliqués dans Salle_D3_ateliers_v3_d.blend) et tracé au sol.
// rot = rotation Z de l'atelier ; avec |rot| = 90° l'emprise est tournée.
// ------------------------------------------------------------
const ATELIERS = [
  { n: 1, nom: "Bâtir : mille ans de techniques", x: 9.55, y: 13.05, l: 6.0, p: 0.2, rot: 180 },
  { n: 2, nom: "Maquette de l'abbaye", x: 10.05, y: 10.445, l: 2.3, p: 2.05, rot: 180 },
  { n: 3, nom: "Construire librement : eau et énergie", x: 8.15, y: 6.75, l: 2.6, p: 1.2, rot: 0 },
  { n: 4, nom: "Lever, tirer, compter", x: 5.75, y: 6.75, l: 1.3, p: 1.2, rot: 0 },
  { n: 5, nom: "Étude d'une arche", x: 5.05, y: 12.25, l: 1.3, p: 1.2, rot: 180 },
  { n: 6, nom: "Construire une arche", x: 3.65, y: 12.3, l: 1.2, p: 0.8, rot: 180 },
  { n: 7, nom: "Charpentes : ça tient sans clou", x: 3.8, y: 9.35, l: 1.2, p: 0.8, rot: 0 },
  { n: 8, nom: "Frise des ingénieurs, 910 à aujourd'hui", x: 0.6, y: 9.55, l: 5.8, p: 1.2, rot: -90 },
  { n: 9, nom: "La vitrine des élèves", x: 0.4, y: 3.5, l: 5.0, p: 0.5, rot: -90 },
  { n: 10, nom: "Jumeau numérique de D3", x: 3.6, y: 3.205, l: 1.7, p: 0.95, rot: 0 },
  { n: 11, nom: "Dessine comme un ingénieur", x: 5.05, y: 1.0, l: 5.0, p: 0.7, rot: 0 },
  { n: 12, nom: "Une pièce, mille ans d'outils", x: 7.15, y: 5.15, l: 5.3, p: 0.9, rot: 180 },
  { n: 13, nom: "Du bois au métal : la fonderie", x: 10.23, y: 1.57, l: 2.0, p: 2.14, rot: 90 },
  { n: 14, nom: "Cobot et fabrication", x: 15.0, y: 3.95, l: 3.8, p: 2.5, rot: 0 },
  { n: 15, nom: "Une usine en direct", x: 15.0, y: 0.85, l: 5.2, p: 0.9, rot: 0 },
  { n: 16, nom: "À vous : métiers et formations", x: 19.83, y: 3.1, l: 5.4, p: 0.9, rot: 90 },
];
// Bancs de repos (plan) : droits [x, y, longueur, profondeur] et banc courbe au dos de l'écran
const BANCS = [[8.36, 0.8, 1.2, 0.4], [6.85, 2.95, 1.2, 0.4], [8.35, 2.95, 1.2, 0.4]];
const BANC_COURBE = { x: 16.63, y: 10.03, r: 3.9799999999999995, a0: 194, a1: 221 };
for (const a of ATELIERS) {
  const q = Math.abs(a.rot) === 90;
  a.dx = q ? a.p : a.l;   // étendue selon X Blender
  a.dy = q ? a.l : a.p;   // étendue selon Y Blender
}
// Stands dans l'ordre de la visite (celui du tracé au sol). « vue » = où se placer,
// « vers » = ce qu'on regarde (X, Y Blender), « h » = hauteur regardée.
const STANDS = [
  { n: 0, vue: [19.5, 11.5], vers: [14.7, 8.3], h: 1.6 },
  { n: 1, vue: [7.9, 11.2], vers: [9.9, 13.05], h: 1.3 },
  { n: 2, vue: [10.05, 7.9], vers: [10.05, 10.3], h: 0.6 },
  { n: 3, vue: [8.15, 8.7], vers: [8.15, 6.75], h: 0.9 },
  { n: 4, vue: [5.6, 8.7], vers: [5.75, 6.75], h: 1.0 },
  { n: 5, vue: [5.05, 10.0], vers: [5.05, 12.25], h: 0.8 },
  { n: 6, vue: [3.65, 10.2], vers: [3.65, 12.3], h: 0.8 },
  { n: 7, vue: [3.8, 10.7], vers: [3.8, 9.35], h: 0.8 },
  { n: 8, vue: [3.0, 8.0], vers: [0.6, 8.5], h: 1.3 },
  { n: 9, vue: [2.3, 4.6], vers: [0.4, 3.5], h: 0.8 },
  { n: 10, vue: [3.6, 4.8], vers: [3.6, 3.2], h: 0.4 },
  { n: 11, vue: [5.3, 2.6], vers: [4.8, 0.9], h: 0.8 },
  { n: 12, vue: [7.6, 3.7], vers: [7.15, 5.15], h: 0.9 },
  { n: 13, vue: [8.6, 3.4], vers: [10.3, 1.3], h: 0.8 },
  { n: 14, vue: [12.6, 3.6], vers: [14.8, 3.9], h: 1.0 },
  { n: 15, vue: [13.3, 2.9], vers: [14.8, 0.8], h: 0.9 },
  { n: 16, vue: [17.0, 3.1], vers: [19.9, 3.1], h: 1.4 },
];
for (const s of STANDS) {
  PRESETS[`stand${s.n}`] = { pos: bl(...s.vue), target: bl(...s.vers).setY(s.h) };
}

// Écran courbe (A00) : arc de rayon 3.70 m centré en (16.63 ; 10.03), angles 152° à 307° (repère Blender)
const ECRAN = { x: 16.63, y: 10.03, r: 3.7, a0: 152, a1: 307 };
// Tracé complet au sol (Blender X ; Y), de l'entrée à la sortie : courbe exportée de Blender
const TRACE_COMPLET = [
  [19.7,12.05],[19.211,12.153],[18.721,12.255],[18.231,12.354],[17.74,12.452],[17.248,12.539],[16.752,12.608],[16.254,12.653],[15.755,12.672],[15.254,12.669],[14.755,12.649],[14.258,12.596],[13.771,12.482],[13.287,12.357],[12.794,12.27],[12.296,12.23],[11.796,12.221],[11.296,12.221],[10.796,12.223],[10.295,12.222],[9.795,12.221],[9.296,12.204],[8.809,12.096],[8.371,11.857],[8.034,11.492],[7.852,11.028],[7.777,10.534],[7.756,10.035],[7.753,9.535],[7.576,9.074],[7.178,8.783],[6.686,8.711],[6.197,8.808],[5.772,9.065],[5.515,9.488],[5.376,9.969],[5.159,10.417],[4.796,10.755],[4.318,10.891],[3.819,10.906],[3.321,10.858],[2.844,10.714],[2.477,10.383],[2.284,9.924],[2.191,9.433],[2.169,8.933],[2.14,8.434],[2.045,7.944],[1.901,7.465],[1.718,6.999],[1.529,6.536],[1.424,6.049],[1.449,5.55],[1.546,5.06],[1.622,4.566],[1.665,4.067],[1.699,3.568],[1.729,3.069],[1.847,2.586],[2.165,2.207],[2.629,2.032],[3.128,2.011],[3.628,2.024],[4.128,2.034],[4.608,2.159],[4.964,2.503],[5.17,2.957],[5.32,3.433],[5.651,3.801],[6.105,4.003],[6.6,4.069],[7.1,4.079],[7.6,4.073],[8.1,4.045],[8.597,3.987],[9.089,3.899],[9.58,3.806],[10.074,3.724],[10.57,3.662],[11.069,3.628],[11.555,3.519],[11.983,3.265],[12.312,2.89],[12.649,2.524],[13.113,2.346],[13.61,2.291],[14.11,2.278],[14.61,2.281],[15.11,2.292],[15.61,2.302],[16.11,2.287],[16.607,2.238],[17.103,2.174],[17.6,2.112],[18.089,2.174],[18.389,2.559],[18.497,3.047],[18.546,3.544],[18.587,4.043],[18.639,4.54],[18.707,5.036],[18.81,5.525],[18.952,6.005],[19.129,6.472],[19.325,6.932],[19.473,7.409],[19.561,7.902],[19.605,8.4],[19.618,8.9],[19.617,9.4],[19.609,9.9],[19.6,10.4]
];  // tracé v16 (112 points, 55.5 m)

// Ouvertures pour la mini-carte (coordonnées Three.js)
const MAP_OPENINGS = [
  // Porte d'entrée (pignon d'entrée, Blender Y ∈ [9,5 ; 12,65])
  { side: 'front', x1: MODEL_OFFSET_X - 12.65, x2: MODEL_OFFSET_X - 9.5, color: '#e5b365' },
  // Porte du mur opposé (Blender X ∈ [1,53 ; 2,77], Y = 13,15)
  { side: 'left', z1: -1.53, z2: -2.77, color: '#64b5f6' },
  // Mur des fenêtres (Blender Y = 0, X ∈ [0,16 ; 20,12])
  { side: 'right', z1: -0.16, z2: -20.12, color: '#9fd3ff' },
];

// ============================================================
// Éléments DOM
// ============================================================
const canvas = document.getElementById('scene-canvas');
const loadingScreen = document.getElementById('loading-screen');
const progressBar = document.getElementById('progress-bar');
const progressPercent = document.getElementById('progress-percent');
const progressStatus = document.getElementById('progress-status');

const minimapPanel = document.getElementById('minimap-panel');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');
const btnMinimapToggle = document.getElementById('btn-minimap-toggle');

const btnOverview = document.getElementById('btn-overview');
const btnHelp = document.getElementById('btn-help');
const btnHelpClose = document.getElementById('btn-help-close');
const helpModal = document.getElementById('help-modal');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnPointerLock = document.getElementById('btn-pointerlock');
const btnGyro = document.getElementById('btn-gyro');
const reticle = document.getElementById('reticle');
const toastEl = document.getElementById('toast');

// ============================================================
// Initialisation Three.js
// ============================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Rien ne bouge dans la salle : les ombres sont calculées seulement quand le modèle change.
renderer.shadowMap.autoUpdate = false;
// Image redessinée seulement quand quelque chose a changé.
let needsRender = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfd8e3');
scene.fog = new THREE.Fog('#cfd8e3', 38, 78);

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.08,
  120
);
camera.rotation.order = 'YXZ';

// Éclairage : lumière naturelle depuis les fenêtres (mur à +X), fond chaud, appoint d'entrée
const hemiLight = new THREE.HemisphereLight('#eef4ff', '#8f7d67', 0.95);
hemiLight.position.set(0, 8, -10);
scene.add(hemiLight);

// Lumière des fenêtres (côté +X de la scène)
const archDaylight = new THREE.DirectionalLight('#f6f8ff', 1.35);
archDaylight.position.set(30, 6.5, -10);
archDaylight.target.position.set(0, 1.0, -10);
archDaylight.castShadow = true;
archDaylight.shadow.mapSize.set(1024, 1024);
archDaylight.shadow.camera.near = 1;
archDaylight.shadow.camera.far = 70;
archDaylight.shadow.camera.left = -14;
archDaylight.shadow.camera.right = 14;
archDaylight.shadow.camera.top = 12;
archDaylight.shadow.camera.bottom = -12;
archDaylight.shadow.bias = -0.0005;
scene.add(archDaylight);
scene.add(archDaylight.target);

// Contre-éclairage doux depuis l'entrée
const entranceFill = new THREE.DirectionalLight('#fff2df', 0.55);
entranceFill.position.set(-1.5, 4.5, 8);
scene.add(entranceFill);

// Appoints chauds suspendus le long de l'allée centrale (repères, non issus du GLB)
const parcoursLights = [];   // lumières propres à l'état « après » (parcours)
const lanternPositions = [
  { x: 0, y: 3.4, z: -4.5, intensity: 14, distance: 14 },
  { x: 0, y: 3.4, z: -10.1, intensity: 16, distance: 16 },
  { x: 0, y: 3.4, z: -16.0, intensity: 14, distance: 14 },
];
for (const l of lanternPositions) {
  const pl = new THREE.PointLight('#ffd8a3', l.intensity, l.distance, 1.6);
  pl.position.set(l.x, l.y, l.z);
  scene.add(pl);
  parcoursLights.push(pl);
}

// Accent chaud discret sur la pièce phare (fond de la salle)
const stageAccent = new THREE.SpotLight('#ffdfb0', 18, 12, Math.PI / 4, 0.55, 1.4);
stageAccent.position.set(MODEL_OFFSET_X - 4.35, 3.8, -15.3);
stageAccent.target.position.set(MODEL_OFFSET_X - 4.35, 0.9, -15.3);
scene.add(stageAccent);
scene.add(stageAccent.target);
parcoursLights.push(stageAccent);

// ============================================================
// État de la caméra & navigation
// ============================================================
let yaw = 0;
let currentStand = 0;   // stand choisi avec les flèches ; null si le visiteur s'est déplacé librement
let pitch = 0;
const velocity = new THREE.Vector3();
const pressedKeys = new Set();

let isDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
const DRAG_SENSITIVITY = 0.0028;
const LOCK_SENSITIVITY = 0.0021;
const WALK_SPEED = 4.2;
const SPRINT_MULTIPLIER = 1.9;
const DAMPING = 10.5;

// Animation de transition fluide (lerp)
let transition = null; // { startPos, endPos, startYaw, endYaw, startPitch, endPitch, elapsed, duration }

// ============================================================
// État du gyroscope (DeviceOrientationEvent — horizon verrouillé)
// ============================================================
let gyroEnabled = false;
let gyroCalibrated = false;
let gyroYawOffset = 0;
let gyroDesiredYaw = null;
let gyroLatestEvent = null;

const gyroEuler = new THREE.Euler();
const gyroQ1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -PI/2 autour de X (caméra arrière)
const gyroRawQuat = new THREE.Quaternion();
const gyroFwd = new THREE.Vector3();
const camForward = new THREE.Vector3();
let gyroSnapNextFrame = false;
let gyroPitchOffset = 0;      // recentrage vertical fait au doigt
let gyroHeld = null;          // dernière visée retenue (les tremblements sont ignorés)
let gyroDataSeen = false;
const GYRO_DEADBAND = THREE.MathUtils.degToRad(0.3);

// Extrait yaw & pitch directement depuis le vecteur de visée de la caméra arrière :
// indépendant de screen.orientation.angle et garantit un horizon toujours horizontal (roll = 0).
function computeGyroAngles(event) {
  const alpha = event.alpha ? THREE.MathUtils.degToRad(event.alpha) : 0;
  const beta = event.beta ? THREE.MathUtils.degToRad(event.beta) : 0;
  const gamma = event.gamma ? THREE.MathUtils.degToRad(event.gamma) : 0;

  gyroEuler.set(beta, alpha, -gamma, 'YXZ');
  gyroRawQuat.setFromEuler(gyroEuler);
  gyroRawQuat.multiply(gyroQ1);

  gyroFwd.set(0, 0, -1).applyQuaternion(gyroRawQuat);
  const horizSq = gyroFwd.x * gyroFwd.x + gyroFwd.z * gyroFwd.z;
  const pitchAngle = THREE.MathUtils.clamp(
    Math.asin(THREE.MathUtils.clamp(gyroFwd.y, -0.99, 0.99)),
    -1.35,
    1.35
  );
  // Si l'appareil regarde presque verticalement, on ne recalcule pas le yaw
  const yawAngle = horizSq > 1e-4 ? Math.atan2(-gyroFwd.x, -gyroFwd.z) : null;
  return { yaw: yawAngle, pitch: pitchAngle };
}

function onDeviceOrientation(event) {
  if (event.alpha === null && event.beta === null && event.gamma === null) return;
  gyroLatestEvent = event;
  gyroDataSeen = true;
  if (!gyroCalibrated) {
    const a = computeGyroAngles(event);
    if (a.yaw === null) return;
    const desired = gyroDesiredYaw !== null ? gyroDesiredYaw : yaw;
    gyroYawOffset = desired - a.yaw;
    gyroDesiredYaw = null;
    gyroCalibrated = true;
    gyroSnapNextFrame = true;
  }
}

function disableGyro(showMessage = false) {
  if (!gyroEnabled) return;
  gyroEnabled = false;
  gyroCalibrated = false;
  gyroDesiredYaw = null;
  gyroSnapNextFrame = false;
  window.removeEventListener('deviceorientation', onDeviceOrientation);
  if (btnGyro) {
    btnGyro.classList.remove('active');
    btnGyro.setAttribute('aria-pressed', 'false');
  }
  applyCamera();
  if (showMessage) {
    showToast('Gyroscope désactivé — glisser tactile actif');
  }
}

// Le bouton n'apparaît que si l'appareil a un capteur. Sans capteur, le navigateur envoie un
// événement vide (ou rien). iPhone / iPad n'envoient rien avant l'autorisation.
function detectGyro() {
  if (!btnGyro || typeof window.DeviceOrientationEvent === 'undefined') return;
  const show = () => btnGyro.classList.add('available');
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (apple) {
    show();
    return;
  }
  let answered = false;
  const probe = (e) => {
    answered = true;
    if (e.alpha === null && e.beta === null && e.gamma === null) return;
    show();
    window.removeEventListener('deviceorientation', probe);
  };
  window.addEventListener('deviceorientation', probe);
  // Aucune réponse : le navigateur attend peut-être une autorisation, on propose le bouton
  if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
    setTimeout(() => { if (!answered) show(); }, 1500);
  }
}
detectGyro();

async function enableGyro() {
  if (typeof window.DeviceOrientationEvent === 'undefined') {
    showToast('Gyroscope non pris en charge sur cet appareil.', 3000);
    return;
  }

  // Permission obligatoire sur iOS 13+ (Safari)
  if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const response = await window.DeviceOrientationEvent.requestPermission();
      if (response !== 'granted') {
        showToast('Accès au mouvement refusé. Fermez complètement le navigateur, rouvrez la page et touchez à nouveau « Gyro ».', 6000);
        return;
      }
    } catch {
      showToast('Impossible d’activer le gyroscope.', 3000);
      return;
    }
  }

  gyroCalibrated = false;
  gyroDesiredYaw = yaw;
  gyroLatestEvent = null;
  gyroSnapNextFrame = false;
  gyroPitchOffset = 0;
  gyroHeld = null;
  gyroDataSeen = false;
  gyroEnabled = true;
  transition = null;

  window.addEventListener('deviceorientation', onDeviceOrientation);

  if (btnGyro) {
    btnGyro.classList.add('active');
    btnGyro.setAttribute('aria-pressed', 'true');
  }
  showToast('Gyroscope actif : tournez le téléphone, glissez pour recentrer', 3500);
  setTimeout(() => {
    if (!gyroEnabled || gyroDataSeen) return;
    disableGyro();
    showToast('Le capteur de mouvement ne répond pas sur cet appareil.', 4000);
  }, 2500);
}

function anglesFromLookAt(from, target) {
  const dir = new THREE.Vector3().subVectors(target, from).normalize();
  const targetYaw = Math.atan2(-dir.x, -dir.z);
  const clampedY = THREE.MathUtils.clamp(dir.y, -0.99, 0.99);
  const targetPitch = Math.asin(clampedY);
  return { yaw: targetYaw, pitch: targetPitch };
}

function shortestAngleDelta(from, to) {
  let delta = (to - from + Math.PI) % (Math.PI * 2);
  if (delta < 0) delta += Math.PI * 2;
  return delta - Math.PI;
}

function clampToGallery(pos) {
  pos.x = THREE.MathUtils.clamp(pos.x, GALLERY.walkMinX, GALLERY.walkMaxX);
  pos.z = THREE.MathUtils.clamp(pos.z, GALLERY.walkMinZ, GALLERY.walkMaxZ);
  pos.y = EYE_HEIGHT;
}

function applyCamera() {
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
  camera.rotation.z = 0;
}

function setPresetImmediate(key) {
  const p = PRESETS[key];
  if (!p) return;
  camera.position.copy(p.pos);
  clampToGallery(camera.position);
  const a = anglesFromLookAt(camera.position, p.target);
  yaw = a.yaw;
  pitch = a.pitch;
  applyCamera();
}

function goToPreset(key, duration = 0.95) {
  const p = PRESETS[key];
  if (!p) return;
  if (!key.startsWith('stand')) currentStand = key === 'entree' ? 0 : null;
  setZoom(FOV_NORMAL);
  const endPos = p.pos.clone();
  clampToGallery(endPos);
  const a = anglesFromLookAt(endPos, p.target);
  if (gyroEnabled) {
    gyroDesiredYaw = a.yaw;
    gyroCalibrated = false;
    gyroPitchOffset = 0;
    gyroHeld = null;
  }
  transition = {
    startPos: camera.position.clone(),
    endPos,
    startYaw: yaw,
    endYaw: yaw + shortestAngleDelta(yaw, a.yaw),
    startPitch: pitch,
    endPitch: a.pitch,
    elapsed: 0,
    duration,
  };
  velocity.set(0, 0, 0);
}

function teleportTo(x, z, duration = 0.85) {
  currentStand = null;
  const endPos = new THREE.Vector3(x, EYE_HEIGHT, z);
  clampToGallery(endPos);
  transition = {
    startPos: camera.position.clone(),
    endPos,
    startYaw: yaw,
    endYaw: yaw,
    startPitch: pitch,
    endPitch: pitch,
    elapsed: 0,
    duration,
  };
  velocity.set(0, 0, 0);
}

let toastTimer = null;
function showToast(msg, ms = 2400) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('visible');
  }, ms);
}

// Position initiale
setPresetImmediate('entree');

// ============================================================
// Chargement du modèle GLB (avec support Draco)
// ============================================================
const loadingManager = new THREE.LoadingManager();

loadingManager.onProgress = (_url, itemsLoaded, itemsTotal) => {
  const ratio = itemsTotal > 0 ? itemsLoaded / itemsTotal : 0;
  const pct = Math.round(ratio * 100);
  progressBar.style.width = `${pct}%`;
  progressPercent.textContent = `${pct} %`;
  progressStatus.textContent = 'Préparation de la scène…';
};

loadingManager.onLoad = () => {
  progressBar.style.width = '100%';
  progressPercent.textContent = '100 %';
  progressStatus.textContent = 'Prêt !';
  setTimeout(() => {
    loadingScreen.classList.add('fade-out');
  }, 260);
};

loadingManager.onError = (url) => {
  console.error('Erreur de chargement :', url);
  progressStatus.textContent = 'Erreur de chargement du modèle.';
  showToast('Impossible de charger le modèle 3D.', 4000);
};

const dracoLoader = new DRACOLoader(loadingManager);
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');

const gltfLoader = new GLTFLoader(loadingManager);
gltfLoader.setDRACOLoader(dracoLoader);

// Parquet : texture légère (JPEG 512 px), UV calculés dans l'appli (1 m = 1 répétition), donc indépendants de l'export
let parquetTex = null;
function addParquet(root) {
  root.traverse((o) => {
    if (!o.isMesh || !/^Sol_parquet/.test(o.name)) return;
    if (!parquetTex) {
      parquetTex = new THREE.TextureLoader().load('./textures/parquet_lames.jpg', () => { needsRender = true; });
      parquetTex.colorSpace = THREE.SRGBColorSpace;
      parquetTex.wrapS = parquetTex.wrapT = THREE.RepeatWrapping;
      parquetTex.anisotropy = 8;
    }
    const pos = o.geometry.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[2 * i] = pos.getX(i); uv[2 * i + 1] = -pos.getZ(i); } // glTF : X = X Blender, Z = -Y Blender
    o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    o.material = o.material.clone();
    o.material.map = parquetTex;
    o.material.color.set('#ffffff');
    o.material.roughness = 0.45;
    o.material.needsUpdate = true;
  });
}

// Verre : simple transparence (la « transmission » redessinait toute la scène derrière les vitres)
function simplifyGlass(material) {
  if (!material.transmission) return;
  material.transmission = 0;
  material.transparent = true;
  material.opacity = 0.22;
  material.depthWrite = false;
  material.needsUpdate = true;
}

// Fusion des objets qui partagent un matériau : beaucoup moins d'appels de dessin
function mergeByMaterial(model) {
  model.updateMatrixWorld(true);
  const groups = new Map();
  model.traverse((o) => {
    if (!o.isMesh || !o.visible || Array.isArray(o.material) || o.matrixWorld.determinant() < 0) return;
    const attrs = Object.keys(o.geometry.attributes).sort().join();
    const key = [o.material.uuid, attrs, !!o.geometry.index, o.castShadow, o.receiveShadow].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld));
    const merged = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, meshes[0].material);
    mesh.castShadow = meshes[0].castShadow;
    mesh.receiveShadow = meshes[0].receiveShadow;
    meshes.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); });
    model.add(mesh); // le modèle n'est pas encore pivoté : mêmes coordonnées
  }
}

const eraModels = {};
let ecranToile = null;
function loadEra(era, url) {
 gltfLoader.load(
  url,
  (gltf) => {
    const model = gltf.scene;
    model.traverse((child) => {
      if (child.isMesh) {
        const name = child.name || '';
        // Masquer l'ancien texte 3D des écrans pour éviter toute superposition
        if (/^Texte_Ecran_Public_/i.test(name)) {
          child.visible = false;
          return;
        }
        simplifyGlass(child.material);
        if (child.material && child.material.map) child.material.map.anisotropy = 8;
        const isGlass = /Vitre|Verre|Oculus_Vitre|Lanterne_.*_Verre/i.test(name);
        if (!isGlass) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
        if (child.material && child.material.isMeshStandardMaterial) {
          child.material.envMapIntensity = 0.7;
          if (/Mat_Vitre_Jour/i.test(child.material.name || '')) {
            child.material.emissiveIntensity = Math.max(child.material.emissiveIntensity || 0, 0.85);
          }
          // Fond bleu homogène sur les toiles d'écrans (tranches & dos)
          if (/^Ecran_Toile_Public_/i.test(name)) {
            ecranToile = ecranToile || new THREE.MeshStandardMaterial({
              color: new THREE.Color('#0f3d8f'),
              emissive: new THREE.Color('#0f3d8f'),
              emissiveIntensity: 0.45,
              roughness: 0.55,
              metalness: 0.0,
            });
            child.material = ecranToile;
          }
        }
      }
    });
    if (era === 'apres') {
      addParquet(model);
      // Repère de modélisation resté dans l'export, au niveau du parquet : masqué
      const repere = model.getObjectByName('A00_sol_ref');
      if (repere) repere.visible = false;
    }
    mergeByMaterial(model);
    // Repère Blender → Three.js : pivot +90° autour de Y puis décalage (voir configuration)
    model.rotation.y = Math.PI / 2;
    model.position.x = MODEL_OFFSET_X;
    model.visible = (era === currentEra);
    eraModels[era] = model;
    scene.add(model);
    renderer.shadowMap.needsUpdate = true;
    needsRender = true;
  },
  (xhr) => {
    if (xhr.lengthComputable && xhr.total > 0) {
      const pct = Math.min(98, Math.round((xhr.loaded / xhr.total) * 100));
      progressBar.style.width = `${pct}%`;
      progressPercent.textContent = `${pct} %`;
      const loadedMb = (xhr.loaded / 1048576).toFixed(1);
      const totalMb = (xhr.total / 1048576).toFixed(1);
      progressStatus.textContent = `Téléchargement… ${loadedMb} / ${totalMb} Mo`;
    } else if (xhr.loaded > 0) {
      const loadedMb = (xhr.loaded / 1048576).toFixed(1);
      progressStatus.textContent = `Téléchargement… ${loadedMb} Mo`;
    }
  },
  (err) => {
    console.error('Erreur GLTFLoader :', err);
    progressStatus.textContent = 'Erreur : vérifiez que le fichier .glb est accessible.';
    showToast('Échec du chargement de ' + url, 5000);
  }
 );
}
let currentEra = 'apres';
loadEra('apres', MODEL_URL);
let ruineDemandee = false; // la ruine n'est téléchargée qu'au premier clic sur « Avant »

function setEra(era) {
  currentEra = era;
  if (era === 'avant' && !ruineDemandee) {
    ruineDemandee = true;
    loadEra('avant', RUINE_URL);
  }
  renderer.shadowMap.needsUpdate = true;
  needsRender = true;
  for (const k in eraModels) eraModels[k].visible = (k === era);
  parcoursLights.forEach((l) => { l.visible = (era === 'apres'); });
  document.querySelectorAll('.era-btn').forEach((b) => {
    const on = b.dataset.era === era;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  showToast(era === 'avant' ? 'État avant rénovation (ruine)' : 'Après rénovation', 1800);
}
document.querySelectorAll('.era-btn').forEach((b) => b.addEventListener('click', () => setEra(b.dataset.era)));

// ============================================================
// Contrôles Clavier (AZERTY & QWERTY via event.code)
// ============================================================
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !helpModal.classList.contains('hidden')) {
    helpModal.classList.add('hidden');
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  pressedKeys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  pressedKeys.delete(e.code);
});

window.addEventListener('blur', () => {
  pressedKeys.clear();
  isDragging = false;
});

// ============================================================
// Zoom : on resserre ou on élargit le champ de vision, sans se déplacer
// ============================================================
const FOV_NORMAL = 62;
const FOV_MIN = 25;          // zoom le plus fort (environ 2,7 fois)
const btnZoomReset = document.getElementById('btn-zoom-reset');

function halfTan(fov) {
  return Math.tan(THREE.MathUtils.degToRad(fov) / 2);
}

// Dézoom limité : au plus 90° de haut et 105° de large, sinon la salle se déforme
function maxFov() {
  const wide = THREE.MathUtils.radToDeg(2 * Math.atan(halfTan(105) / camera.aspect));
  return Math.max(FOV_NORMAL, Math.min(90, wide));
}

function setZoom(fov) {
  const value = THREE.MathUtils.clamp(fov, FOV_MIN, maxFov());
  camera.fov = Math.abs(value - FOV_NORMAL) < 0.5 ? FOV_NORMAL : value;
  camera.updateProjectionMatrix();
  btnZoomReset.classList.toggle('visible', camera.fov !== FOV_NORMAL);
  needsRender = true;
}

btnZoomReset.addEventListener('click', () => setZoom(FOV_NORMAL));

// Molette (et pincement sur un pavé tactile)
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const pixels = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
  const step = THREE.MathUtils.clamp(pixels, -120, 120) * (e.ctrlKey ? 0.01 : 0.0012);
  setZoom(THREE.MathUtils.radToDeg(2 * Math.atan(halfTan(camera.fov) * Math.exp(step))));
}, { passive: false });

// Pincement à deux doigts
let pinch = null;
const fingerGap = (e) => Math.hypot(
  e.targetTouches[0].clientX - e.targetTouches[1].clientX,
  e.targetTouches[0].clientY - e.targetTouches[1].clientY
);
canvas.addEventListener('touchstart', (e) => {
  if (e.targetTouches.length < 2) return;
  activeTouchId = null; // un pincement ne fait pas tourner la vue
  transition = null;
  pinch = { gap: Math.max(fingerGap(e), 1), half: halfTan(camera.fov) };
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!pinch || e.targetTouches.length < 2) return;
  const half = pinch.half * (pinch.gap / Math.max(fingerGap(e), 1));
  setZoom(THREE.MathUtils.radToDeg(2 * Math.atan(half)));
}, { passive: true });
const endPinch = (e) => { if (e.targetTouches.length < 2) pinch = null; };
canvas.addEventListener('touchend', endPinch);
canvas.addEventListener('touchcancel', endPinch);
// iOS : empêche le navigateur de zoomer toute la page
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

// ============================================================
// Contrôles Souris (Drag + PointerLock optionnel) + Tactile
// ============================================================
function updateLook(dx, dy, sensitivity) {
  // Vue rapprochée : on tourne moins vite, l'image suit le doigt comme en vue normale
  const s = sensitivity * (halfTan(camera.fov) / halfTan(FOV_NORMAL));
  yaw -= dx * s;
  const before = pitch;
  pitch = THREE.MathUtils.clamp(pitch - dy * s, -1.35, 1.35);
  if (gyroEnabled) {
    // Le glissement recentre la vue : on garde l'écart avec le capteur
    if (gyroCalibrated) gyroYawOffset -= dx * s;
    else if (gyroDesiredYaw !== null) gyroDesiredYaw -= dx * s;
    gyroPitchOffset += pitch - before;
  }
  applyCamera();
}

canvas.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement === canvas) return;
  if (e.button !== 0) return;
  isDragging = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  transition = null;
});

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    transition = null;
    updateLook(e.movementX || 0, e.movementY || 0, LOCK_SENSITIVITY);
    return;
  }
  if (!isDragging) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  updateLook(dx, dy, DRAG_SENSITIVITY);
});

window.addEventListener('mouseup', () => {
  isDragging = false;
});

canvas.addEventListener('dblclick', () => {
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  reticle.classList.toggle('visible', locked);
  if (locked) {
    showToast('Mode immersion actif — Échap pour quitter');
  }
});

// Support tactile basique (glisser pour regarder lorsque le gyroscope est désactivé)
let activeTouchId = null;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  activeTouchId = t.identifier;
  lastPointerX = t.clientX;
  lastPointerY = t.clientY;
  transition = null;
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  for (const t of e.touches) {
    if (t.identifier === activeTouchId) {
      const dx = t.clientX - lastPointerX;
      const dy = t.clientY - lastPointerY;
      lastPointerX = t.clientX;
      lastPointerY = t.clientY;
      updateLook(dx, dy, DRAG_SENSITIVITY * 1.15);
      break;
    }
  }
}, { passive: true });

canvas.addEventListener('touchend', () => {
  activeTouchId = null;
});

if (btnGyro) {
  btnGyro.addEventListener('click', () => {
    if (gyroEnabled) {
      disableGyro(true);
    } else {
      enableGyro();
    }
  });
}

// ============================================================
// Mobile : un toucher bref déplace le visiteur à l'endroit visé
// ============================================================
const TAP_MAX_MOVE = 10;    // px : au-delà, c'est un glissement (pour regarder)
const TAP_MAX_TIME = 450;   // ms
const CELL = 0.1;           // m : maille de la carte des obstacles
const BODY = 0.22;          // m : place laissée autour du visiteur
const GRID_W = Math.ceil(ROOM_W / CELL);
const GRID_L = Math.ceil(ROOM_L / CELL);
const freeGrids = new Map(); // une carte par modèle (« avant » / « après »)

const cellOf = (x, z) => [Math.floor((x + ROOM_W / 2) / CELL), Math.floor(-z / CELL)];
const centerOf = (i, j) => ({ x: (i + 0.5) * CELL - ROOM_W / 2, z: -(j + 0.5) * CELL });

// Cases libres : sans obstacle entre 20 cm et 1,70 m, et accessibles depuis l'entrée
function buildFreeGrid(model) {
  const blocked = new Uint8Array(GRID_W * GRID_L);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const reach = Math.ceil(BODY / CELL);
  const mark = (x, z) => {
    const [ci, cj] = cellOf(x, z);
    for (let di = -reach; di <= reach; di++) {
      for (let dj = -reach; dj <= reach; dj++) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= GRID_W || j >= GRID_L) continue;
        const q = centerOf(i, j);
        if (Math.hypot(q.x - x, q.z - z) <= BODY) blocked[j * GRID_W + i] = 1;
      }
    }
  };
  const seen = new Set(); // points déjà reportés (à 5 cm près)
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const pos = o.geometry.attributes.position;
    const index = o.geometry.index;
    const count = index ? index.count : pos.count;
    for (let t = 0; t < count; t += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(t + k) : t + k).applyMatrix4(o.matrixWorld));
      if (Math.max(a.y, b.y, c.y) < 0.2 || Math.min(a.y, b.y, c.y) > 1.7) continue;
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.08));
      for (let u = 0; u <= n; u++) {
        for (let v = 0; v <= n - u; v++) {
          const y = a.y + ((b.y - a.y) * u + (c.y - a.y) * v) / n;
          if (y < 0.2 || y > 1.7) continue;
          const x = a.x + ((b.x - a.x) * u + (c.x - a.x) * v) / n;
          const z = a.z + ((b.z - a.z) * u + (c.z - a.z) * v) / n;
          const key = Math.round(x * 20) * 4096 + Math.round(z * 20);
          if (seen.has(key)) continue;
          seen.add(key);
          mark(x, z);
        }
      }
    }
  });
  // Propagation depuis l'entrée : exclut l'intérieur des meubles et l'extérieur de la salle
  const free = new Uint8Array(GRID_W * GRID_L);
  const [si, sj] = cellOf(PRESETS.entree.pos.x, PRESETS.entree.pos.z);
  const stack = [[si, sj]];
  while (stack.length) {
    const [i, j] = stack.pop();
    if (i < 0 || j < 0 || i >= GRID_W || j >= GRID_L) continue;
    const k = j * GRID_W + i;
    if (free[k] || blocked[k]) continue;
    const q = centerOf(i, j);
    if (q.x < GALLERY.walkMinX || q.x > GALLERY.walkMaxX || q.z < GALLERY.walkMinZ || q.z > GALLERY.walkMaxZ) continue;
    free[k] = 1;
    stack.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return free;
}

function isFree(free, x, z) {
  const [i, j] = cellOf(x, z);
  return i >= 0 && j >= 0 && i < GRID_W && j < GRID_L && free[j * GRID_W + i] === 1;
}

function nearestFree(free, x, z) {
  let best = null, bestD = Infinity;
  for (let k = 0; k < free.length; k++) {
    if (!free[k]) continue;
    const q = centerOf(k % GRID_W, Math.floor(k / GRID_W));
    const d = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

// Point d'arrivée pour un impact donné
function landingSpot(free, hit) {
  if (hit.y < 0.2) return isFree(free, hit.x, hit.z) ? { x: hit.x, z: hit.z } : nearestFree(free, hit.x, hit.z);
  // Objet (atelier, mur) : se placer devant, du côté d'où l'on regarde
  const dx = camera.position.x - hit.x, dz = camera.position.z - hit.z;
  const dist = Math.hypot(dx, dz) || 1;
  for (let d = 1.1; d <= Math.min(dist, 3); d += 0.05) {
    const x = hit.x + (dx / dist) * d, z = hit.z + (dz / dist) * d;
    if (isFree(free, x, z)) return { x, z };
  }
  return nearestFree(free, hit.x, hit.z);
}

// Plus court chemin entre deux points sans traverser meubles, écran ni poteaux
function findPath(free, from, to) {
  const a = isFree(free, from.x, from.z) ? from : nearestFree(free, from.x, from.z);
  const b = isFree(free, to.x, to.z) ? to : nearestFree(free, to.x, to.z);
  if (!a || !b) return null;
  const [ai, aj] = cellOf(a.x, a.z), [bi, bj] = cellOf(b.x, b.z);
  const start = aj * GRID_W + ai, goal = bj * GRID_W + bi;
  const cost = new Float32Array(free.length).fill(Infinity);
  const prev = new Int32Array(free.length).fill(-1);
  const estimate = (k) => Math.hypot((k % GRID_W) - bi, Math.floor(k / GRID_W) - bj);
  const heap = [[0, start]]; // tas binaire [priorité, case]
  const push = (item) => {
    let i = heap.push(item) - 1;
    while (i && heap[(i - 1) >> 1][0] > item[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; }
    heap[i] = item;
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (let c = 1; c < heap.length; c = 2 * i + 1) {
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break;
        heap[i] = heap[c]; i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  cost[start] = 0;
  while (heap.length) {
    const k = pop()[1];
    if (k === goal) break;
    const i = k % GRID_W, j = Math.floor(k / GRID_W);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const x = i + di, y = j + dj;
        if ((!di && !dj) || x < 0 || y < 0 || x >= GRID_W || y >= GRID_L) continue;
        const n = y * GRID_W + x;
        if (!free[n] || (di && dj && (!free[j * GRID_W + x] || !free[y * GRID_W + i]))) continue;
        const c = cost[k] + (di && dj ? Math.SQRT2 : 1);
        if (c < cost[n]) { cost[n] = c; prev[n] = k; push([c + estimate(n), n]); }
      }
    }
  }
  if (start !== goal && prev[goal] < 0) return null;
  const cells = [];
  for (let k = goal; k >= 0; k = k === start ? -1 : prev[k]) cells.push(centerOf(k % GRID_W, Math.floor(k / GRID_W)));
  cells.reverse();
  // Ne garder que les virages nécessaires
  const visible = (p, q) => {
    const steps = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (CELL / 3));
    for (let t = 1; t < steps; t++) {
      if (!isFree(free, p.x + ((q.x - p.x) * t) / steps, p.z + ((q.z - p.z) * t) / steps)) return false;
    }
    return true;
  };
  const path = [cells[0]];
  for (let i = 0; i < cells.length - 1;) {
    let j = cells.length - 1;
    while (j > i + 1 && !visible(cells[i], cells[j])) j--;
    path.push(cells[j]);
    i = j;
  }
  return path;
}

// Passage d'un stand à l'autre : on contourne les obstacles, d'autant plus longtemps que c'est loin
function walkAround() {
  const model = eraModels[currentEra];
  if (!model || !transition) return;
  if (!freeGrids.has(model)) freeGrids.set(model, buildFreeGrid(model));
  const { startPos, endPos } = transition;
  const path = findPath(freeGrids.get(model), startPos, endPos);
  if (!path) return;
  const points = [startPos, ...path.slice(1, -1).map((q) => new THREE.Vector3(q.x, endPos.y, q.z)), endPos];
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths[lengths.length - 1];
  const turn = Math.abs(transition.endYaw - transition.startYaw);
  transition.path = { points, lengths, total };
  transition.duration = THREE.MathUtils.clamp(Math.max(total / 4.5, turn / 2.6), 0.9, 2.8);
}

function alongPath({ points, lengths, total }, t, out) {
  const d = t * total;
  let i = 1;
  while (i < points.length - 1 && lengths[i] < d) i++;
  const span = lengths[i] - lengths[i - 1];
  return out.lerpVectors(points[i - 1], points[i], span ? (d - lengths[i - 1]) / span : 1);
}

// Repère visuel bref à l'arrivée
const marker = new THREE.Mesh(
  new THREE.RingGeometry(0.28, 0.42, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#f3cb85', transparent: true, depthTest: false, toneMapped: false })
);
marker.visible = false;
marker.renderOrder = 10;
scene.add(marker);
let markerTime = 0;
const MARKER_DURATION = 1.4;

// Petite onde sous le doigt
function showRipple(x, y) {
  const dot = document.createElement('div');
  dot.className = 'tap-ripple';
  dot.style.left = `${x}px`;
  dot.style.top = `${y}px`;
  document.body.appendChild(dot);
  setTimeout(() => dot.remove(), 600);
}

const raycaster = new THREE.Raycaster();
const tapPoint = new THREE.Vector2();
function tapToMove(clientX, clientY) {
  const model = eraModels[currentEra];
  if (!model) return;
  const rect = canvas.getBoundingClientRect();
  tapPoint.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  camera.updateMatrixWorld();
  raycaster.setFromCamera(tapPoint, camera);
  const found = raycaster.intersectObject(model, true).find((h) => h.object.visible);
  if (!found || found.point.y > 2.6) return; // plafond, charpente : on ne bouge pas
  if (!freeGrids.has(model)) freeGrids.set(model, buildFreeGrid(model));
  const spot = landingSpot(freeGrids.get(model), found.point);
  if (!spot) return;
  teleportTo(spot.x, spot.z, 0.6);
  transition.elapsed = -0.25; // court instant pour voir le repère avant de partir
  showRipple(clientX, clientY);
  marker.position.set(spot.x, 0.04, spot.z);
  marker.visible = true;
  markerTime = MARKER_DURATION;
}

let tap = null;
canvas.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  tap = e.touches.length === 1
    ? { id: t.identifier, x: t.clientX, y: t.clientY, time: performance.now() }
    : null; // deux doigts : ce n'est pas un toucher de déplacement
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!tap) return;
  for (const t of e.touches) {
    if (t.identifier === tap.id && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > TAP_MAX_MOVE) tap = null;
  }
}, { passive: true });
canvas.addEventListener('touchcancel', () => { tap = null; });
canvas.addEventListener('touchend', (e) => {
  const start = tap;
  tap = null;
  if (!start || e.touches.length || performance.now() - start.time > TAP_MAX_TIME) return;
  e.preventDefault(); // évite le faux clic de souris, qui annulerait le déplacement
  tapToMove(start.x, start.y);
}, { passive: false });

// ============================================================
// Écran d'accueil : à la première visite, puis avec le bouton « ? »
// ============================================================
const WELCOME_KEY = 'd3-accueil-vu';
const welcome = document.getElementById('welcome');
const btnWelcomeStart = document.getElementById('btn-welcome-start');
const btnWelcomeGyro = document.getElementById('btn-welcome-gyro');

function welcomeSeen() {
  try { return localStorage.getItem(WELCOME_KEY) === '1'; } catch { return false; }
}

// Le gyroscope n'est proposé que s'il existe et n'est pas déjà actif
function updateGyroOffer() {
  const offer = btnGyro.classList.contains('available') && !gyroEnabled;
  welcome.classList.toggle('with-gyro', offer);
  btnWelcomeStart.textContent = offer ? 'Commencer sans le gyroscope' : 'Commencer la visite';
}

function openWelcome() {
  pressedKeys.clear();
  updateGyroOffer();
  welcome.classList.remove('hidden');
  setTimeout(updateGyroOffer, 1700); // la détection du capteur peut prendre un instant
}

function closeWelcome() {
  welcome.classList.add('hidden');
  try { localStorage.setItem(WELCOME_KEY, '1'); } catch { /* navigation privée */ }
}

btnWelcomeStart.addEventListener('click', closeWelcome);
btnWelcomeGyro.addEventListener('click', () => {
  closeWelcome();
  enableGyro(); // appelé dans le toucher : l'iPhone peut demander l'autorisation
});
document.getElementById('btn-welcome').addEventListener('click', openWelcome);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !welcome.classList.contains('hidden')) closeWelcome();
});

if (!welcomeSeen()) {
  const previousOnLoad = loadingManager.onLoad;
  let shown = false;
  loadingManager.onLoad = () => {
    previousOnLoad();
    if (!shown) setTimeout(openWelcome, 600);
    shown = true;
  };
}

// ============================================================
// Boutons d'interface
// ============================================================
btnOverview.addEventListener('click', () => {
  goToPreset('ensemble');
  if (window.innerWidth <= 720 || window.innerHeight <= 500) setMinimapCollapsed(true); // laisser voir la salle
});

function setMinimapCollapsed(collapsed) {
  minimapPanel.classList.toggle('collapsed', collapsed);
  btnMinimapToggle.setAttribute('aria-expanded', String(!collapsed));
  btnMinimapToggle.innerHTML = collapsed
    ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>'
    : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>';
}

// Replier la mini-carte par défaut sur mobile pour alléger l'interface
setMinimapCollapsed(window.innerWidth <= 720 || window.innerHeight <= 500);

btnMinimapToggle.addEventListener('click', () => {
  setMinimapCollapsed(!minimapPanel.classList.contains('collapsed'));
  needsRender = true;
});

btnHelp.addEventListener('click', () => helpModal.classList.remove('hidden'));
btnHelpClose.addEventListener('click', () => helpModal.classList.add('hidden'));
helpModal.addEventListener('click', (e) => {
  if (e.target === helpModal) helpModal.classList.add('hidden');
});

btnPointerLock.addEventListener('click', () => {
  if (document.pointerLockElement === canvas) {
    document.exitPointerLock?.();
  } else {
    canvas.requestPointerLock?.();
  }
});

btnFullscreen.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    showToast('Plein écran non disponible sur ce navigateur.');
  }
});

// ============================================================
// Mini-carte interactive 2D
// ============================================================
const MAP_PAD = 16;

function worldToMap(x, z) {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const galleryW = GALLERY.wallMaxX - GALLERY.wallMinX;
  const galleryL = GALLERY.wallMaxZ - GALLERY.wallMinZ;

  const usableW = w - MAP_PAD * 2;
  const usableH = h - MAP_PAD * 2;
  const scale = Math.min(usableW / galleryW, usableH / galleryL);

  const drawW = galleryW * scale;
  const drawH = galleryL * scale;
  const offsetX = (w - drawW) / 2;
  const offsetY = (h - drawH) / 2;

  // En haut du plan : arches du fond (Z = -36.38)
  // En bas du plan : entrée (Z = 0)
  const mx = offsetX + (GALLERY.wallMaxX - x) * scale;
  const my = offsetY + (GALLERY.wallMaxZ - z) * scale;
  return { x: mx, y: my, scale, offsetX, offsetY, drawW, drawH };
}

function mapToWorld(mx, my) {
  const info = worldToMap(0, 0);
  const wx = GALLERY.wallMaxX - (mx - info.offsetX) / info.scale;
  const wz = GALLERY.wallMaxZ - (my - info.offsetY) / info.scale;
  return { x: wx, z: wz };
}

// Badge « atelier le plus proche »
const ateliersBadge = document.getElementById('atelier-badge');
let badgeKey = '';
const badgeTitle = document.getElementById('atelier-titre');
const badgePart = document.getElementById('atelier-partie');
const badgeText = document.getElementById('atelier-texte');
// Sur petit écran, toucher le menu affiche ou masque la description
const btnBadgeFold = document.getElementById('btn-badge-fold');
ateliersBadge.addEventListener('click', () => {
  const open = ateliersBadge.classList.toggle('open'); // le gros bouton est dans le menu : un seul basculement
  btnBadgeFold.setAttribute('aria-expanded', String(open));
  btnBadgeFold.setAttribute('aria-label', open ? 'Replier la description' : 'Afficher la description');
});
// Flèches de stand en stand
const standName = document.getElementById('stand-name');
let shownStand = -1;

function nearestStand() {
  const bx = -camera.position.z, by = MODEL_OFFSET_X - camera.position.x;
  let best = 0, bestD = Infinity;
  STANDS.forEach((s, i) => {
    const a = ATELIERS.find((x) => x.n === s.n);
    const d = a
      ? Math.hypot(Math.max(Math.abs(bx - a.x) - a.dx / 2, 0), Math.max(Math.abs(by - a.y) - a.dy / 2, 0))
      : Math.hypot(bx - ECRAN.x, by - ECRAN.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

function updateStandName() {
  if (currentStand !== null && !transition) {
    const p = PRESETS[`stand${STANDS[currentStand].n}`].pos;
    if (Math.hypot(camera.position.x - p.x, camera.position.z - p.z) > 0.7) currentStand = null;
  }
  const i = currentStand ?? nearestStand();
  if (i === shownStand) return;
  shownStand = i;
  const a = ATELIERS.find((x) => x.n === STANDS[i].n);
  standName.textContent = a ? `${a.n} · ${a.nom}` : 'Accueil';
}

function stepStand(step) {
  const from = currentStand ?? nearestStand();
  currentStand = (from + step + STANDS.length) % STANDS.length;
  goToPreset(`stand${STANDS[currentStand].n}`, 0.9);
  walkAround();
  needsRender = true;
}
document.getElementById('btn-stand-prev').addEventListener('click', () => stepStand(-1));
document.getElementById('btn-stand-next').addEventListener('click', () => stepStand(1));

function updateAtelierBadge() {
  updateStandName();
  const bx = -camera.position.z;                 // Blender X
  const by = MODEL_OFFSET_X - camera.position.x; // Blender Y
  let best = null, bestD = 2.2;
  for (const a of ATELIERS) {
    const ddx = Math.max(Math.abs(bx - a.x) - a.dx / 2, 0);
    const ddy = Math.max(Math.abs(by - a.y) - a.dy / 2, 0);
    const d = Math.hypot(ddx, ddy);
    if (d < bestD) { bestD = d; best = a; }
  }
  // Arrivé par les flèches : le menu décrit le stand choisi, même si un voisin est plus proche
  if (currentStand !== null) best = ATELIERS.find((x) => x.n === STANDS[currentStand].n) ?? best;
  if (!best && Math.hypot(bx - ECRAN.x, by - ECRAN.y) < ECRAN.r + 1.2) best = { n: 0, nom: 'Écran courbe : accueil' };
  const key = best ? best.n : '';
  if (key === badgeKey) return;
  badgeKey = key;
  if (!best) { ateliersBadge.classList.remove('show'); return; }
  const desc = DESCRIPTIONS[best.n];
  badgeTitle.textContent = best.n ? `Atelier ${best.n} · ${best.nom}` : best.nom;
  badgePart.textContent = desc ? desc.partie : '';
  badgeText.textContent = desc ? desc.texte : '';
  ateliersBadge.classList.add('show');
}

function drawMinimap() {
  updateAtelierBadge();
  if (minimapPanel.classList.contains('collapsed')) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const ctx = minimapCtx;

  ctx.clearRect(0, 0, w, h);

  const tl = worldToMap(GALLERY.wallMaxX, GALLERY.wallMaxZ);
  const br = worldToMap(GALLERY.wallMinX, GALLERY.wallMinZ);
  const rw = br.x - tl.x;
  const rh = br.y - tl.y;

  // Fond de la galerie
  ctx.fillStyle = 'rgba(35, 43, 58, 0.9)';
  ctx.fillRect(tl.x, tl.y, rw, rh);

  // Blender (X, Y) -> point de la mini-carte
  const mp = (xb, yb) => worldToMap(MODEL_OFFSET_X - yb, -xb);

  // Écran courbe 180° (A00)
  const ec = mp(ECRAN.x, ECRAN.y);
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = THREE.MathUtils.degToRad(ECRAN.a0 + ((ECRAN.a1 - ECRAN.a0) * i) / 24);
    const q = mp(ECRAN.x + ECRAN.r * Math.cos(t), ECRAN.y + ECRAN.r * Math.sin(t));
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  }
  ctx.strokeStyle = 'rgba(100, 181, 246, 0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Ateliers
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const a of ATELIERS) {
    const p1 = mp(a.x - a.dx / 2, a.y - a.dy / 2);
    const p2 = mp(a.x + a.dx / 2, a.y + a.dy / 2);
    const rx = Math.min(p1.x, p2.x), ry = Math.min(p1.y, p2.y);
    const rw2 = Math.abs(p2.x - p1.x), rh2 = Math.abs(p2.y - p1.y);
    ctx.fillStyle = 'rgba(229, 179, 101, 0.32)';
    ctx.fillRect(rx, ry, rw2, rh2);
    ctx.strokeStyle = 'rgba(229, 179, 101, 0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, ry, rw2, rh2);
    ctx.fillStyle = '#fff3d6';
    // Panneau mural très fin : le numéro se place à côté pour rester lisible
    const aside = rw2 < 6 ? (rx < ctx.canvas.clientWidth / 2 ? 8 : -8) : 0;
    ctx.fillText(String(a.n), rx + rw2 / 2 + aside, ry + rh2 / 2);
  }
  ctx.textBaseline = 'alphabetic';

  // Bancs de repos
  ctx.fillStyle = 'rgba(190, 200, 215, 0.55)';
  for (const [x, y, l, p] of BANCS) {
    const p1 = mp(x - l / 2, y - p / 2), p2 = mp(x + l / 2, y + p / 2);
    ctx.fillRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
  }
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const t = THREE.MathUtils.degToRad(BANC_COURBE.a0 + ((BANC_COURBE.a1 - BANC_COURBE.a0) * i) / 8);
    const q = mp(BANC_COURBE.x + BANC_COURBE.r * Math.cos(t), BANC_COURBE.y + BANC_COURBE.r * Math.sin(t));
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  }
  ctx.strokeStyle = 'rgba(190, 200, 215, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tracé complet (flèche à l'arrivée)
  ctx.beginPath();
  TRACE_COMPLET.forEach(([xb, yb], i) => {
    const q = mp(xb, yb);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  });
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.setLineDash([]);
  const st = mp(TRACE_COMPLET[0][0], TRACE_COMPLET[0][1]);
  ctx.beginPath();
  ctx.arc(st.x, st.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#5be37a';
  ctx.fill();

  // Murs principaux
  ctx.strokeStyle = 'rgba(235, 240, 248, 0.78)';
  ctx.lineWidth = 2;
  ctx.strokeRect(tl.x, tl.y, rw, rh);

  // Ouvertures (portes, passages, arches)
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'butt';
  for (const op of MAP_OPENINGS) {
    ctx.strokeStyle = op.color;
    ctx.beginPath();
    if (op.side === 'front') {
      const a = worldToMap(op.x1, GALLERY.wallMaxZ);
      const b = worldToMap(op.x2, GALLERY.wallMaxZ);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else if (op.side === 'back') {
      const a = worldToMap(op.x1, GALLERY.wallMinZ);
      const b = worldToMap(op.x2, GALLERY.wallMinZ);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else if (op.side === 'right') {
      const a = worldToMap(GALLERY.wallMaxX, op.z1);
      const b = worldToMap(GALLERY.wallMaxX, op.z2);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else if (op.side === 'left') {
      const a = worldToMap(GALLERY.wallMinX, op.z1);
      const b = worldToMap(GALLERY.wallMinX, op.z2);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  // Labels discrets
  ctx.fillStyle = 'rgba(210, 219, 232, 0.72)';
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TABLEAU', tl.x + rw / 2, tl.y - 5);
  ctx.fillText('ENTRÉE', tl.x + rw / 2, br.y + 11);

  // Position caméra & cône de vision (FOV) basé sur la direction réelle de la caméra
  const p = worldToMap(camera.position.x, camera.position.z);
  camera.getWorldDirection(camForward);
  const angle = Math.atan2(-camForward.z, -camForward.x); // En canvas : +X droite, +Y = +Z (vers l'entrée)
  const fovRad = THREE.MathUtils.degToRad(camera.fov) * 0.9;
  const coneLen = 28;

  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.arc(p.x, p.y, coneLen, angle - fovRad / 2, angle + fovRad / 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(229, 179, 101, 0.28)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f3cb85';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#0f131a';
  ctx.stroke();
}

minimapCanvas.addEventListener('click', (e) => {
  const rect = minimapCanvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (minimapCanvas.width / rect.width);
  const my = (e.clientY - rect.top) * (minimapCanvas.height / rect.height);
  const wPos = mapToWorld(mx, my);
  if (
    wPos.x >= GALLERY.wallMinX &&
    wPos.x <= GALLERY.wallMaxX &&
    wPos.z >= GALLERY.wallMinZ &&
    wPos.z <= GALLERY.wallMaxZ
  ) {
    teleportTo(wPos.x, wPos.z, 0.85);
  }
});

// ============================================================
// Redimensionnement
// ============================================================
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  setZoom(camera.fov); // la limite de dézoom dépend de la forme de l'écran
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  needsRender = true;
});

// ============================================================
// Boucle de rendu
// ============================================================
const lastCameraMatrix = new THREE.Matrix4();
canvas.addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.needsUpdate = true;
  needsRender = true;
});
const clock = new THREE.Clock();
const moveDir = new THREE.Vector3();
const forwardVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (transition) {
    transition.elapsed += dt;
    const rawT = THREE.MathUtils.clamp(transition.elapsed / transition.duration, 0, 1);
    // Sur un trajet, courbe plus douce : pas de pointe de vitesse au milieu
    const t = transition.path ? (1 - Math.cos(Math.PI * rawT)) / 2 : easeInOutCubic(rawT);
    if (transition.path) alongPath(transition.path, t, camera.position);
    else camera.position.lerpVectors(transition.startPos, transition.endPos, t);
    if (!gyroEnabled) {
      yaw = THREE.MathUtils.lerp(transition.startYaw, transition.endYaw, t);
      pitch = THREE.MathUtils.lerp(transition.startPitch, transition.endPitch, t);
      applyCamera();
    }
    if (rawT >= 1) {
      transition = null;
    }
  } else {
    // Mouvement libre clavier (support AZERTY & QWERTY via event.code)
    let inputForward = 0;
    let inputRight = 0;

    if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) inputForward += 1;
    if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) inputForward -= 1;
    if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) inputRight += 1;
    if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) inputRight -= 1;

    const speed =
      WALK_SPEED *
      (pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight')
        ? SPRINT_MULTIPLIER
        : 1);

    forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));

    moveDir.set(0, 0, 0);
    if (inputForward !== 0 || inputRight !== 0) {
      moveDir.addScaledVector(forwardVec, inputForward);
      moveDir.addScaledVector(rightVec, inputRight);
      moveDir.normalize().multiplyScalar(speed);
    }

    const alpha = 1 - Math.exp(-DAMPING * dt);
    velocity.lerp(moveDir, alpha);

    if (velocity.lengthSq() > 1e-6) {
      camera.position.addScaledVector(velocity, dt);
      clampToGallery(camera.position);
    }
  }

  // Orientation gyroscope fluide avec horizon verrouillé (aucune rotation latérale 90°)
  if (gyroEnabled && gyroCalibrated && gyroLatestEvent) {
    const a = computeGyroAngles(gyroLatestEvent);
    // On ne retient une nouvelle visée que si le téléphone a vraiment bougé
    if (!gyroHeld) gyroHeld = { yaw: a.yaw ?? yaw - gyroYawOffset, pitch: a.pitch };
    if (a.yaw !== null && Math.abs(shortestAngleDelta(gyroHeld.yaw, a.yaw)) > GYRO_DEADBAND) gyroHeld.yaw = a.yaw;
    if (Math.abs(a.pitch - gyroHeld.pitch) > GYRO_DEADBAND) gyroHeld.pitch = a.pitch;
    const dYaw = shortestAngleDelta(yaw, gyroHeld.yaw + gyroYawOffset);
    const dPitch = THREE.MathUtils.clamp(gyroHeld.pitch + gyroPitchOffset, -1.35, 1.35) - pitch;
    if (gyroSnapNextFrame || Math.abs(dYaw) > 5e-4 || Math.abs(dPitch) > 5e-4) {
      const smooth = gyroSnapNextFrame ? 1 : 1 - Math.exp(-16 * dt);
      gyroSnapNextFrame = false;
      yaw += dYaw * smooth;
      pitch += dPitch * smooth;
      applyCamera();
    }
  }

  if (markerTime > 0) {
    markerTime = Math.max(0, markerTime - dt);
    marker.material.opacity = Math.min(1, markerTime / 0.6);
    marker.scale.setScalar(1 + 0.25 * (markerTime / MARKER_DURATION));
    marker.visible = markerTime > 0;
    needsRender = true;
  }

  camera.updateMatrixWorld();
  if (needsRender || !camera.matrixWorld.equals(lastCameraMatrix)) {
    needsRender = false;
    lastCameraMatrix.copy(camera.matrixWorld);
    renderer.render(scene, camera);
    drawMinimap();
  }
}

animate();
