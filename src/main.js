import * as THREE from 'three';
import { RetroAudio } from './audio.js';
import {
  createHeroModel,
  createSlimeModel,
  createImpModel,
  createMageModel,
  createGolemModel,
  createBossModel,
  createPotModel,
  createLootModel,
} from './characters.js';
import { InputManager } from './input.js';
import { buildArena, ARENA_HALF_SIZE } from './world.js';

// --- Scene & Renderer Setup ---
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b16);
scene.fog = new THREE.FogExp2(0x090b16, 0.018);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 120);
camera.position.set(0, 15.5, 14.5);
camera.lookAt(0, 0, 0);

// 3-Point + Hemisphere Lighting
const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 2.3);
sunLight.position.set(10, 18, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 50;
const sc = 17;
sunLight.shadow.camera.left = -sc;
sunLight.shadow.camera.right = sc;
sunLight.shadow.camera.top = sc;
sunLight.shadow.camera.bottom = -sc;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x6366f1, 0.9);
rimLight.position.set(-12, 8, -10);
scene.add(rimLight);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Systems ---
const audio = new RetroAudio();
const input = new InputManager();
const world = buildArena(scene);

// --- DOM Elements ---
const heartsRow = document.getElementById('hearts-row');
const manaFill = document.getElementById('mana-fill');
const chargeWrap = document.getElementById('charge-wrap');
const chargeFill = document.getElementById('charge-fill');
const stageBadge = document.getElementById('stage-badge');
const gemsVal = document.getElementById('gems-val');
const scoreVal = document.getElementById('score-val');
const bossBarContainer = document.getElementById('boss-bar-container');
const bossHpFill = document.getElementById('boss-hp-fill');
const bossNameEl = document.getElementById('boss-name');
const waveBanner = document.getElementById('wave-banner');
const floatLayer = document.getElementById('floating-text-layer');

const titleOverlay = document.getElementById('title-overlay');
const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endSubtitle = document.getElementById('end-subtitle');
const btnResume = document.getElementById('btn-resume');

// HUD Buttons
document.getElementById('btn-crt').addEventListener('click', (e) => {
  const crt = document.getElementById('crt-overlay');
  crt.classList.toggle('active');
  e.target.classList.toggle('active');
});

document.getElementById('btn-mute').addEventListener('click', (e) => {
  audio.setMuted(!audio.muted);
  e.target.textContent = audio.muted ? 'MUTED' : 'SFX ON';
  e.target.classList.toggle('active', !audio.muted);
});

document.getElementById('btn-pause').addEventListener('click', () => {
  if (game.state === 'playing') togglePause();
  else if (game.state === 'paused') togglePause();
});

document.getElementById('btn-start').addEventListener('click', () => {
  audio.unlock();
  audio.startBGM();
  titleOverlay.classList.add('hidden');
  startNewGame();
});

btnResume.addEventListener('click', () => {
  if (game.state === 'paused') togglePause();
});

document.getElementById('btn-restart').addEventListener('click', () => {
  endOverlay.classList.add('hidden');
  audio.startBGM();
  startNewGame();
});

// --- Game State ---
const game = {
  state: 'title', // 'title' | 'playing' | 'paused' | 'victory' | 'gameover'
  stage: 1,
  maxStages: 5,
  score: 0,
  gems: 0,
  shakeTime: 0,
  shakeMag: 0,
  stageTransitionTimer: 0,
  elapsed: 0,
};

const player = {
  model: createHeroModel(),
  x: 0,
  z: 4,
  vx: 0,
  vz: 0,
  radius: 0.48,
  facing: Math.PI, // radians, 0 = +Z
  hp: 6,
  maxHp: 6, // 6 hearts
  mana: 100,
  maxMana: 100,
  invulnTimer: 0,
  dashTimer: 0,
  dashCooldown: 0,
  dashDirX: 0,
  dashDirZ: 0,
  attackTimer: 0,
  attackCooldown: 0,
  comboStep: 0,
  comboResetTimer: 0,
  chargeTime: 0,
  chargeReadyPlayed: false,
  spinTimer: 0,
  walkPhase: 0,
};
scene.add(player.model.root);

// Dynamic entity lists
let enemies = [];
let projectiles = [];
let particles = [];
let slashArcs = [];
let pots = [];
let loots = [];

