
import * as THREE from "https://unpkg.com/three@0.180.0/build/three.module.js";

/* =========================================================
   SKY STRIKE — PROFESSIONAL COMBAT EDITION
   Balanced speed • Top-only enemy entry • Medium-sized jets
   30 levels • Boss battles • Upgrades • Power-ups
   ========================================================= */

const MAX_LEVEL = 55;
const KILLS_REQUIRED = 20;

const BOSS_LEVELS = [
  5, 10, 15, 20, 25, 30,
  35, 40, 45, 50, 55
];

const MAX_HEALTH = 100;
const STORAGE = "skyStrikeSaveV2";

const ENEMY_HP_PER_LEVEL = 0.25;

// Faster enemies from the very first mission.
const ENEMY_MIN_SPEED = 2.2;
const ENEMY_MAX_SPEED = 2.8;
const ENEMY_LEVEL_SPEED = 0.025;

// Smaller fighters to preserve gameplay visibility.
const ENEMY_MIN_SIZE = 0.52;
const ENEMY_MAX_SIZE = 0.66;
const MAX_ACTIVE_ENEMIES = 12;
const BOSS_HP_MULTIPLIER = 1.8;
const COIN_DROP_CHANCE = 0.20;
const MIN_COIN_REWARD = 2;
const MAX_COIN_REWARD = 5;



const $ = id => document.getElementById(id);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const random = (min, max) => Math.random() * (max - min) + min;
const isBossLevel = n => BOSS_LEVELS.includes(n);

const ui = {
  game: $("game"),
  hud: $("hud"),
  home: $("homeScreen"),
  missionSelect: $("missionSelectScreen"),
  hangar: $("hangarScreen"),
  instructions: $("instructionsScreen"),
  pause: $("pauseScreen"),
  gameOver: $("gameOver"),
  complete: $("levelCompleteScreen"),

  missionInfo: $("missionInfo"),
  missionTitle: $("missionTitle"),
  missionText: $("missionText"),
  missionProgress: $("missionProgress"),

  bossHUD: $("bossHUD"),
  bossHealth: $("bossHealth"),
  powerStatus: $("powerStatus"),
  mobileControls: $("mobileControls"),

  wave: $("wave"),
  score: $("score"),
  coins: $("coins"),
  lives: $("lives"),
  healthBar: $("healthBar"),

  homeHighest: $("homeHighest"),

  hangarCoins: $("hangarCoins"),
  aircraftList: $("aircraftList"),
  upgradeList: $("upgradeList"),

  levelGrid: $("levelGrid"),
  unlockedCount: $("unlockedCount"),
  selectedMissionName: $("selectedMissionName"),
  selectedMissionStatus: $("selectedMissionStatus"),

  launch: $("launchButton"),
  hangarMessage: $("hangarMessage"),

  toast: $("toast"),

  completeScore: $("completeScore"),
  completeCoins: $("completeCoins"),
  completeTitle: $("completeTitle"),
  completeText: $("completeText"),
  nextMissionButton: $("nextMissionButton"),

  finalScore: $("finalScore"),
  finalCoins: $("finalCoins"),
  gameOverText: $("gameOverText"),
  gameOverTitle: $("gameOverTitle")
};

const defaults = {
  coins: 0,
  highestLevel: 1,
  selectedLevel: 1,
  selectedAircraft: "falcon",
  unlockedAircraft: ["falcon"],
  upgrades: { weapon: 0, speed: 0, armor: 0, magnet: 0 },
  bestScore: 0
};

function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE) || "{}");

    return {
      ...defaults,
      ...data,
      unlockedAircraft: Array.isArray(data.unlockedAircraft)
        ? data.unlockedAircraft
        : ["falcon"],
      upgrades: { ...defaults.upgrades, ...(data.upgrades || {}) }
    };
  } catch {
    return {
      ...defaults,
      upgrades: { ...defaults.upgrades }
    };
  }
}

const save = loadSave();

const aircraft = [
  {
    id: "falcon",
    name: "FALCON",
    icon: "✦",
    description: "Balanced fighter. Reliable and easy to control.",
    cost: 0,
    speed: 1,
    damage: 1,
    color: 0x55eaff
  },
  {
    id: "phantom",
    name: "PHANTOM",
    icon: "◆",
    description: "Fast interceptor with stronger weapons.",
    cost: 450,
    speed: 1.25,
    damage: 1.25,
    color: 0xa48aff
  },
  {
    id: "titan",
    name: "TITAN",
    icon: "▲",
    description: "Heavy fighter with increased armour.",
    cost: 750,
    speed: 0.88,
    damage: 1.5,
    color: 0xffb45f
  },
  {
    id: "spectre",
    name: "SPECTRE",
    icon: "⬟",
    description: "Elite fighter with high speed and damage.",
    cost: 1200,
    speed: 1.4,
    damage: 1.7,
    color: 0x79ffbc
  }
];

const upgradeDefinitions = [
  {
    id: "weapon",
    name: "WEAPON POWER",
    icon: "⚡",
    description: "Increase bullet damage.",
    baseCost: 180,
    max: 5
  },
  {
    id: "speed",
    name: "ENGINE BOOST",
    icon: "➤",
    description: "Increase flight speed.",
    baseCost: 150,
    max: 5
  },
  {
    id: "armor",
    name: "ARMOUR",
    icon: "⬡",
    description: "Start missions with more health.",
    baseCost: 200,
    max: 5
  },
  {
    id: "magnet",
    name: "COIN MAGNET",
    icon: "◈",
    description: "Collect coins from farther away.",
    baseCost: 160,
    max: 5
  }
];

/* ===================== GAME STATE ===================== */

let scene, camera, renderer, clock, player, playerAura;
let stars = [];
let enemies = [];
let playerBullets = [];
let enemyBullets = [];
let particles = [];
let pickups = [];
let coinsOnScreen = [];
let boss = null;

let running = false;
let paused = false;
let gameEnded = false;

let level = 1;
let score = 0;
let runCoins = 0;
let health = MAX_HEALTH;

let missionProgress = 0;
let spawnTimer = 0;
let shotTimer = 0;
let specialCharges = 3;

let shieldTimer = 0;
let rapidTimer = 0;
let laserTimer = 0;
let activePower = "";

let pointerDown = false;
let pointerX = 0;
let pointerY = -6.3;

