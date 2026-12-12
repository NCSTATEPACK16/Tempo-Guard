import * as THREE from 'three';

function mat(color: number, roughness = 0.45, metalness = 0.1, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function enableShadows<T extends THREE.Object3D>(obj: T): T {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      // Characters use blob shadows (one instanced draw); only the static arena casts real ones.
      child.castShadow = false;
      child.receiveShadow = true;
    }
  });
  return obj;
}

/**
 * Hero: "Aegis", hero of Tempo Guard
 * Articulated chibi/SNES-proportion 3D knight with plumed helm, glowing visor,
 * billowing cape, shield, and energy blade.
 */
export function createHeroModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Tunic / Torso
  const armorMat = mat(0x2563eb, 0.35, 0.35);
  const goldMat = mat(0xfbbf24, 0.25, 0.75);
  const skinMat = mat(0xfde68a, 0.65, 0.0);
  const darkMat = mat(0x1e293b, 0.6, 0.2);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.46), armorMat);
  torso.position.y = 0.72;
  bodyGroup.add(torso);

  // Gold belt + chest emblem
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.5), goldMat);
  belt.position.y = 0.48;
  bodyGroup.add(belt);

  const emblem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    mat(0x38bdf8, 0.15, 0.2, 0x38bdf8, 0.8)
  );
  emblem.position.set(0, 0.76, 0.24);
  bodyGroup.add(emblem);

  // Head + Helmet
  const head = new THREE.Group();
  head.position.y = 1.32;
  bodyGroup.add(head);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.52), skinMat);
  head.add(face);

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.58), armorMat);
  helmet.position.y = 0.18;
  head.add(helmet);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.64), goldMat);
  crest.position.y = 0.35;
  head.add(crest);

  // Plume
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 6), mat(0xef4444, 0.5));
  plume.position.set(0, 0.42, -0.26);
  plume.rotation.x = -0.55;
  head.add(plume);

  // Expressive Eyes
  const eyeMat = mat(0x0f172a, 0.2, 0, 0x38bdf8, 0.35);
  const eyeGeo = new THREE.BoxGeometry(0.1, 0.13, 0.06);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.13, -0.02, 0.26);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.13, -0.02, 0.26);
  head.add(leftEye, rightEye);

  // Cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.98, -0.24);
  bodyGroup.add(capePivot);
  const capeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.76, 0.07),
    mat(0xdc2626, 0.65, 0.05)
  );
  capeMesh.position.y = -0.36;
  capePivot.add(capeMesh);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.22, 0.36, 0.24);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.38, 0);
  const leftBoot = new THREE.Mesh(legGeo, darkMat);
  leftBoot.position.y = -0.18;
  leftLeg.add(leftBoot);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.38, 0);
  const rightBoot = new THREE.Mesh(legGeo, darkMat);
  rightBoot.position.y = -0.18;
  rightLeg.add(rightBoot);
  bodyGroup.add(rightLeg);

  // Left Arm + Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 0.9, 0);
  bodyGroup.add(leftArm);

  const armGeo = new THREE.BoxGeometry(0.2, 0.42, 0.2);
  const leftArmMesh = new THREE.Mesh(armGeo, armorMat);
  leftArmMesh.position.y = -0.16;
  leftArm.add(leftArmMesh);

  const shield = new THREE.Group();
  shield.position.set(-0.12, -0.22, 0.14);
  const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.44), goldMat);
  const shieldFace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.32), armorMat);
  shield.add(shieldRim, shieldFace);
  leftArm.add(shield);

  // Right Arm + Energy Chrono-Blade
  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 0.9, 0);
  bodyGroup.add(rightArm);

  const rightArmMesh = new THREE.Mesh(armGeo, armorMat);
  rightArmMesh.position.y = -0.16;
  rightArm.add(rightArmMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.05, -0.32, 0.16);
  rightArm.add(weaponPivot);

  const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), darkMat);
  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.1), goldMat);
  crossguard.position.y = 0.12;
  const bladeMat = mat(0x7dd3fc, 0.15, 0.5, 0x38bdf8, 0.9);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.92, 0.05), bladeMat);
  blade.position.y = 0.62;
  weaponPivot.add(hilt, crossguard, blade);
  weaponPivot.rotation.x = Math.PI * 0.38;

  // Spin-charge ring indicator at feet
  const chargeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.85, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.y = 0.05;
  root.add(chargeRing);

  enableShadows(root);

  return {
    root,
    parts: {
      bodyGroup,
      head,
      capePivot,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      weaponPivot,
      bladeMat,
      chargeRing,
    },
  };
}