// --- Helpers ---
function clampToArena(ent, margin = 0.65) {
  const limit = ARENA_HALF_SIZE - margin;
  ent.x = Math.max(-limit, Math.min(limit, ent.x));
  ent.z = Math.max(-limit, Math.min(limit, ent.z));

  for (const p of world.pillars) {
    const dx = ent.x - p.x;
    const dz = ent.z - p.z;
    const dist = Math.hypot(dx, dz);
    const minDist = p.radius + ent.radius;
    if (dist < minDist && dist > 0.0001) {
      ent.x = p.x + (dx / dist) * minDist;
      ent.z = p.z + (dz / dist) * minDist;
    }
  }
}

function addShake(mag = 0.25, duration = 0.14) {
  game.shakeMag = Math.max(game.shakeMag, mag);
  game.shakeTime = Math.max(game.shakeTime, duration);
}

function showBanner(text, duration = 1.9) {
  waveBanner.textContent = text;
  waveBanner.classList.add('show');
  setTimeout(() => waveBanner.classList.remove('show'), duration * 1000);
}

function spawnFloatingText(worldX, worldY, worldZ, text, color = '#fef08a') {
  const v = new THREE.Vector3(worldX, worldY, worldZ);
  v.project(camera);
  if (v.z > 1) return;
  const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;

  const el = document.createElement('div');
  el.className = 'float-dmg';
  el.textContent = text;
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  el.style.color = color;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 750);
}

function spawnParticles(x, y, z, color, count = 10, speed = 5) {
  const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.65) * speed;
    particles.push({
      mesh,
      vx: Math.cos(angle) * spd,
      vy: 2.0 + Math.random() * 4.5,
      vz: Math.sin(angle) * spd,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
    });
  }
}

function spawnSlashArc(x, z, angle, radius = 2.1, color = 0x38bdf8, fullCircle = false) {
  const arcAngle = fullCircle ? Math.PI * 2 : Math.PI * 0.85;
  const geo = new THREE.RingGeometry(radius * 0.55, radius, 24, 1, -arcAngle / 2, arcAngle);
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = angle - Math.PI / 2;
  mesh.position.set(x, 0.72, z);
  scene.add(mesh);
  slashArcs.push({ mesh, mat, life: 0.18, maxLife: 0.18, fullCircle });
}

function updateHUD() {
  // Hearts
  heartsRow.innerHTML = '';
  for (let i = 0; i < player.maxHp; i++) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', i < player.hp ? 'heart' : 'heart empty');
    svg.innerHTML = '<path fill="#ff3b5c" stroke="#7f1d1d" stroke-width="1.5" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>';
    heartsRow.appendChild(svg);
  }
  manaFill.style.width = `${(player.mana / player.maxMana) * 100}%`;
  gemsVal.textContent = game.gems;
  scoreVal.textContent = game.score;
  stageBadge.textContent = `STAGE ${game.stage} / ${game.maxStages}`;

  const boss = enemies.find((e) => e.type === 'boss');
  if (boss) {
    bossBarContainer.classList.add('visible');
    bossNameEl.textContent = 'KRONOS WYRM-KNIGHT';
    bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    bossBarContainer.classList.remove('visible');
  }
}

function clearEntities() {
  for (const e of enemies) scene.remove(e.model.root);
  for (const p of projectiles) scene.remove(p.mesh);
  for (const pt of particles) scene.remove(pt.mesh);
  for (const sa of slashArcs) scene.remove(sa.mesh);
  for (const pot of pots) scene.remove(pot.mesh);
  for (const l of loots) scene.remove(l.mesh);
  enemies = [];
  projectiles = [];
  particles = [];
  slashArcs = [];
  pots = [];
  loots = [];
}

// --- Spawning ---
function spawnPots(count = 6) {
  for (const pot of pots) scene.remove(pot.mesh);
  pots = [];
  const spots = [
    [-10, -10], [10, -10], [-10, 10], [10, 10],
    [-10.5, 0], [10.5, 0], [0, -10.5], [0, 10.5],
  ];
  for (let i = 0; i < Math.min(count, spots.length); i++) {
    const [x, z] = spots[i];
    const mesh = createPotModel();
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    pots.push({ x, z, radius: 0.45, mesh });
  }
}