let toastTimer;
let countdownTimer;
let countdownActive = false;

let firingTouch = false;

const keys = new Set();

/* ===================== SAVE AND SCREENS ===================== */

function persist() {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(save));
  } catch (error) {
    console.warn("Could not save progress:", error);
  }

  updateHomeProgress();
}

function showScreen(screen) {
  [
    ui.home,
    ui.missionSelect,
    ui.hangar,
    ui.instructions,
    ui.pause,
    ui.gameOver,
    ui.complete
  ].forEach(el => el?.classList.add("hidden"));

  screen?.classList.remove("hidden");
}

function showToast(message) {
  if (!ui.toast) return;

  ui.toast.textContent = message;
  ui.toast.classList.remove("hidden");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    ui.toast.classList.add("hidden");
  }, 1800);
}

function updateHomeProgress() {
  if (ui.homeHighest) {
    ui.homeHighest.textContent = Math.min(MAX_LEVEL, save.highestLevel);
  }
}

/* ===================== THREE.JS INITIALIZATION ===================== */

function createRenderer() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050918);
  scene.fog = new THREE.FogExp2(0x050918, 0.008);

  camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  camera.position.set(0, 0, 40);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  ui.game.appendChild(renderer.domElement);

  // Keep pointer movement smooth on touchscreens.
  renderer.domElement.style.touchAction = "none";

  clock = new THREE.Clock();

  scene.add(new THREE.AmbientLight(0x8aa9ff, 1.8));

  const light = new THREE.PointLight(0x64dcff, 35, 80);
  light.position.set(0, 4, 15);
  scene.add(light);

  const positions = [];

  // A cleaner star field with fewer distracting particles.
  for (let i = 0; i < 500; i++) {
    positions.push(
      random(-24, 24),
      random(-25, 25),
      random(-8, 3)
    );
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  const field = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0x9bcaff,
      size: 0.075,
      transparent: true,
      opacity: 0.72
    })
  );

  scene.add(field);
  stars.push(field);

  createPlayer();

  window.addEventListener("resize", onResize);

  renderer.setAnimationLoop(animate);
}

function onResize() {
  if (!renderer || !camera) return;

  const aspect = window.innerWidth / window.innerHeight;
  const height = 20;

  camera.left = -height * aspect / 2;
  camera.right = height * aspect / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;

  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

/* ===================== AIRCRAFT MODEL ===================== */

function makePlayerModel(color) {
  const group = new THREE.Group();

  const metal = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.65,
    roughness: 0.28,
    emissive: color,
    emissiveIntensity: 0.2
  });

  const dark = new THREE.MeshStandardMaterial({
    color: 0x17233e,
    metalness: 0.7
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0x8ef4ff,
    emissive: 0x1f9cff,
    emissiveIntensity: 0.8
  });

  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 1.8, 5),
    metal
  );

  body.rotation.x = -Math.PI / 2;
  body.rotation.z = Math.PI;
  group.add(body);

  const wings = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.16, 0.55),
    metal
  );

  wings.position.y = -0.22;
  group.add(wings);

  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.12, 0.28),
    dark
  );

  tail.position.set(0, -0.68, 0.05);
  group.add(tail);

  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 8),
    glass
  );

  cockpit.scale.set(0.7, 1.1, 0.45);
  cockpit.position.set(0, 0.12, 0.34);
  group.add(cockpit);

  for (const side of [-1, 1]) {
    const engine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.45, 10),
      dark
    );

    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 0.48, -0.5, -0.03);
    group.add(engine);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.6, 8),
      new THREE.MeshBasicMaterial({
        color: 0x48dfff,
        transparent: true,
        opacity: 0.8
      })
    );

    flame.rotation.x = Math.PI;
    flame.position.set(side * 0.48, -0.85, -0.03);
    flame.userData.isFlame = true;

    group.add(flame);
  }

  return group;
}

function createPlayer() {
  const jet = aircraft.find(a => a.id === save.selectedAircraft) || aircraft[0];

  player = makePlayerModel(jet.color);
  player.position.set(0, -6.3, 1);
  player.scale.setScalar(0.76);

  scene.add(player);

  playerAura = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.13, 48),
    new THREE.MeshBasicMaterial({
      color: 0x5cf5ff,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide
    })
  );

  playerAura.position.copy(player.position);
  playerAura.visible = false;

  scene.add(playerAura);
}

/* ===================== OBJECT CLEANUP ===================== */

function removeObject(object) {
  if (!object) return;

  scene.remove(object);

  object.traverse?.(child => {
    child.geometry?.dispose();

    if (Array.isArray(child.material)) {
      child.material.forEach(material => material.dispose());
    } else {
      child.material?.dispose();
    }
  });
}

function clearMissionObjects() {
  for (const array of [
    enemies,
    playerBullets,
    enemyBullets,
    particles,
    pickups,
    coinsOnScreen
  ]) {
    while (array.length) {
      const item = array.pop();
      removeObject(item.group || item.mesh);
    }
  }

  if (boss) {
    removeObject(boss.group);
    boss = null;
  }
}

/* ===================== MISSION MANAGEMENT ===================== */

function getMissionDetails(number) {
  if (isBossLevel(number)) {
    return {
      title: `BOSS BATTLE ${number}`,
      text: `Destroy the boss and eliminate ${KILLS_REQUIRED} enemies.`
    };
  }

  return {
    title: "CLEAR ENEMY SQUADRON",
    text: `Eliminate ${KILLS_REQUIRED} enemies to advance.`
  };
}