/**
 * Enemy 1: Slime Jelly (bouncy, squash-and-stretch)
 */
export function createSlimeModel(variant = 'green') {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isMagma = variant === 'magma';
  const color = isMagma ? 0xf97316 : 0x22c55e;
  const emissive = isMagma ? 0xea580c : 0x16a34a;

  const slimeMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.15,
    metalness: 0.05,
    emissive,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.9,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), slimeMat);
  dome.scale.set(1.15, 0.85, 1.15);
  dome.position.y = 0.42;
  bodyGroup.add(dome);

  // Inner core
  const core = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.22, 0),
    mat(isMagma ? 0xfef08a : 0xbef264, 0.2, 0, isMagma ? 0xfacc15 : 0x84cc16, 0.6)
  );
  core.position.y = 0.4;
  bodyGroup.add(core);

  // Angry cute eyes
  const eyeMat = mat(0x0f172a, 0.2);
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.08), eyeMat);
  leftEye.position.set(-0.18, 0.48, 0.48);
  leftEye.rotation.z = -0.2;
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.08), eyeMat);
  rightEye.position.set(0.18, 0.48, 0.48);
  rightEye.rotation.z = 0.2;
  bodyGroup.add(leftEye, rightEye);

  enableShadows(root);
  return { root, parts: { bodyGroup, dome, core } };
}

/**
 * Enemy 2: Clockwork Imp (fast horned brawler with spear)
 */
export function createImpModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = mat(0xef4444, 0.5, 0.1);
  const armorMat = mat(0x334155, 0.35, 0.6);
  const hornMat = mat(0xfef3c7, 0.4, 0.1);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.38), armorMat);
  torso.position.y = 0.55;
  bodyGroup.add(torso);

  const head = new THREE.Group();
  head.position.y = 1.02;
  bodyGroup.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.44), skinMat);
  head.add(skull);

  // Horns
  const hornGeo = new THREE.ConeGeometry(0.08, 0.28, 6);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(-0.2, 0.28, 0);
  hornL.rotation.z = 0.35;
  const hornR = new THREE.Mesh(hornGeo, hornMat);
  hornR.position.set(0.2, 0.28, 0);
  hornR.rotation.z = -0.35;
  head.add(hornL, hornR);

  // Glowing yellow eyes
  const eyeMat = mat(0xfef08a, 0.2, 0, 0xfacc15, 0.9);
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), eyeMat);
  eL.position.set(-0.11, 0.02, 0.22);
  const eR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), eyeMat);
  eR.position.set(0.11, 0.02, 0.22);
  head.add(eL, eR);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.18), armorMat);
  leftLeg.position.set(-0.14, 0.16, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.18), armorMat);
  rightLeg.position.set(0.14, 0.16, 0);
  bodyGroup.add(leftLeg, rightLeg);

  // Right arm + Spear
  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 0.68, 0);
  bodyGroup.add(rightArm);

  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 6), mat(0x78350f, 0.7));
  spearShaft.rotation.x = Math.PI / 2;
  spearShaft.position.z = 0.35;
  const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), mat(0xe2e8f0, 0.2, 0.8));
  spearTip.rotation.x = Math.PI / 2;
  spearTip.position.z = 0.98;
  rightArm.add(spearShaft, spearTip);

  enableShadows(root);
  return { root, parts: { bodyGroup, head, leftLeg, rightLeg, rightArm } };
}