function spawnLoot(x, z, forcedType = null) {
  const roll = Math.random();
  const type = forcedType || (roll < 0.25 ? 'heart' : roll < 0.55 ? 'mana' : 'gem');
  const mesh = createLootModel(type);
  mesh.position.set(x, 0.45, z);
  scene.add(mesh);
  loots.push({ x, z, type, mesh, bob: Math.random() * 6, life: 18 });
}

function spawnEnemy(type, x, z) {
  let model;
  let hp = 40;
  let speed = 3.2;
  let radius = 0.52;
  let scoreValue = 100;

  if (type === 'slime' || type === 'magma_slime') {
    model = createSlimeModel(type === 'magma_slime' ? 'magma' : 'green');
    hp = type === 'magma_slime' ? 55 : 35;
    speed = type === 'magma_slime' ? 3.5 : 2.8;
    radius = 0.52;
    scoreValue = 100;
  } else if (type === 'imp') {
    model = createImpModel();
    hp = 60;
    speed = 4.3;
    radius = 0.48;
    scoreValue = 160;
  } else if (type === 'mage') {
    model = createMageModel();
    hp = 50;
    speed = 2.4;
    radius = 0.48;
    scoreValue = 200;
  } else if (type === 'golem') {
    model = createGolemModel();
    hp = 135;
    speed = 2.0;
    radius = 0.78;
    scoreValue = 320;
  } else if (type === 'boss') {
    model = createBossModel();
    hp = 620;
    speed = 3.1;
    radius = 1.15;
    scoreValue = 2000;
  }

  model.root.position.set(x, 0, z);
  scene.add(model.root);

  enemies.push({
    type,
    model,
    x,
    z,
    vx: 0,
    vz: 0,
    facing: 0,
    hp,
    maxHp: hp,
    speed,
    radius,
    scoreValue,
    stateTimer: 0.6 + Math.random() * 1.2,
    attackCooldown: 1.2 + Math.random() * 1.0,
    hitFlash: 0,
    animPhase: Math.random() * Math.PI * 2,
    bossPhase: 0,
  });
}

function spawnStage(stageNum) {
  game.stage = stageNum;
  const stageNames = [
    'STAGE 1: SLIME COURTYARD',
    'STAGE 2: IMP AMBUSH',
    'STAGE 3: ARCANE SANCTUM',
    'STAGE 4: GOLEM VANGUARD',
    'FINAL STAGE: KRONOS WYRM-KNIGHT',
  ];
  showBanner(stageNames[stageNum - 1] || `STAGE ${stageNum}`, 2.2);

  if (stageNum === 1 || stageNum === 3 || stageNum === 5) {
    spawnPots(stageNum === 5 ? 8 : 6);
  }

  const ringSpawn = (count, type, dist = 10) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      spawnEnemy(type, Math.cos(a) * dist, Math.sin(a) * dist);
    }
  };

  if (stageNum === 1) {
    ringSpawn(4, 'slime', 9.5);
    ringSpawn(2, 'magma_slime', 10.5);
  } else if (stageNum === 2) {
    ringSpawn(4, 'imp', 10);
    ringSpawn(3, 'magma_slime', 9);
  } else if (stageNum === 3) {
    ringSpawn(3, 'mage', 10.5);
    ringSpawn(3, 'imp', 9);
    ringSpawn(2, 'slime', 8);
  } else if (stageNum === 4) {
    ringSpawn(2, 'golem', 10);
    ringSpawn(3, 'mage', 11);
    ringSpawn(3, 'imp', 9);
  } else if (stageNum === 5) {
    audio.playBossRoar();
    spawnEnemy('boss', 0, -9);
    ringSpawn(2, 'slime', 10);
  }
  updateHUD();
}

function startNewGame() {
  clearEntities();
  game.state = 'playing';
  game.score = 0;
  game.gems = 0;
  game.stage = 1;
  game.stageTransitionTimer = 0;

  player.x = 0;
  player.z = 5;
  player.vx = 0;
  player.vz = 0;
  player.hp = player.maxHp;
  player.mana = player.maxMana;
  player.invulnTimer = 0;
  player.dashTimer = 0;
  player.attackTimer = 0;
  player.chargeTime = 0;
  player.spinTimer = 0;

  spawnStage(1);
}