function startMission(number) {
  if (number < 1 || number > MAX_LEVEL) return;

  clearInterval(countdownTimer);
  countdownActive = false;

  level = number;
  save.selectedLevel = number;

  persist();
  clearMissionObjects();

  health = MAX_HEALTH + save.upgrades.armor * 10;
  score = 0;
  runCoins = 0;

  missionProgress = 0;
  spawnTimer = 1.1;
  shotTimer = 0;
  specialCharges = 3;

  shieldTimer = 0;
  rapidTimer = 0;
  laserTimer = 0;
  activePower = "";

  gameEnded = false;
  paused = false;
  running = true;
  pointerDown = false;
  firingTouch = false;

  const jet = aircraft.find(a => a.id === save.selectedAircraft) || aircraft[0];

  removeObject(player);

  player = makePlayerModel(jet.color);
  player.position.set(0, -6.3, 1);
  player.scale.setScalar(0.76);

  scene.add(player);

  playerAura.position.copy(player.position);
  playerAura.visible = false;

  const mission = getMissionDetails(level);

  ui.wave.textContent = `${String(level).padStart(2, "0")} / ${MAX_LEVEL}`;
  ui.missionTitle.textContent = mission.title;
  ui.missionText.textContent = mission.text;
  ui.missionProgress.style.width = "0%";

  ui.missionInfo.classList.remove("hidden");
  ui.bossHUD.classList.toggle("hidden", !isBossLevel(level));
  ui.bossHealth.style.width = "100%";
  ui.hud.classList.remove("hidden");

  ui.mobileControls.classList.toggle(
    "hidden",
    navigator.maxTouchPoints < 1 && !("ontouchstart" in window)
  );

  showScreen(null);
  updateHUD();

  if (isBossLevel(level)) {
    createBoss();
    showToast(`WARNING! BOSS LEVEL ${level}`);
  } else {
    showToast(`LEVEL ${level} — ELIMINATE 20 ENEMIES`);
  }
}

/* ===================== ENEMIES: TOP ENTRY ONLY ===================== */

function createEnemy(x, y, size = 0.6, baseHP = 1) {
  const group = new THREE.Group();

  const enemyColor = level >= 20 ? 0xff527b : 0xff795f;

  const material = new THREE.MeshStandardMaterial({
    color: enemyColor,
    metalness: 0.7,
    roughness: 0.3,
    emissive: 0x8d1e39,
    emissiveIntensity: 0.45
  });

  // Compact futuristic fighter body.
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 1.0, 6),
    material
  );

  body.rotation.x = -Math.PI / 2;
  group.add(body);

  // Sleek wings.
  const wings = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.11, 0.30),
    material
  );

  wings.position.y = 0.12;
  group.add(wings);

  const engineMaterial = new THREE.MeshBasicMaterial({
    color: 0xff593f
  });

  for (const side of [-1, 1]) {
    const engine = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.26, 0.16),
      engineMaterial
    );

    engine.position.set(side * 0.36, -0.32, 0);
    group.add(engine);
  }

  group.scale.setScalar(size);
  group.position.set(x, y, 0.5);

  scene.add(group);

  // Preserve the existing progressive health system.
  const hp = level >= 6
    ? 5
    : Math.max(
        1,
        Math.ceil(baseHP * (1 + (level - 1) * ENEMY_HP_PER_LEVEL))
      );

  enemies.push({
    group,
    hp,
    maxHp: hp,
    size,

    // Fast even at Level 1.
    speed: random(ENEMY_MIN_SPEED, ENEMY_MAX_SPEED) +
      (level - 1) * ENEMY_LEVEL_SPEED,

    phase: random(0, Math.PI * 2),

    shoot: random(2.0, 3.2) -
      Math.min(level * 0.015, 0.7)
  });
}

function spawnFormation() {
  if (!running || paused || gameEnded) return;
  if (missionProgress >= KILLS_REQUIRED) return;
  if (enemies.length >= MAX_ACTIVE_ENEMIES) return;

  const remaining = KILLS_REQUIRED - missionProgress;

  const count = Math.min(
    Math.floor(random(2, 4)),
    remaining,
    MAX_ACTIVE_ENEMIES - enemies.length
  );

  if (count <= 0) return;

  const width = camera.right - camera.left;
  const top = camera.top;

  const formation = Math.floor(Math.random() * 4);
  const baseHP = 1 + Math.floor((level - 1) / 4);

  for (let i = 0; i < count; i++) {
    const spacing = width / (count + 1);

    let x = camera.left + spacing * (i + 1);

    if (formation === 1) {
      x += Math.sin(i * 1.25) * 0.8;
    } else if (formation === 2) {
      x += (i - (count - 1) / 2) * 0.45;
    } else if (formation === 3) {
      x += random(-0.5, 0.5);
    }

    x = clamp(
      x,
      camera.left + 0.7,
      camera.right - 0.7
    );

    createEnemy(
      x,
      top + random(0.5, 1.5),
      random(ENEMY_MIN_SIZE, ENEMY_MAX_SIZE),
      baseHP
    );
  }
}
/* ===================== BOSS BATTLES ===================== */

function createBoss() {
  const group = new THREE.Group();

  const material = new THREE.MeshStandardMaterial({
    color: 0xa62e57,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0x7b163a,
    emissiveIntensity: 0.65
  });

  const body = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.25, 1),
    material
  );

  body.scale.set(1.35, 1.0, 0.7);
  group.add(body);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.28, 0.4),
      material
    );

    wing.position.x = side * 1.65;
    group.add(wing);
  }

  group.position.set(0, camera.top + 3.5, 0);
  group.scale.setScalar(0.88);

  scene.add(group);

  const baseHP = 350 + level * 65;
  const hp = Math.round(baseHP * BOSS_HP_MULTIPLIER);

  boss = {
    group,
    hp,
    maxHp: hp,
    shoot: 2.0,
    phase: 0
  };

  ui.bossHealth.style.width = "100%";
}

function damageBoss(damage) {
  if (!boss) return;

  boss.hp -= damage;

  ui.bossHealth.style.width =
    `${clamp(boss.hp / boss.maxHp * 100, 0, 100)}%`;

  if (boss.hp <= 0) {
    const position = boss.group.position.clone();

    createExplosion(position, 0xff6d94, 40);

    removeObject(boss.group);
    boss = null;

    score += 5000;

    showToast("BOSS DESTROYED!");

    checkMissionProgress();
  }
}


function createExplosion(position, color = 0xff895e, count = 10) {
  if (!scene || !position) return;

  for (let i = 0; i < count; i++) {
    const size = random(0.045, 0.12);

    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 6, 6),
      material
    );

    mesh.position.copy(position);
    scene.add(mesh);

    const angle = random(0, Math.PI * 2);
    const speed = random(1.0, 4.2);
    const life = random(0.25, 0.75);

    particles.push({
      mesh,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      vz: random(-0.8, 0.8),
      life,
      maxLife: life
    });
  }
}
//* ===================== WEAPONS ===================== */