/**
 * Enemy 3: Wisp Mage (floating arcane caster)
 */
export function createMageModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const robeMat = mat(0x581c87, 0.6, 0.1);
  const trimMat = mat(0xc084fc, 0.3, 0.4, 0xa855f7, 0.5);

  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 8), robeMat);
  robe.position.y = 0.65;
  bodyGroup.add(robe);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.55, 8), robeMat);
  hood.position.y = 1.32;
  bodyGroup.add(hood);

  // Glowing face void + eyes
  const eyeMat = mat(0x38bdf8, 0.1, 0, 0x38bdf8, 1.0);
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
  eL.position.set(-0.09, 1.18, 0.22);
  const eR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
  eR.position.set(0.09, 1.18, 0.22);
  bodyGroup.add(eL, eR);

  // Orbiting arcane crystal
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), trimMat);
  orb.position.set(0.5, 0.95, 0.2);
  bodyGroup.add(orb);

  enableShadows(root);
  return { root, parts: { bodyGroup, orb } };
}

/**
 * Enemy 4: Crystal Golem (heavy armored bruiser)
 */
export function createGolemModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const stoneMat = mat(0x475569, 0.75, 0.15);
  const crystalMat = mat(0x06b6d4, 0.15, 0.3, 0x06b6d4, 0.75);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.68), stoneMat);
  chest.position.y = 1.0;
  bodyGroup.add(chest);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
  core.position.set(0, 1.02, 0.34);
  bodyGroup.add(core);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.44), stoneMat);
  head.position.y = 1.62;
  bodyGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), crystalMat);
  visor.position.set(0, 1.62, 0.22);
  bodyGroup.add(visor);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.32), stoneMat);
  leftArm.position.set(-0.68, 0.95, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.32), stoneMat);
  rightArm.position.set(0.68, 0.95, 0);
  bodyGroup.add(leftArm, rightArm);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.34), stoneMat);
  leftLeg.position.set(-0.26, 0.25, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.34), stoneMat);
  rightLeg.position.set(0.26, 0.25, 0);
  bodyGroup.add(leftLeg, rightLeg);

  enableShadows(root);
  return { root, parts: { bodyGroup, leftArm, rightArm, leftLeg, rightLeg, core } };
}

/** Armored Beetle: a low bronze shell with a horn; the soft underside glows when dazed. */
export function createBeetleModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const shellMat = mat(0x92400e, 0.35, 0.55);
  const plateMat = mat(0xd97706, 0.3, 0.7);
  const bellyMat = mat(0xfca5a5, 0.6, 0.05, 0xf43f5e, 0.25);
  const eyeMat = mat(0xfef08a, 0.2, 0.1, 0xfacc15, 0.9);

  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.22, 10), bellyMat);
  belly.position.y = 0.28;
  bodyGroup.add(belly);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
  shell.scale.set(1, 0.75, 1.2);
  shell.position.y = 0.36;
  bodyGroup.add(shell);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.5), plateMat);
  ridge.position.set(0, 0.88, -0.05);
  bodyGroup.add(ridge);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.34), shellMat);
  head.position.set(0, 0.42, 0.86);
  bodyGroup.add(head);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 6), plateMat);
  horn.rotation.x = Math.PI / 2.6;
  horn.position.set(0, 0.62, 1.08);
  bodyGroup.add(horn);
  for (const x of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), eyeMat);
    eye.position.set(x, 0.48, 1.04);
    bodyGroup.add(eye);
  }
  const legGeo = new THREE.BoxGeometry(0.5, 0.08, 0.1);
  const legs: THREE.Mesh[] = [];
  for (const z of [-0.4, 0, 0.4]) {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, shellMat);
      leg.position.set(side * 0.7, 0.18, z);
      leg.rotation.z = side * -0.4;
      bodyGroup.add(leg);
      legs.push(leg);
    }
  }
  enableShadows(root);
  return { root, parts: { bodyGroup, leftLeg: legs[0], rightLeg: legs[1], core: belly } };
}