function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    endTitle.textContent = 'PAUSED';
    endSubtitle.textContent = 'Take a breather, Knight.';
    btnResume.style.display = 'inline-block';
    endOverlay.classList.remove('hidden');
  } else if (game.state === 'paused') {
    game.state = 'playing';
    endOverlay.classList.add('hidden');
  }
}

function triggerEnd(victory) {
  game.state = victory ? 'victory' : 'gameover';
  btnResume.style.display = 'none';
  if (victory) {
    audio.playStageClear();
    endTitle.textContent = 'VICTORY!';
    endSubtitle.textContent = `Kronos Wyrm-Knight vanquished! Score: ${game.score} | Gems: ${game.gems}`;
  } else {
    endTitle.textContent = 'FALLEN KNIGHT';
    endSubtitle.textContent = `Reached Stage ${game.stage} — Score: ${game.score}`;
  }
  endOverlay.classList.remove('hidden');
}

// --- Combat Actions ---
function damageEnemy(enemy, amount, knockX, knockZ, isCrit = false) {
  enemy.hp -= amount;
  enemy.hitFlash = 0.14;
  const kbScale = enemy.type === 'boss' ? 2.2 : enemy.type === 'golem' ? 4.0 : 8.5;
  enemy.vx += knockX * kbScale;
  enemy.vz += knockZ * kbScale;

  audio.playHit();
  addShake(isCrit ? 0.28 : 0.12, 0.1);
  spawnParticles(enemy.x, 0.8, enemy.z, isCrit ? 0xfef08a : 0x38bdf8, isCrit ? 12 : 7, 5);
  spawnFloatingText(enemy.x, 1.8, enemy.z, isCrit ? `${amount}!` : `${amount}`, isCrit ? '#fef08a' : '#fff');

  player.mana = Math.min(player.maxMana, player.mana + 5);

  if (enemy.hp <= 0) {
    audio.playEnemyPop();
    game.score += enemy.scoreValue;
    spawnParticles(enemy.x, 0.7, enemy.z, 0xfbbf24, 16, 6.5);
    if (enemy.type !== 'boss' && Math.random() < 0.65) {
      spawnLoot(enemy.x, enemy.z);
    }
    scene.remove(enemy.model.root);
    enemies = enemies.filter((e) => e !== enemy);
  }
  updateHUD();
}

function damagePlayer(amount, srcX, srcZ) {
  if (player.invulnTimer > 0 || player.dashTimer > 0 || game.state !== 'playing') return;
  player.hp = Math.max(0, player.hp - amount);
  player.invulnTimer = 1.05;
  audio.playHurt();
  addShake(0.35, 0.22);
  spawnFloatingText(player.x, 2.0, player.z, `-${amount} ♥`, '#ff3b5c');

  const dx = player.x - srcX;
  const dz = player.z - srcZ;
  const d = Math.hypot(dx, dz) || 1;
  player.vx += (dx / d) * 10;
  player.vz += (dz / d) * 10;

  updateHUD();
  if (player.hp <= 0) {
    triggerEnd(false);
  }
}

function performSwordHitbox(range, arcCos, damage, isCrit = false) {
  const fx = Math.sin(player.facing);
  const fz = Math.cos(player.facing);

  // Check enemies
  for (const e of [...enemies]) {
    const dx = e.x - player.x;
    const dz = e.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= range + e.radius) {
      const nx = dist > 0.001 ? dx / dist : fx;
      const nz = dist > 0.001 ? dz / dist : fz;
      const dot = nx * fx + nz * fz;
      if (dot >= arcCos || dist < 0.9) {
        damageEnemy(e, damage, nx, nz, isCrit);
      }
    }
  }

  // Check pots
  for (const pot of [...pots]) {
    const dx = pot.x - player.x;
    const dz = pot.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= range + pot.radius) {
      audio.playPotBreak();
      spawnParticles(pot.x, 0.4, pot.z, 0xd97706, 10, 4.5);
      if (Math.random() < 0.75) spawnLoot(pot.x, pot.z);
      scene.remove(pot.mesh);
      pots = pots.filter((p) => p !== pot);
    }
  }
}