function createBullet(x, y, damage, enemy = false) {
  if (!scene) return;

  const material = new THREE.MeshBasicMaterial({
    color: enemy ? 0xff456d : 0x62e7ff
  });

  const geometry = new THREE.SphereGeometry(
    enemy ? 0.13 : 0.10,
    8,
    8
  );

  const mesh = new THREE.Mesh(geometry, material);

  mesh.position.set(x, y, 0);
  scene.add(mesh);

  const bullet = {
    mesh,
    damage,
    speed: enemy ? 8 : 15,
    vx: 0,
    vy: enemy ? -1 : 1,
    life: 4
  };

  if (enemy) {
    enemyBullets.push(bullet);
  } else {
    playerBullets.push(bullet);
  }

  return bullet;
}


function fireWeapons() {
  if (!player || !player.position || !running || paused || gameEnded) {
    return;
  }

  const jet =
    aircraft.find(a => a.id === save.selectedAircraft) || aircraft[0];

  const weaponLevel = save.upgrades?.weapon || 0;
  const damage = level >= 6 ? 1 : (10 + weaponLevel * 5) * jet.damage;

  createBullet(
    player.position.x,
    player.position.y + 1.2,
    damage,
    false
  );
}

/* ===================== MISSION PROGRESSION ===================== */

function checkMissionProgress() {
  const kills = Math.min(missionProgress, KILLS_REQUIRED);

  ui.missionProgress.style.width =
    `${clamp(kills / KILLS_REQUIRED * 100, 0, 100)}%`;

  if (isBossLevel(level)) {
    ui.missionText.textContent =
      `Enemies: ${kills}/${KILLS_REQUIRED} · ` +
      (boss ? "Defeat the boss too!" : "Boss defeated!");

    if (missionProgress >= KILLS_REQUIRED && !boss) {
      completeMission();
    }
  } else {
    ui.missionText.textContent =
      `Enemies destroyed: ${kills}/${KILLS_REQUIRED}`;

    if (missionProgress >= KILLS_REQUIRED) {
      completeMission();
    }
  }
}

function completeMission() {
  if (gameEnded || countdownActive) return;

  gameEnded = true;
  running = false;
  paused = false;
  countdownActive = true;

  const reward = 10 + level * 3 + (isBossLevel(level) ? 50 : 0);

  runCoins += reward;
  save.coins += runCoins;

  save.bestScore = Math.max(save.bestScore, score);
  save.highestLevel = Math.max(
    save.highestLevel,
    Math.min(MAX_LEVEL, level + 1)
  );

  persist();

  ui.completeScore.textContent = score.toLocaleString();
  ui.completeCoins.textContent = runCoins.toLocaleString();

  const finalLevel = level >= MAX_LEVEL;

  ui.completeTitle.textContent = finalLevel
    ? "GALAXY SAVED!"
    : "MISSION ACCOMPLISHED!";

  ui.nextMissionButton.textContent = finalLevel
    ? "RETURN TO HANGAR"
    : "NEXT LEVEL IN 3...";

  ui.bossHUD.classList.add("hidden");
  ui.mobileControls.classList.add("hidden");

  showScreen(ui.complete);

  if (finalLevel) {
    countdownActive = false;

    ui.completeText.textContent =
      "Congratulations! You conquered all 55 levels of Sky Strike!";

    return;
  }

  let seconds = 3;

  ui.completeText.textContent =
    `Level ${level} completed! Next level begins in ${seconds}...`;

  countdownTimer = setInterval(() => {
    if (!countdownActive) {
      clearInterval(countdownTimer);
      return;
    }

    seconds--;

    if (seconds > 0) {
      ui.nextMissionButton.textContent = `NEXT LEVEL IN ${seconds}...`;

      ui.completeText.textContent =
        `Level ${level} completed! Next level begins in ${seconds}...`;
    } else {
      clearInterval(countdownTimer);
      countdownActive = false;

      startMission(level + 1);
    }
  }, 1000);
}

function loseMission(message = "Your aircraft has been destroyed.") {
  if (gameEnded) return;

  gameEnded = true;
  running = false;
  paused = false;
  pointerDown = false;
  firingTouch = false;

  save.coins += runCoins;
  save.bestScore = Math.max(save.bestScore, score);

  persist();

  ui.finalScore.textContent = score.toLocaleString();
  ui.finalCoins.textContent = runCoins.toLocaleString();
  ui.gameOverText.textContent = message;
  ui.gameOverTitle.textContent = "MISSION FAILED";

  ui.bossHUD.classList.add("hidden");
  ui.mobileControls.classList.add("hidden");

  showScreen(ui.gameOver);
}

/* ===================== HUD ===================== */

function updateHUD() {
  ui.score.textContent = score.toLocaleString();
  ui.coins.textContent = runCoins.toLocaleString();
  ui.lives.textContent = `${Math.round(health)}%`;

  const percent = clamp(
    health / (MAX_HEALTH + save.upgrades.armor * 10),
    0,
    1
  ) * 100;

  ui.healthBar.style.width = `${percent}%`;

  ui.healthBar.style.background = percent < 30
    ? "linear-gradient(90deg,#ff456d,#ff9a6b)"
    : "linear-gradient(90deg,#4effb0,#62e7ff)";

  const timer = Math.ceil(Math.max(rapidTimer, laserTimer));

  ui.powerStatus.textContent = activePower
    ? `${activePower.toUpperCase()} · ${timer}s · SPECIAL ${specialCharges}`
    : `SPECIAL CHARGES: ${specialCharges}`;
}

function takeDamage(amount) {
  if (shieldTimer > 0 || gameEnded) return;

  health -= amount;

  createExplosion(player.position.clone(), 0xff5479, 4);

  if (health <= 0) {
    health = 0;
    updateHUD();
    loseMission();
  } else {
    updateHUD();
  }
}

/* ===================== SPECIAL ATTACK ===================== */

function activateSpecial() {
  if (!running || paused || gameEnded) return;

  if (specialCharges <= 0) {
    showToast("NO SPECIAL CHARGES — COLLECT A PICKUP");
    return;
  }

  specialCharges--;

  const damage = 8 + save.upgrades.weapon * 4;

  [...enemies].forEach(enemy => damageEnemy(enemy, damage));

  if (boss) damageBoss(damage * 2);

  enemyBullets.forEach(bullet => removeObject(bullet.mesh));
  enemyBullets = [];

  shieldTimer = Math.max(shieldTimer, 2.5);

  createExplosion(player.position.clone(), 0x62e7ff, 24);

  updateHUD();

  showToast(`MISSILE STRIKE! ${specialCharges} CHARGES LEFT`);
}