/**
 * BOSS: Kronos Wyrm-Knight (Stage 5 Final Boss)
 */
export function createBossModel() {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const darkArmor = mat(0x1e1b4b, 0.35, 0.65);
  const crimsonMat = mat(0xe11d48, 0.25, 0.3, 0xbe123c, 0.6);
  const goldMat = mat(0xf59e0b, 0.25, 0.8);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.35, 0.95), darkArmor);
  torso.position.y = 1.55;
  bodyGroup.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), crimsonMat);
  core.position.set(0, 1.58, 0.5);
  bodyGroup.add(core);

  // Floating Pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.55, 0.45, 0.65);
  const pL = new THREE.Mesh(pauldronGeo, goldMat);
  pL.position.set(-0.98, 2.05, 0);
  pL.rotation.z = 0.25;
  const pR = new THREE.Mesh(pauldronGeo, goldMat);
  pR.position.set(0.98, 2.05, 0);
  pR.rotation.z = -0.25;
  bodyGroup.add(pL, pR);

  // Horned Crown Head
  const head = new THREE.Group();
  head.position.y = 2.55;
  bodyGroup.add(head);

  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.72), darkArmor);
  head.add(helm);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.08), crimsonMat);
  visor.position.set(0, 0.02, 0.36);
  head.add(visor);

  const hornGeo = new THREE.ConeGeometry(0.14, 0.75, 6);
  const hL = new THREE.Mesh(hornGeo, goldMat);
  hL.position.set(-0.42, 0.45, 0);
  hL.rotation.z = 0.45;
  const hR = new THREE.Mesh(hornGeo, goldMat);
  hR.position.set(0.42, 0.45, 0);
  hR.rotation.z = -0.45;
  head.add(hL, hR);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.5), darkArmor);
  leftLeg.position.set(-0.4, 0.42, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.5), darkArmor);
  rightLeg.position.set(0.4, 0.42, 0);
  bodyGroup.add(leftLeg, rightLeg);

  // Boss Greatblade
  const rightArm = new THREE.Group();
  rightArm.position.set(1.05, 1.75, 0);
  bodyGroup.add(rightArm);

  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.42), darkArmor);
  armMesh.position.y = -0.35;
  rightArm.add(armMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.75, 0.2);
  rightArm.add(weaponPivot);

  const greatBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.0, 0.1), crimsonMat);
  greatBlade.position.y = 1.05;
  weaponPivot.add(greatBlade);
  weaponPivot.rotation.x = Math.PI * 0.4;

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.42), darkArmor);
  leftArm.position.set(-1.05, 1.4, 0);
  bodyGroup.add(leftArm);

  enableShadows(root);
  return { root, parts: { bodyGroup, head, core, rightArm, weaponPivot, leftLeg, rightLeg } };
}

/**
 * Destructible SNES Clay Pot
 */
export function createPotModel() {
  const group = new THREE.Group();
  const clayMat = mat(0xb45309, 0.72, 0.05);
  const rimMat = mat(0xd97706, 0.65, 0.05);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.56, 10), clayMat);
  body.position.y = 0.28;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 12), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.56;
  group.add(body, rim);
  enableShadows(group);
  return group;
}

/**
 * Loot Drop (Heart, Mana Crystal, or Emerald Gem)
 */
export type LootType = 'heart' | 'mana' | 'gem';

export function createLootModel(type: LootType): THREE.Group {
  const group = new THREE.Group();
  if (type === 'heart') {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      mat(0xf43f5e, 0.2, 0.2, 0xe11d48, 0.7)
    );
    m.scale.set(1.1, 1.0, 0.65);
    group.add(m);
  } else if (type === 'mana') {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      mat(0x38bdf8, 0.15, 0.3, 0x0284c7, 0.8)
    );
    m.scale.set(0.8, 1.3, 0.8);
    group.add(m);
  } else {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      mat(0x34d399, 0.15, 0.3, 0x10b981, 0.65)
    );
    m.scale.set(0.85, 1.25, 0.55);
    group.add(m);
  }
  return group;
}