function spawnProjectile(x, z, vx, vz, fromPlayer, color, radius, damage) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 10, 10),
    new THREE.MeshBasicMaterial({ color })
  );
  mesh.position.set(x, 0.85, z);
  scene.add(mesh);
  projectiles.push({ x, z, vx, vz, fromPlayer, radius, damage, mesh, life: 2.8 });
}

// --- Main Update Loop ---
const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  game.elapsed += dt;

  // Ambient world animation
  world.runeRing.rotation.z += dt * 0.25;
  world.innerRune.rotation.z -= dt * 0.4;
  world.stars.rotation.y += dt * 0.02;
  for (const t of world.torches) {
    const flicker = 1 + Math.sin(game.elapsed * 14 + t.phase) * 0.14;
    t.flame.scale.setScalar(flicker);
    t.flame.rotation.y += dt * 4;
    t.light.intensity = 4.2 * flicker;
  }

  const inp = input.poll();

  if (inp.pauseDown && (game.state === 'playing' || game.state === 'paused')) {
    togglePause();
  }

  if (game.state === 'playing') {
    updatePlayer(dt, inp);
    updateEnemies(dt);
    updateProjectiles(dt);
    updateLoots(dt);
    updateVFX(dt);

    // Stage progression check
    if (enemies.length === 0 && game.stageTransitionTimer <= 0) {
      if (game.stage < game.maxStages) {
        game.stageTransitionTimer = 1.6;
        audio.playStageClear();
        showBanner('STAGE CLEAR!', 1.4);
      } else {
        triggerEnd(true);
      }
    }
    if (game.stageTransitionTimer > 0) {
      game.stageTransitionTimer -= dt;
      if (game.stageTransitionTimer <= 0 && enemies.length === 0) {
        spawnStage(game.stage + 1);
      }
    }
  }

  // Smooth Camera Follow + Screen Shake
  const targetCamX = player.x * 0.55;
  const targetCamZ = player.z * 0.55 + 14.2;
  camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6);
  camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 6);
  camera.position.y = 14.8;

  if (game.shakeTime > 0) {
    game.shakeTime -= dt;
    camera.position.x += (Math.random() - 0.5) * game.shakeMag;
    camera.position.y += (Math.random() - 0.5) * game.shakeMag;
  } else {
    game.shakeMag = 0;
  }
  camera.lookAt(player.x * 0.45, 0.5, player.z * 0.45);

  renderer.render(scene, camera);
});