/* ===================== PLAYER MOVEMENT ===================== */

function updatePlayer(dt) {
  const jet = aircraft.find(a => a.id === save.selectedAircraft) || aircraft[0];

  // Slower, more controlled movement.
  const speed = 5.2 * jet.speed * (1 + save.upgrades.speed * 0.08);

  let dx = 0;
  let dy = 0;

  if (keys.has("arrowleft") || keys.has("a")) dx--;
  if (keys.has("arrowright") || keys.has("d")) dx++;
  if (keys.has("arrowup") || keys.has("w")) dy++;
  if (keys.has("arrowdown") || keys.has("s")) dy--;

  if (dx || dy) {
    const length = Math.hypot(dx, dy) || 1;

    player.position.x += dx / length * speed * dt;
    player.position.y += dy / length * speed * dt;
  }

  if (pointerDown) {
    player.position.x = THREE.MathUtils.damp(
      player.position.x,
      pointerX,
      7,
      dt
    );

    player.position.y = THREE.MathUtils.damp(
      player.position.y,
      pointerY,
      7,
      dt
    );
  }

  player.position.x = clamp(
    player.position.x,
    camera.left + 1.1,
    camera.right - 1.1
  );

  player.position.y = clamp(
    player.position.y,
    camera.bottom + 1.3,
    camera.top - 2.1
  );

  player.rotation.z = THREE.MathUtils.damp(
    player.rotation.z,
    -dx * 0.09,
    5,
    dt
  );

  player.children.forEach(child => {
    if (child.userData.isFlame) {
      child.scale.y = 0.85 + Math.sin(performance.now() * 0.009) * 0.12;
    }
  });

  playerAura.position.copy(player.position);
  playerAura.visible = shieldTimer > 0;
  playerAura.rotation.z += dt * 1.5;

  shotTimer -= dt;

  // Automatic firing is slower and more deliberate.
  if (
    running &&
    !paused &&
    (keys.has(" ") || firingTouch || shotTimer <= 0)
  ) {
    if (shotTimer <= 0) {
      fireWeapons();

      shotTimer = (
        rapidTimer > 0 ? 0.12 : 0.24
      ) / (1 + save.upgrades.weapon * 0.05);
    }
  }
}

/* ===================== ENEMY MOVEMENT AND ATTACKS ===================== */

function updateEnemies(dt) {
  for (const enemy of [...enemies]) {
    enemy.phase += dt * 1.5;

    // Quick downward movement from Level 1.
    enemy.group.position.y -= enemy.speed * 1.35 * dt;

    // Smooth, limited side movement.
    enemy.group.position.x +=
      Math.sin(enemy.phase) * 0.55 * dt;

    enemy.group.position.x = clamp(
      enemy.group.position.x,
      camera.left + 0.55,
      camera.right - 0.55
    );

    enemy.shoot -= dt;

    if (enemy.shoot <= 0) {
      const aimX = clamp(
        (player.position.x - enemy.group.position.x) * 0.08,
        -0.3,
        0.3
      );

      createBullet(
        enemy.group.position.x,
        enemy.group.position.y - 0.45,
        7 + level * 0.12,
        true
      );

      const bullet = enemyBullets[enemyBullets.length - 1];

      bullet.vx = aimX;
      bullet.vy = -1;

      enemy.shoot = Math.max(
        1.8,
        random(2.5, 3.5) - Math.min(level * 0.015, 0.5)
      );
    }

    // Collision detection.
    const distance = Math.hypot(
      enemy.group.position.x - player.position.x,
      enemy.group.position.y - player.position.y
    );

    if (distance < enemy.size * 0.72 + 0.48) {
      const position = enemy.group.position.clone();

      removeObject(enemy.group);
      enemies = enemies.filter(e => e !== enemy);

      createExplosion(position, 0xff8e68, 10);

      takeDamage(14);
      continue;
    }

    // Remove enemies after they leave the battlefield.
    if (enemy.group.position.y < camera.bottom - 1.5) {
      removeObject(enemy.group);
      enemies = enemies.filter(e => e !== enemy);
    }
  }
}


/* ===================== BOSS ATTACKS ===================== */

function updateBoss(dt) {
  if (!boss) return;

  boss.phase += dt;

  boss.group.position.y = THREE.MathUtils.damp(
    boss.group.position.y,
    6.0,
    1.1,
    dt
  );

  // Boss movement stays inside the visible play area.
  boss.group.position.x =
    Math.sin(boss.phase * 0.55) *
    Math.min(4.5, (camera.right - camera.left) / 3.5);

  boss.shoot -= dt;

  if (boss.shoot <= 0) {
    const count = level >= 30 ? 5 : level >= 20 ? 4 : 3;

    for (let i = 0; i < count; i++) {
      createBullet(
        boss.group.position.x,
        boss.group.position.y - 1,
        10 + level * 0.2,
        true
      );

      const bullet = enemyBullets[enemyBullets.length - 1];

      bullet.vx = (i - (count - 1) / 2) * 0.22;
      bullet.vy = -1;
    }

    boss.shoot = Math.max(1.2, 2.3 - level * 0.02);
  }

  if (
    Math.hypot(
      boss.group.position.x - player.position.x,
      boss.group.position.y - player.position.y
    ) < 2.0
  ) {
    takeDamage(18);
  }
}

/* ===================== BULLET COLLISIONS ===================== */
function damageEnemy(enemy, damage) {
  if (!enemy || !enemies.includes(enemy)) return;

  enemy.hp -= damage;

  // Enemy is still alive.
  if (enemy.hp > 0) return;

  const position = enemy.group.position.clone();

  removeObject(enemy.group);
  enemies = enemies.filter(e => e !== enemy);

  createExplosion(position, 0xff895e, 9);

  score += 100 + level * 10;
  missionProgress++;

  // Chance to drop coins.
  if (Math.random() < COIN_DROP_CHANCE) {
    const amount = Math.floor(
      random(MIN_COIN_REWARD, MAX_COIN_REWARD + 1)
    );

    createCoin(position, amount);
  }

  // Chance to drop a power-up.
  if (Math.random() < 0.12) {
    const types = ["health", "shield", "rapid", "laser", "missile"];

    createPickup(
      position,
      types[Math.floor(Math.random() * types.length)]
    );
  }

  updateHUD();
  checkMissionProgress();
}