function updatePlayer(dt, inp) {
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.comboResetTimer = Math.max(0, player.comboResetTimer - dt);
  player.mana = Math.min(player.maxMana, player.mana + dt * 5.5);

  // Dash Trigger
  if (inp.dashDown && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashTimer = 0.2;
    player.dashCooldown = 0.55;
    const len = Math.hypot(inp.moveX, inp.moveY);
    if (len > 0.1) {
      player.dashDirX = inp.moveX / len;
      player.dashDirZ = inp.moveY / len;
      player.facing = Math.atan2(player.dashDirX, player.dashDirZ);
    } else {
      player.dashDirX = Math.sin(player.facing);
      player.dashDirZ = Math.cos(player.facing);
    }
    audio.playDash();
    spawnParticles(player.x, 0.2, player.z, 0xe2e8f0, 8, 3.5);
  }

  // Movement
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    const dashSpeed = 16.5;
    player.x += player.dashDirX * dashSpeed * dt;
    player.z += player.dashDirZ * dashSpeed * dt;
  } else {
    const moveSpeed = player.chargeTime > 0.15 ? 4.4 : 7.4;
    const mx = inp.moveX * moveSpeed;
    const mz = inp.moveY * moveSpeed;
    player.x += (mx + player.vx) * dt;
    player.z += (mz + player.vz) * dt;

    if (Math.hypot(inp.moveX, inp.moveY) > 0.12) {
      const targetAngle = Math.atan2(inp.moveX, inp.moveY);
      let diff = targetAngle - player.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.facing += diff * Math.min(1, dt * 16);
      player.walkPhase += dt * 13;
    } else {
      player.walkPhase = 0;
    }
  }

  // Knockback decay
  player.vx *= Math.pow(0.001, dt);
  player.vz *= Math.pow(0.001, dt);
  clampToArena(player, 0.65);

  // Sword Attack & Hold-to-Charge Spin Attack
  if (inp.attackDown && player.attackCooldown <= 0) {
    player.attackTimer = 0.18;
    player.attackCooldown = 0.24;
    if (player.comboResetTimer <= 0) player.comboStep = 0;
    else player.comboStep = (player.comboStep + 1) % 3;
    player.comboResetTimer = 0.55;

    const isFinisher = player.comboStep === 2;
    audio.playSlash(player.comboStep);
    spawnSlashArc(player.x, player.z, player.facing, isFinisher ? 2.45 : 2.1, isFinisher ? 0xfbbf24 : 0x38bdf8);
    performSwordHitbox(isFinisher ? 2.5 : 2.15, -0.1, isFinisher ? 34 : 22, isFinisher);
  }

  if (inp.attackHeld) {
    player.chargeTime += dt;
    if (player.chargeTime > 0.15) {
      chargeWrap.classList.add('visible');
      const pct = Math.min(1, (player.chargeTime - 0.15) / 0.45);
      chargeFill.style.width = `${pct * 100}%`;
      player.model.parts.chargeRing.material.opacity = pct * 0.75;
      if (pct >= 1 && !player.chargeReadyPlayed) {
        player.chargeReadyPlayed = true;
        audio.playChargeReady();
      }
    }
  } else {
    if (player.chargeTime >= 0.6) {
      // Unleash Spin Attack!
      player.spinTimer = 0.32;
      audio.playSpinAttack();
      spawnSlashArc(player.x, player.z, player.facing, 3.1, 0xfef08a, true);
      performSwordHitbox(3.2, -1.1, 52, true);
    }
    player.chargeTime = 0;
    player.chargeReadyPlayed = false;
    chargeWrap.classList.remove('visible');
    chargeFill.style.width = '0%';
    player.model.parts.chargeRing.material.opacity = 0;
  }

  // Star-Bolt Magic (X / E)
  if (inp.magicDown && player.mana >= 18) {
    player.mana -= 18;
    audio.playMagic();
    const fx = Math.sin(player.facing);
    const fz = Math.cos(player.facing);
    spawnProjectile(player.x + fx * 0.7, player.z + fz * 0.7, fx * 15, fz * 15, true, 0x38bdf8, 0.24, 28);
    updateHUD();
  }

  // Chrono Nova (Y / Q)
  if (inp.novaDown && player.mana >= 45) {
    player.mana -= 45;
    audio.playNova();
    addShake(0.32, 0.2);
    spawnSlashArc(player.x, player.z, 0, 4.4, 0xfacc15, true);
    spawnParticles(player.x, 0.6, player.z, 0xfacc15, 22, 8);
    for (const e of [...enemies]) {
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 4.5 + e.radius) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        damageEnemy(e, 48, nx, nz, true);
      }
    }
    updateHUD();
  }

  // Animate Hero Model
  const m = player.model;
  m.root.position.set(player.x, 0, player.z);
  if (player.spinTimer > 0) {
    player.spinTimer -= dt;
    m.root.rotation.y += dt * 26;
  } else {
    m.root.rotation.y = player.facing;
  }

  // Blink during i-frames
  m.root.visible = player.invulnTimer <= 0 || Math.floor(player.invulnTimer * 18) % 2 === 0;

  const p = m.parts;
  if (player.dashTimer > 0) {
    p.bodyGroup.rotation.x = 0.45;
    p.capePivot.rotation.x = 0.9;
  } else {
    p.bodyGroup.rotation.x = 0;
    const swing = Math.sin(player.walkPhase) * 0.55;
    p.leftLeg.rotation.x = swing;
    p.rightLeg.rotation.x = -swing;
    p.leftArm.rotation.x = -swing * 0.6;
    p.capePivot.rotation.x = 0.2 + Math.abs(swing) * 0.45 + Math.sin(game.elapsed * 4) * 0.08;
    p.bodyGroup.position.y = Math.abs(Math.sin(player.walkPhase)) * 0.08;
  }

  if (player.attackTimer > 0) {
    player.attackTimer -= dt;
    const t = 1 - player.attackTimer / 0.18;
    p.rightArm.rotation.x = -Math.PI * 0.45;
    p.rightArm.rotation.y = (player.comboStep % 2 === 0 ? 1 : -1) * (-1.1 + t * 2.2);
  } else {
    p.rightArm.rotation.x = Math.sin(player.walkPhase) * 0.35;
    p.rightArm.rotation.y = 0;
  }

  manaFill.style.width = `${(player.mana / player.maxMana) * 100}%`;
}