function updateBullets(dt) {
  for (const bullet of [...playerBullets]) {
    bullet.mesh.position.y += bullet.speed * dt * bullet.vy;
    bullet.mesh.position.x += bullet.vx * dt;
    bullet.life -= dt;

    let hit = false;

    for (const enemy of [...enemies]) {
      if (
        Math.hypot(
          bullet.mesh.position.x - enemy.group.position.x,
          bullet.mesh.position.y - enemy.group.position.y
        ) < 0.62 * enemy.size + 0.25
      ) {


        damageEnemy(enemy, bullet.damage);
        hit = true;
        break;
      }
    }

    if (
      !hit &&
      boss &&
      Math.hypot(
        bullet.mesh.position.x - boss.group.position.x,
        bullet.mesh.position.y - boss.group.position.y
      ) < 2.05
    ) {
      damageBoss(bullet.damage);
      hit = true;
    }

    if (
      hit ||
      bullet.life <= 0 ||
      bullet.mesh.position.y > camera.top + 2
    ) {
      removeObject(bullet.mesh);
      playerBullets = playerBullets.filter(b => b !== bullet);
    }
  }

  for (const bullet of [...enemyBullets]) {
    bullet.mesh.position.y += bullet.speed * dt * bullet.vy;
    bullet.mesh.position.x += bullet.vx * bullet.speed * dt;
    bullet.life -= dt;

    if (
      Math.hypot(
        bullet.mesh.position.x - player.position.x,
        bullet.mesh.position.y - player.position.y
      ) < 0.58
    ) {
      takeDamage(bullet.damage);

      removeObject(bullet.mesh);
      enemyBullets = enemyBullets.filter(b => b !== bullet);

      continue;
    }

    if (
      bullet.life <= 0 ||
      bullet.mesh.position.y < camera.bottom - 2 ||
      bullet.mesh.position.x < camera.left - 2 ||
      bullet.mesh.position.x > camera.right + 2
    ) {
      removeObject(bullet.mesh);
      enemyBullets = enemyBullets.filter(b => b !== bullet);
    }
  }
}

 function createCoin(position, amount = 3) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.06, 8, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffd16b,
      emissive: 0xff9c25,
      metalness: 0.8
    })
  );

  mesh.position.copy(position);
  scene.add(mesh);

  coinsOnScreen.push({ mesh, amount });
}


function createPickup(position, type = "health") {
  if (!scene || !position) return;

  const colors = {
    health: 0x44ff88,
    shield: 0x55aaff,
    rapid: 0xffdd44,
    laser: 0xff55ff,
    missile: 0xff8844
  };

  const geometry = new THREE.OctahedronGeometry(0.28, 0);
  const material = new THREE.MeshStandardMaterial({
    color: colors[type] || 0xffffff,
    emissive: colors[type] || 0xffffff,
    emissiveIntensity: 0.45,
    metalness: 0.35,
    roughness: 0.4
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  scene.add(mesh);

  pickups.push({
    mesh: mesh,
    type: type,
    speed: 2.5,
    life: 12
  });
}


function collectPickup(pickup) {
  if (!pickup) return;

  const type = typeof pickup === "string"
    ? pickup
    : pickup.type;

  switch (type) {
    case "health": {
      const maxHealth = MAX_HEALTH + save.upgrades.armor * 10;

      health = Math.min(maxHealth, health + 25);

      showToast("HULL REPAIRED +25");
      break;
    }

    case "shield": {
      shieldTimer = Math.max(shieldTimer, 8);

      activePower = "shield";

      showToast("ENERGY SHIELD ACTIVATED!");
      break;
    }

    case "rapid": {
      rapidTimer = Math.max(rapidTimer, 10);

      activePower = "rapid fire";

      showToast("RAPID FIRE ACTIVATED!");
      break;
    }

    case "laser": {
      laserTimer = Math.max(laserTimer, 10);

      activePower = "laser beam";

      showToast("LASER SYSTEM ACTIVATED!");
      break;
    }

    case "missile": {
      specialCharges = Math.min(specialCharges + 1, 9);

      showToast("MISSILE CHARGE +1");
      break;
    }

    default:
      console.warn("Unknown pickup type:", type);
      return;
  }

  updateHUD();
}

/* ===================== COLLECTIBLES ===================== */

function updatePickups(dt) {
  const magnetRange = 1.4 + save.upgrades.magnet * 0.7;

  for (const pickup of [...pickups]) {
    pickup.mesh.rotation.x += dt * 1.0;
    pickup.mesh.rotation.y += dt * 1.3;
    pickup.mesh.position.y -= dt * 0.8;

    let distance = pickup.mesh.position.distanceTo(player.position);

    if (distance < magnetRange + 0.5) {
      pickup.mesh.position.lerp(
        player.position,
        Math.min(1, dt * (2.4 + save.upgrades.magnet))
      );

      distance = pickup.mesh.position.distanceTo(player.position);
    }

    if (distance < 0.75) {
      collectPickup(pickup);
    } else if (pickup.mesh.position.y < camera.bottom - 2) {
      removeObject(pickup.mesh);
      pickups = pickups.filter(p => p !== pickup);
    }
  }

  for (const coin of [...coinsOnScreen]) {
    coin.mesh.rotation.y += dt * 2;
    coin.mesh.position.y -= dt * 0.8;

    let distance = coin.mesh.position.distanceTo(player.position);

    if (distance < magnetRange + 0.5) {
      coin.mesh.position.lerp(
        player.position,
        Math.min(1, dt * (2.6 + save.upgrades.magnet))
      );

      distance = coin.mesh.position.distanceTo(player.position);
    }

    if (distance < 0.8) {
      runCoins += coin.amount;
      score += coin.amount * 2;

      removeObject(coin.mesh);
      coinsOnScreen = coinsOnScreen.filter(c => c !== coin);

      updateHUD();
    } else if (coin.mesh.position.y < camera.bottom - 2) {
      removeObject(coin.mesh);
      coinsOnScreen = coinsOnScreen.filter(c => c !== coin);
    }
  }
}

/* ===================== PARTICLES AND POWER TIMERS ===================== */

function updateParticles(dt) {
  for (const particle of [...particles]) {
    particle.life -= dt;

    particle.mesh.position.x += (particle.vx || 0) * dt;
    particle.mesh.position.y += (particle.vy || 0) * dt;
    particle.mesh.position.z += (particle.vz || 0) * dt;

    if (particle.mesh.material?.opacity !== undefined) {
      particle.mesh.material.opacity =
        clamp(particle.life / particle.maxLife, 0, 1);
    }

    if (particle.life <= 0) {
      removeObject(particle.mesh);
      particles = particles.filter(p => p !== particle);
    }
  }
}

function updatePowerTimers(dt) {
  shieldTimer = Math.max(0, shieldTimer - dt);
  rapidTimer = Math.max(0, rapidTimer - dt);
  laserTimer = Math.max(0, laserTimer - dt);

  if (shieldTimer > 0) {
    activePower = "shield";
  } else if (rapidTimer > 0) {
    activePower = "rapid fire";
  } else if (laserTimer > 0) {
    activePower = "laser beam";
  } else {
    activePower = "";
  }

  if (playerAura) {
    playerAura.visible = shieldTimer > 0;
  }

  updateHUD();
}

function updateBackground(dt) {
  for (const field of stars) {
    const positions = field.geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {
      let y = positions.getY(i) - dt * 0.65;

      if (y < camera.bottom - 4) {
        y = camera.top + random(0, 8);
      }

      positions.setY(i, y);
    }

    positions.needsUpdate = true;
  }
}

/* ===================== MAIN GAME LOOP ===================== */

function animate() {
  if (!renderer) return;

  const dt = Math.min(clock.getDelta(), 0.035);

  updateBackground(dt);

  if (running && !paused && !gameEnded) {
    updatePlayer(dt);
    updateEnemies(dt);
    updateBoss(dt);
    updateBullets(dt);
    updatePickups(dt);
    updateParticles(dt);
    updatePowerTimers(dt);

    spawnTimer -= dt;

    // Fewer enemies per wave and more time to react.
    if (
  spawnTimer <= 0 &&
  missionProgress < KILLS_REQUIRED &&
  enemies.length < MAX_ACTIVE_ENEMIES
) {
  spawnFormation();

  spawnTimer = Math.max(
    1.15,
    1.8 - Math.min(level * 0.012, 0.45)
  );
}
}

  renderer.render(scene, camera);
}

/* ===================== HANGAR AND UPGRADES ===================== */

/* ===================== AIRCRAFT HANGAR ===================== */

function updateHangar() {
  ui.hangarCoins.textContent = save.coins;

  ui.hangarMessage.textContent =
    "Choose your aircraft and prepare for battle.";

  ui.aircraftList.innerHTML = "";

  aircraft.forEach(jet => {
    const unlocked = save.unlockedAircraft.includes(jet.id);
    const selected = save.selectedAircraft === jet.id;

    const card = document.createElement("article");

    card.className =
      "aircraft-card" + (selected ? " selected" : "");

    const symbol = document.createElement("div");

    symbol.className = "aircraft-symbol";
    symbol.textContent = jet.icon;
    symbol.style.color =
      "#" + jet.color.toString(16).padStart(6, "0");

    const info = document.createElement("div");

    const title = document.createElement("strong");
    title.textContent = jet.name;

    const description = document.createElement("p");

    description.textContent =
      `${jet.description} Speed ×${jet.speed} · Damage ×${jet.damage}`;

    info.append(title, description);

    const button = document.createElement("button");

    if (selected) {
      button.textContent = "SELECTED";
      button.disabled = true;

    } else if (unlocked) {
      button.textContent = "SELECT";

      button.addEventListener("click", () => {
        save.selectedAircraft = jet.id;

        persist();
        updateHangar();

        showToast(`${jet.name} SELECTED`);
      });

    } else {
      button.textContent = `◈ ${jet.cost}`;

      button.addEventListener("click", () => {
        if (save.coins < jet.cost) {
          showToast("NOT ENOUGH COINS!");
          return;
        }

        save.coins -= jet.cost;
        save.unlockedAircraft.push(jet.id);
        save.selectedAircraft = jet.id;

        persist();
        updateHangar();

        showToast(`${jet.name} UNLOCKED!`);
      });
    }

    card.append(symbol, info, button);

    ui.aircraftList.appendChild(card);
  });

  /* UPGRADES */

  ui.upgradeList.innerHTML = "";

  upgradeDefinitions.forEach(item => {
    const current = save.upgrades[item.id];
    const price = item.baseCost * (current + 1);

    const card = document.createElement("article");

    card.className = "upgrade-card";

    const title = document.createElement("strong");

    title.textContent = `${item.icon} ${item.name}`;

    const description = document.createElement("p");

    description.textContent =
      `${item.description} Level ${current}/${item.max}`;

    const button = document.createElement("button");

    if (current >= item.max) {
      button.textContent = "MAX LEVEL";
      button.disabled = true;

    } else {
      button.textContent = `UPGRADE · ◈ ${price}`;

      button.addEventListener("click", () => {
        if (save.coins < price) {
          showToast("NOT ENOUGH COINS!");
          return;
        }

        save.coins -= price;
        save.upgrades[item.id]++;

        persist();
        updateHangar();

        showToast(`${item.name} UPGRADED!`);
      });
    }

    card.append(title, description, button);

    ui.upgradeList.appendChild(card);
  });
}

/* ===================== MISSION SELECT PAGE ===================== */

function updateMissionSelect() {
  ui.levelGrid.innerHTML = "";

  const highest = clamp(
    save.highestLevel,
    1,
    MAX_LEVEL
  );

  ui.unlockedCount.textContent =
    `${highest} / ${MAX_LEVEL} UNLOCKED`;

  for (let i = 1; i <= MAX_LEVEL; i++) {
    const unlocked = i <= highest;
    const selected = i === save.selectedLevel;
    const bossMission = isBossLevel(i);

    const button = document.createElement("button");

    button.className = "level-button";

    if (!unlocked) button.classList.add("locked");
    if (selected) button.classList.add("selected");
    if (bossMission) button.classList.add("boss-level");

    button.textContent = unlocked ? i : "🔒";

    button.title = bossMission
      ? `MISSION ${i} — BOSS BATTLE`
      : `MISSION ${i}`;

    button.disabled = !unlocked;

    if (unlocked) {
      button.addEventListener("click", () => {
        save.selectedLevel = i;

        persist();
        updateMissionSelect();
      });
    }

    ui.levelGrid.appendChild(button);
  }

  const selected = save.selectedLevel;
  const isUnlocked = selected <= highest;

  ui.selectedMissionName.textContent =
    `MISSION ${String(selected).padStart(2, "0")}`;

  if (!isUnlocked) {
    ui.selectedMissionStatus.textContent = "MISSION LOCKED";
  } else if (isBossLevel(selected)) {
    ui.selectedMissionStatus.textContent = "BOSS BATTLE · READY";
  } else {
    ui.selectedMissionStatus.textContent = "READY FOR DEPLOYMENT";
  }

  ui.launch.disabled = !isUnlocked;

  ui.launch.textContent = isBossLevel(selected)
    ? `LAUNCH BOSS MISSION ${selected} →`
    : `LAUNCH MISSION ${selected} →`;
}

  ui.launch.textContent = isBossLevel(save.selectedLevel)
    ? `LAUNCH BOSS LEVEL ${save.selectedLevel} →`
    : `LAUNCH LEVEL ${save.selectedLevel} →`;

  updateHomeProgress();


/* ===================== INPUTS ===================== */

function pointerToWorld(event) {
  const rect = renderer.domElement.getBoundingClientRect();

  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  const vector = new THREE.Vector3(x, y, 0.5).unproject(camera);

  return { x: vector.x, y: vector.y };
}

createRenderer();

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if ([
    " ",
    "arrowup",
    "arrowdown",
    "arrowleft",
    "arrowright"
  ].includes(key)) {
    event.preventDefault();
  }

  keys.add(key);

  if (
    (key === "escape" || key === "p") &&
    running &&
    !gameEnded
  ) {
    togglePause();
  }

  if (key === "e") activateSpecial();
});