function updateEnemies(dt) {
  for (const e of enemies) {
    e.animPhase += dt * 6;
    e.attackCooldown -= dt;
    if (e.hitFlash > 0) e.hitFlash -= dt;

    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;
    e.facing = Math.atan2(nx, nz);

    // AI per enemy type
    if (e.type === 'slime' || e.type === 'magma_slime') {
      e.x += (nx * e.speed + e.vx) * dt;
      e.z += (nz * e.speed + e.vz) * dt;
      const bounce = Math.abs(Math.sin(e.animPhase));
      e.model.parts.bodyGroup.position.y = bounce * 0.35;
      e.model.parts.bodyGroup.scale.set(1 + (1 - bounce) * 0.14, 0.85 + bounce * 0.25, 1 + (1 - bounce) * 0.14);
    } else if (e.type === 'imp') {
      e.stateTimer -= dt;
      const strafe = Math.sin(e.animPhase * 0.5) * 1.4;
      e.x += ((nx * e.speed - nz * strafe) + e.vx) * dt;
      e.z += ((nz * e.speed + nx * strafe) + e.vz) * dt;
      const legSwing = Math.sin(e.animPhase * 1.8) * 0.5;
      e.model.parts.leftLeg.rotation.x = legSwing;
      e.model.parts.rightLeg.rotation.x = -legSwing;
    } else if (e.type === 'mage') {
      const desired = 7.5;
      const moveDir = dist > desired ? 1 : dist < desired - 2 ? -0.8 : 0;
      e.x += (nx * e.speed * moveDir + e.vx) * dt;
      e.z += (nz * e.speed * moveDir + e.vz) * dt;
      e.model.parts.bodyGroup.position.y = 0.25 + Math.sin(e.animPhase * 0.7) * 0.18;
      e.model.parts.orb.rotation.y += dt * 4;
      if (e.attackCooldown <= 0) {
        e.attackCooldown = 2.1;
        spawnProjectile(e.x + nx * 0.6, e.z + nz * 0.6, nx * 7.5, nz * 7.5, false, 0xc084fc, 0.24, 1);
      }
    } else if (e.type === 'golem') {
      e.x += (nx * e.speed + e.vx) * dt;
      e.z += (nz * e.speed + e.vz) * dt;
      const walk = Math.sin(e.animPhase * 0.8) * 0.35;
      e.model.parts.leftLeg.rotation.x = walk;
      e.model.parts.rightLeg.rotation.x = -walk;
      if (e.attackCooldown <= 0 && dist < 3.4) {
        e.attackCooldown = 2.6;
        spawnSlashArc(e.x, e.z, 0, 2.8, 0x06b6d4, true);
        if (dist < 2.8) damagePlayer(1, e.x, e.z);
      }
    } else if (e.type === 'boss') {
      e.x += (nx * e.speed + e.vx) * dt;
      e.z += (nz * e.speed + e.vz) * dt;
      const walk = Math.sin(e.animPhase * 0.9) * 0.4;
      e.model.parts.leftLeg.rotation.x = walk;
      e.model.parts.rightLeg.rotation.x = -walk;
      e.model.parts.core.rotation.y += dt * 3;

      if (e.attackCooldown <= 0) {
        e.bossPhase = (e.bossPhase + 1) % 3;
        if (e.bossPhase === 0) {
          // Radial orb ring
          e.attackCooldown = 2.2;
          audio.playMagic();
          const count = 10;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + game.elapsed;
            spawnProjectile(e.x, e.z, Math.cos(a) * 6.5, Math.sin(a) * 6.5, false, 0xf43f5e, 0.28, 1);
          }
        } else if (e.bossPhase === 1) {
          // Dash lunge
          e.attackCooldown = 1.9;
          e.vx += nx * 16;
          e.vz += nz * 16;
          audio.playBossRoar();
        } else {
          // Cleave Shockwave
          e.attackCooldown = 2.0;
          spawnSlashArc(e.x, e.z, e.facing, 3.6, 0xf43f5e, true);
          if (dist < 3.6) damagePlayer(1, e.x, e.z);
        }
      }
    }

    e.vx *= Math.pow(0.002, dt);
    e.vz *= Math.pow(0.002, dt);
    clampToArena(e, e.radius + 0.15);

    // Contact damage with player
    const pdx = player.x - e.x;
    const pdz = player.z - e.z;
    if (Math.hypot(pdx, pdz) < player.radius + e.radius) {
      damagePlayer(1, e.x, e.z);
    }

    e.model.root.position.set(e.x, 0, e.z);
    e.model.root.rotation.y = e.facing;

    // Hit flash scale punch
    const s = e.hitFlash > 0 ? 1.14 : 1.0;
    e.model.root.scale.setScalar(s);
  }
}

function updateProjectiles(dt) {
  for (const p of [...projectiles]) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.mesh.position.set(p.x, 0.85, p.z);

    let remove = p.life <= 0 || Math.abs(p.x) > ARENA_HALF_SIZE || Math.abs(p.z) > ARENA_HALF_SIZE;

    // Pillar collision
    for (const pil of world.pillars) {
      if (Math.hypot(p.x - pil.x, p.z - pil.z) < pil.radius + p.radius) {
        remove = true;
        break;
      }
    }

    if (!remove && p.fromPlayer) {
      for (const e of [...enemies]) {
        if (Math.hypot(p.x - e.x, p.z - e.z) < e.radius + p.radius) {
          const d = Math.hypot(p.vx, p.vz) || 1;
          damageEnemy(e, p.damage, p.vx / d, p.vz / d, false);
          remove = true;
          break;
        }
      }
    } else if (!remove && !p.fromPlayer) {
      if (Math.hypot(p.x - player.x, p.z - player.z) < player.radius + p.radius) {
        damagePlayer(p.damage, p.x, p.z);
        remove = true;
      }
    }

    if (remove) {
      scene.remove(p.mesh);
      projectiles = projectiles.filter((pr) => pr !== p);
    }
  }
}

function updateLoots(dt) {
  for (const l of [...loots]) {
    l.life -= dt;
    l.bob += dt * 4;
    l.mesh.position.y = 0.45 + Math.sin(l.bob) * 0.12;
    l.mesh.rotation.y += dt * 2.5;

    if (Math.hypot(l.x - player.x, l.z - player.z) < player.radius + 0.55) {
      if (l.type === 'heart') {
        player.hp = Math.min(player.maxHp, player.hp + 1);
        audio.playPickup(true);
        spawnFloatingText(player.x, 1.8, player.z, '+1 ♥', '#fb7185');
      } else if (l.type === 'mana') {
        player.mana = Math.min(player.maxMana, player.mana + 30);
        audio.playPickup(false);
        spawnFloatingText(player.x, 1.8, player.z, '+30 MP', '#38bdf8');
      } else {
        game.gems += 1;
        game.score += 50;
        audio.playPickup(false);
        spawnFloatingText(player.x, 1.8, player.z, '+50', '#34d399');
      }
      updateHUD();
      scene.remove(l.mesh);
      loots = loots.filter((item) => item !== l);
    } else if (l.life <= 0) {
      scene.remove(l.mesh);
      loots = loots.filter((item) => item !== l);
    }
  }
}

function updateVFX(dt) {
  for (const pt of [...particles]) {
    pt.life -= dt;
    pt.vy -= 14 * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y = Math.max(0.08, pt.mesh.position.y + pt.vy * dt);
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.scale.setScalar(Math.max(0.01, pt.life / pt.maxLife));
    if (pt.life <= 0) {
      scene.remove(pt.mesh);
      particles = particles.filter((p) => p !== pt);
    }
  }

  for (const sa of [...slashArcs]) {
    sa.life -= dt;
    const t = sa.life / sa.maxLife;
    sa.mat.opacity = t * 0.9;
    if (sa.fullCircle) {
      sa.mesh.scale.setScalar(1 + (1 - t) * 0.25);
    }
    if (sa.life <= 0) {
      scene.remove(sa.mesh);
      slashArcs = slashArcs.filter((s) => s !== sa);
    }
  }
}