window.addEventListener("keyup", event => {
  keys.delete(event.key.toLowerCase());
});

renderer.domElement.addEventListener("pointerdown", event => {
  if (!running || paused || gameEnded) return;

  pointerDown = true;

  const point = pointerToWorld(event);

  pointerX = point.x;
  pointerY = point.y;

  renderer.domElement.setPointerCapture?.(event.pointerId);
});

renderer.domElement.addEventListener("pointermove", event => {
  if (!pointerDown) return;

  const point = pointerToWorld(event);

  pointerX = point.x;
  pointerY = point.y;
});

window.addEventListener("pointerup", () => pointerDown = false);
window.addEventListener("pointercancel", () => pointerDown = false);

/* ===================== BUTTONS ===================== */

/* ===================== BUTTONS AND NAVIGATION ===================== */

// HOME → MISSION SELECT

$("startButton").addEventListener("click", () => {
  updateMissionSelect();
  showScreen(ui.missionSelect);
});

// HOME → HOW TO PLAY

$("howButton").addEventListener("click", () => {
  showScreen(ui.instructions);
});

$("instructionsBackButton").addEventListener("click", () => {
  showScreen(ui.home);
});

// MISSION SELECT → HOME

$("missionBackButton").addEventListener("click", () => {
  showScreen(ui.home);
});

$("missionHomeButton").addEventListener("click", () => {
  showScreen(ui.home);
});

// MISSION SELECT → HANGAR

$("missionHangarButton").addEventListener("click", () => {
  updateHangar();
  showScreen(ui.hangar);
});

// HANGAR → MISSION SELECT

$("hangarHomeButton").addEventListener("click", () => {
  updateMissionSelect();
  showScreen(ui.missionSelect);
});

$("hangarMissionButton").addEventListener("click", () => {
  updateMissionSelect();
  showScreen(ui.missionSelect);
});
function togglePause() {
  if (gameEnded) return;

  if (paused) {
    // Resume the game
    paused = false;
    running = true;
    showScreen(null);
  } else {
    // Pause the game
    paused = true;
    running = false;
    showScreen(ui.pause);
  }
}

// LAUNCH SELECTED MISSION

ui.launch.addEventListener("click", () => {
  if (save.selectedLevel > save.highestLevel) {
    showToast("MISSION LOCKED!");
    return;
  }

  startMission(save.selectedLevel);
});

// PAUSE

$("pauseButton").addEventListener("click", togglePause);

$("resumeButton").addEventListener("click", () => {
  if (gameEnded) return;

  paused = false;
  running = true;

  showScreen(null);
});

// PAUSE → HANGAR

$("pauseHangarButton").addEventListener("click", () => {
  paused = false;
  running = false;

  pointerDown = false;
  firingTouch = false;

  ui.hud.classList.add("hidden");
  ui.missionInfo.classList.add("hidden");
  ui.bossHUD.classList.add("hidden");
  ui.mobileControls.classList.add("hidden");

  updateHangar();
  showScreen(ui.hangar);
});

// RETRY CURRENT MISSION

$("restartButton").addEventListener("click", () => {
  startMission(level);
});

// GAME OVER → HANGAR

$("gameOverHangarButton").addEventListener("click", () => {
  ui.hud.classList.add("hidden");
  ui.missionInfo.classList.add("hidden");
  ui.bossHUD.classList.add("hidden");
  ui.mobileControls.classList.add("hidden");

  updateHangar();
  showScreen(ui.hangar);
});

// LEVEL COMPLETE → HANGAR

$("completeHangarButton").addEventListener("click", () => {
  clearInterval(countdownTimer);

  countdownActive = false;

  ui.hud.classList.add("hidden");
  ui.missionInfo.classList.add("hidden");
  ui.bossHUD.classList.add("hidden");
  ui.mobileControls.classList.add("hidden");

  updateHangar();
  showScreen(ui.hangar);
});

// NEXT MISSION

$("nextMissionButton").addEventListener("click", () => {
  clearInterval(countdownTimer);

  countdownActive = false;

  if (level >= MAX_LEVEL) {
    save.selectedLevel = 1;

    persist();

    ui.hud.classList.add("hidden");
    ui.missionInfo.classList.add("hidden");
    ui.bossHUD.classList.add("hidden");

    updateHangar();
    showScreen(ui.hangar);

    return;
  }

  save.selectedLevel = level + 1; 

  persist();

  startMission(save.selectedLevel);
});
/* ===================== STARTUP ===================== */
updateHomeProgress();

updateHangar();
updateMissionSelect();

showScreen(ui.home);

console.log(
  "Sky Strike Professional Combat Edition — 55 Missions Loaded Successfully."
);
