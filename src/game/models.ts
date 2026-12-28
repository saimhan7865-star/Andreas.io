import * as THREE from 'three';
import { TextureBundle } from './textures';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  axeGroup: THREE.Group;
  stoneAxeBlade: THREE.Mesh;
  flintAxeBlade: THREE.Mesh;
}

export interface AnimalRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export interface CampfireVisual {
  root: THREE.Group;
  flames: THREE.Mesh[];
  light: THREE.PointLight;
}

/** Builds a composite 3rd-person survivor character pivoted at bottom-center (y = 0). */
export function createPlayerRig(): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.88;
  root.add(body);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3b5845, roughness: 0.82, metalness: 0.04 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x9c5a2c, roughness: 0.72, metalness: 0.06 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c3035, roughness: 0.88, metalness: 0.03 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a782, roughness: 0.65, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x322217, roughness: 0.62, metalness: 0.08 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x5d4c36, roughness: 0.86, metalness: 0.05 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xaab2b9, roughness: 0.28, metalness: 0.85 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: 0xb94731, roughness: 0.9, metalness: 0.0 });

  // Torso (primary silhouette)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), jacketMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Survival vest accent
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.3), vestMat);
  vest.position.y = 0.26;
  vest.castShadow = true;
  body.add(vest);

  // Belt & metallic buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.07, 0.29), bootMat);
  belt.position.y = 0.03;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.05), metalMat);
  buckle.position.set(0, 0.03, -0.155); // facing -Z forward
  body.add(buckle);

  // Backpack + rolled bedroll + canteen
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.2), packMat);
  pack.position.set(0, 0.28, 0.23);
  pack.castShadow = true;
  body.add(pack);

  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b6172, roughness: 0.92 })
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.53, 0.22);
  bedroll.castShadow = true;
  body.add(bedroll);

  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 8), metalMat);
  canteen.position.set(0.22, 0.16, 0.21);
  body.add(canteen);

  // Head + face + beanie + scarf
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 8), skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 6, 12), vestMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.02;
  head.add(scarf);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.29, 0.28), skinMat);
  skull.position.y = 0.2;
  skull.castShadow = true;
  head.add(skull);

  const beanie = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.15, 10), beanieMat);
  beanie.position.y = 0.34;
  beanie.castShadow = true;
  head.add(beanie);
  const beanieRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 12), beanieMat);
  beanieRim.rotation.x = Math.PI / 2;
  beanieRim.position.y = 0.29;
  head.add(beanieRim);

  // Eyes facing -Z
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 });
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.02), eyeMat);
  lEye.position.set(-0.06, 0.22, -0.142);
  const rEye = lEye.clone();
  rEye.position.x = 0.06;
  head.add(lEye, rEye);

  // Articulated Arms
  const makeArm = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.31, 0.5, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.16), jacketMat);
    upper.position.y = -0.19;
    upper.castShadow = true;
    g.add(upper);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.13), skinMat);
    hand.position.y = -0.44;
    g.add(hand);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Hatchet / Axe held in right hand
  const axeGroup = new THREE.Group();
  axeGroup.position.set(0, -0.44, -0.05);
  axeGroup.rotation.x = Math.PI * 0.15;
  rightArm.add(axeGroup);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 0.62, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.85 })
  );
  handle.rotation.x = Math.PI / 2;
  handle.position.z = -0.22;
  handle.castShadow = true;
  axeGroup.add(handle);

  const flintAxeBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.16, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x767c82, roughness: 0.45, metalness: 0.6 })
  );
  flintAxeBlade.position.set(0, -0.05, -0.46);
  flintAxeBlade.castShadow = true;
  axeGroup.add(flintAxeBlade);

  const stoneAxeBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.24, metalness: 0.86 })
  );
  stoneAxeBlade.position.set(0, -0.06, -0.47);
  stoneAxeBlade.visible = false;
  stoneAxeBlade.castShadow = true;
  axeGroup.add(stoneAxeBlade);

  // Articulated Legs
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.13, 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.2), pantsMat);
    thigh.position.y = -0.32;
    thigh.castShadow = true;
    g.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.22, 0.28), bootMat);
    boot.position.set(0, -0.73, -0.04);
    boot.castShadow = true;
    g.add(boot);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, axeGroup, stoneAxeBlade, flintAxeBlade };
}

/** Builds articulated wildlife models pivoted at bottom-center (y = 0). */
export function createAnimalRig(type: 'deer' | 'wolf' | 'boar' | 'bear' | 'rabbit'): AnimalRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const headGroup = new THREE.Group();
  bodyGroup.add(headGroup);
  const legs: THREE.Group[] = [];
  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const regMat = (color: number, roughness = 0.86, metalness = 0.02) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    flashMaterials.push(m);
    return m;
  };

  let tail: THREE.Mesh;

  if (type === 'deer') {
    const coat = regMat(0x9b6d43, 0.88);
    const belly = regMat(0xd5c09e, 0.92);
    const antlerMat = regMat(0xd6ccb6, 0.62);

    bodyGroup.position.y = 0.95;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 1.38), coat);
    torso.castShadow = true;
    bodyGroup.add(torso);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 1.1), belly);
    chest.position.y = -0.2;
    bodyGroup.add(chest);

    headGroup.position.set(0, 0.28, -0.62);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.26), coat);
    neck.rotation.x = -0.35;
    neck.position.set(0, 0.22, -0.14);
    neck.castShadow = true;
    headGroup.add(neck);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.44), coat);
    snout.position.set(0, 0.48, -0.34);
    snout.castShadow = true;
    headGroup.add(snout);
    // Antlers
    for (const s of [-1, 1]) {
      const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.46, 5), antlerMat);
      a1.position.set(s * 0.14, 0.72, -0.2);
      a1.rotation.z = s * -0.45;
      headGroup.add(a1);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.12), coat);
      ear.position.set(s * 0.15, 0.58, -0.16);
      ear.rotation.z = s * -0.5;
      headGroup.add(ear);
    }

    tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14), belly);
    tail.position.set(0, 0.14, 0.72);
    bodyGroup.add(tail);

    const legCoords: [number, number][] = [[-0.2, -0.48], [0.2, -0.48], [-0.2, 0.48], [0.2, 0.48]];
    legCoords.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.8, lz);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), coat);
      limb.position.y = -0.4;
      limb.castShadow = true;
      lg.add(limb);
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.15), regMat(0x28211c, 0.55));
      hoof.position.y = -0.76;
      lg.add(hoof);
      root.add(lg);
      legs.push(lg);
    });
  } else if (type === 'wolf') {
    const fur = regMat(0x52575e, 0.9);
    const ruff = regMat(0x7c8287, 0.88);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf4b644, emissive: 0xa66914, emissiveIntensity: 0.7 });

    bodyGroup.position.y = 0.62;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 1.15), fur);
    torso.castShadow = true;
    bodyGroup.add(torso);
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), ruff);
    shoulder.position.set(0, 0.04, -0.36);
    bodyGroup.add(shoulder);

    headGroup.position.set(0, 0.16, -0.56);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.34), fur);
    skull.position.set(0, 0.08, -0.14);
    skull.castShadow = true;
    headGroup.add(skull);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), ruff);
    muzzle.position.set(0, 0.03, -0.36);
    headGroup.add(muzzle);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), fur);
      ear.position.set(s * 0.1, 0.28, -0.1);
      headGroup.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.03), eyeMat);
      eye.position.set(s * 0.08, 0.13, -0.31);
      headGroup.add(eye);
    }

    tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.56), fur);
    tail.position.set(0, 0.12, 0.76);
    tail.rotation.x = 0.35;
    bodyGroup.add(tail);

    const legCoords: [number, number][] = [[-0.16, -0.38], [0.16, -0.38], [-0.16, 0.38], [0.16, 0.38]];
    legCoords.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.48, lz);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.11), fur);
      limb.position.y = -0.24;
      limb.castShadow = true;
      lg.add(limb);
      root.add(lg);
      legs.push(lg);
    });
  } else if (type === 'boar') {
    const hide = regMat(0x463226, 0.92);
    const tuskMat = regMat(0xefe6d1, 0.35);

    bodyGroup.position.y = 0.52;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 1.05), hide);
    torso.castShadow = true;
    bodyGroup.add(torso);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.9), regMat(0x2d2018, 0.96));
    ridge.position.y = 0.3;
    bodyGroup.add(ridge);

    headGroup.position.set(0, -0.02, -0.52);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), hide);
    head.position.set(0, 0, -0.18);
    head.castShadow = true;
    headGroup.add(head);
    for (const s of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 5), tuskMat);
      tusk.position.set(s * 0.16, -0.06, -0.4);
      tusk.rotation.x = -0.9;
      headGroup.add(tusk);
    }

    tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.26), hide);
    tail.position.set(0, 0.08, 0.62);
    bodyGroup.add(tail);

    const legCoords: [number, number][] = [[-0.22, -0.34], [0.22, -0.34], [-0.22, 0.34], [0.22, 0.34]];
    legCoords.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.36, lz);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.13), hide);
      limb.position.y = -0.18;
      limb.castShadow = true;
      lg.add(limb);
      root.add(lg);
      legs.push(lg);
    });
  } else if (type === 'bear') {
    const fur = regMat(0x3a261b, 0.95);
    const snoutMat = regMat(0x6e4f3a, 0.85);

    bodyGroup.position.y = 0.95;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.88, 1.75), fur);
    torso.castShadow = true;
    bodyGroup.add(torso);
    const hump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.85), fur);
    hump.position.set(0, 0.42, -0.32);
    bodyGroup.add(hump);

    headGroup.position.set(0, 0.22, -0.88);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.5), fur);
    skull.position.set(0, 0.08, -0.2);
    skull.castShadow = true;
    headGroup.add(skull);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), snoutMat);
    muzzle.position.set(0, -0.02, -0.5);
    headGroup.add(muzzle);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.1), fur);
      ear.position.set(s * 0.22, 0.34, -0.14);
      headGroup.add(ear);
    }

    tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), fur);
    tail.position.set(0, 0.12, 0.9);
    bodyGroup.add(tail);

    const legCoords: [number, number][] = [[-0.34, -0.58], [0.34, -0.58], [-0.34, 0.58], [0.34, 0.58]];
    legCoords.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.68, lz);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), fur);
      limb.position.y = -0.34;
      limb.castShadow = true;
      lg.add(limb);
      root.add(lg);
      legs.push(lg);
    });
  } else {
    // Rabbit
    const fur = regMat(0xb8a997, 0.92);
    bodyGroup.position.y = 0.24;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.42), fur);
    torso.castShadow = true;
    bodyGroup.add(torso);
    headGroup.position.set(0, 0.14, -0.18);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.19, 0.22), fur);
    head.position.set(0, 0.04, -0.06);
    headGroup.add(head);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.06), fur);
      ear.position.set(s * 0.06, 0.24, -0.02);
      ear.rotation.x = -0.18;
      headGroup.add(ear);
    }
    tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), regMat(0xf0ece4, 0.9));
    tail.position.set(0, 0.04, 0.24);
    bodyGroup.add(tail);
    const legCoords: [number, number][] = [[-0.1, -0.12], [0.1, -0.12], [-0.1, 0.14], [0.1, 0.14]];
    legCoords.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.16, lz);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.09), fur);
      limb.position.y = -0.08;
      lg.add(limb);
      root.add(lg);
      legs.push(lg);
    });
  }

  return { root, bodyGroup, headGroup, legs, tail, flashMaterials };
}

/** Builds a detailed choppable pine tree with multi-tier boughs and bark texture. */
export function createChoppablePine(tex: TextureBundle, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex.barkColor,
    bumpMap: tex.barkBump,
    bumpScale: 0.06,
    roughness: 0.92,
  });
  const needleShade = 0.85 + Math.random() * 0.3;
  const leafColor = new THREE.Color(0x285431).multiplyScalar(needleShade);
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.84 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 4.4, 7), trunkMat);
  trunk.position.y = 2.2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Subtle root flare
  const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 0.6, 6), trunkMat);
  rootFlare.position.y = 0.3;
  g.add(rootFlare);

  const tiers = [
    { r: 2.35, h: 3.1, y: 4.1 },
    { r: 1.85, h: 2.8, y: 5.9 },
    { r: 1.25, h: 2.4, y: 7.5 },
    { r: 0.65, h: 1.6, y: 8.8 },
  ];
  tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), leafMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.65;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  });

  g.scale.setScalar(scale);
  return g;
}

/** Builds an abandoned wooden cabin you can walk inside (returns wall AABBs in local coords). */
export function createAbandonedCabin(tex: TextureBundle): {
  group: THREE.Group;
  colliders: { minX: number; maxX: number; minZ: number; maxZ: number }[];
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlankColor, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.shingleColor, roughness: 0.82 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneWallColor, roughness: 0.94 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.9 });

  // Stone foundation slab (extends downward so it never floats on slight slopes)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.4, 7.6), stoneMat);
  foundation.position.set(0, -0.5, 0);
  foundation.receiveShadow = true;
  foundation.castShadow = true;
  group.add(foundation);

  // Wooden interior floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.14, 6.8), woodMat);
  floor.position.set(0, 0.27, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Porch deck in front (+Z)
  const porch = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.18, 2.1), woodMat);
  porch.position.set(0, 0.24, 4.4);
  porch.receiveShadow = true;
  group.add(porch);

  // Walls (Back, Left, Right, Front split around doorway)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.2, 0.3), woodMat);
  backWall.position.set(0, 1.85, -3.25);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 6.8), woodMat);
  leftWall.position.set(-3.75, 1.85, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 6.8), woodMat);
  rightWall.position.set(3.75, 1.85, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Front wall split for 2.2m doorway
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 0.3), woodMat);
  frontLeft.position.set(-2.5, 1.85, 3.25);
  frontLeft.castShadow = true;
  group.add(frontLeft);

  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 0.3), woodMat);
  frontRight.position.set(2.5, 1.85, 3.25);
  frontRight.castShadow = true;
  group.add(frontRight);

  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.34), darkTrim);
  doorLintel.position.set(0, 3.05, 3.25);
  group.add(doorLintel);

  // Corner logs & porch posts
  for (const sx of [-3.82, 3.82]) {
    for (const sz of [-3.32, 3.32]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.4, 0.36), darkTrim);
      post.position.set(sx, 1.9, sz);
      post.castShadow = true;
      group.add(post);
    }
    const porchPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), darkTrim);
    porchPost.position.set(sx * 0.9, 1.8, 5.25);
    porchPost.castShadow = true;
    group.add(porchPost);
  }

  // Pitched A-frame roof slopes
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.26, 10.2), roofMat);
  roofSlopeL.position.set(-2.1, 4.35, 0.8);
  roofSlopeL.rotation.z = 0.56;
  roofSlopeL.castShadow = true;
  roofSlopeL.receiveShadow = true;
  group.add(roofSlopeL);

  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.26, 10.2), roofMat);
  roofSlopeR.position.set(2.1, 4.35, 0.8);
  roofSlopeR.rotation.z = -0.56;
  roofSlopeR.castShadow = true;
  roofSlopeR.receiveShadow = true;
  group.add(roofSlopeR);

  // Ridge beam
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 10.4), darkTrim);
  ridge.position.set(0, 5.55, 0.8);
  group.add(ridge);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.8, 1.1), stoneMat);
  chimney.position.set(-2.4, 3.4, -2.5);
  chimney.castShadow = true;
  group.add(chimney);

  // Boarded window frame accents
  const winGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.0, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.25, metalness: 0.35 })
  );
  winGlow.position.set(-2.5, 2.0, 3.25);
  group.add(winGlow);
  const winGlow2 = winGlow.clone();
  winGlow2.position.x = 2.5;
  group.add(winGlow2);

  // Subtle warm hanging porch lantern (unlit/ember glow)
  const lantern = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.38, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xe6a149, emissive: 0xc26e1d, emissiveIntensity: 1.1 })
  );
  lantern.position.set(1.6, 2.9, 4.9);
  group.add(lantern);

  // Walkable wall colliders (leaves center doorway open!)
  const colliders = [
    { minX: -4.0, maxX: 4.0, minZ: -3.55, maxZ: -2.95 }, // back
    { minX: -4.05, maxX: -3.45, minZ: -3.55, maxZ: 3.55 }, // left
    { minX: 3.45, maxX: 4.05, minZ: -3.55, maxZ: 3.55 }, // right
    { minX: -4.05, maxX: -1.1, minZ: 2.95, maxZ: 3.55 }, // front-left
    { minX: 1.1, maxX: 4.05, minZ: 2.95, maxZ: 3.55 }, // front-right
  ];

  return { group, colliders };
}

/** Builds an abandoned ranger watchtower with timber legs, deck, railing, and roof. */
export function createWatchtower(tex: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlankColor, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.shingleColor, roughness: 0.84 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x35251a, roughness: 0.92 });

  const postPositions = [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]];
  postPositions.forEach(([px, pz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 9.8, 0.36), darkMat);
    leg.position.set(px, 3.9, pz);
    leg.castShadow = true;
    g.add(leg);
  });

  // Cross braces
  for (const s of [-2.1, 2.1]) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 5.2), darkMat);
    b1.position.set(s, 3.2, 0);
    b1.rotation.x = 0.65;
    g.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 0.18), darkMat);
    b2.position.set(0, 3.2, s);
    b2.rotation.z = -0.65;
    g.add(b2);
  }

  // Elevated deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 5.6), woodMat);
  deck.position.y = 6.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Railings
  for (const sz of [-2.6, 2.6]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 0.16), woodMat);
    r.position.set(0, 7.25, sz);
    g.add(r);
  }
  for (const sx of [-2.6, 2.6]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 5.4), woodMat);
    r.position.set(sx, 7.25, 0);
    g.add(r);
  }

  // Roof pyramid
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.4, 4), roofMat);
  roof.position.y = 10.0;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  // Ladder
  const ladderL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 6.6, 0.1), darkMat);
  ladderL.position.set(-0.4, 3.0, 2.4);
  const ladderR = ladderL.clone();
  ladderR.position.x = 0.4;
  g.add(ladderL, ladderR);
  for (let i = 0; i < 9; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), woodMat);
    rung.position.set(0, 0.5 + i * 0.68, 2.4);
    g.add(rung);
  }

  // Beacon light on top
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff7b00, emissiveIntensity: 1.5 })
  );
  beacon.position.y = 11.4;
  g.add(beacon);

  return g;
}

/** Builds a crumbling stone ruin structure. */
export function createStoneRuin(tex: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneWallColor, roughness: 0.96 });
  const beamMat = new THREE.MeshStandardMaterial({ map: tex.barkColor, roughness: 0.92 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, 6.2), stoneMat);
  base.position.y = -0.35;
  base.receiveShadow = true;
  g.add(base);

  const w1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.9, 0.6), stoneMat);
  w1.position.set(0, 1.45, -2.6);
  w1.castShadow = true;
  g.add(w1);

  const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.1, 4.6), stoneMat);
  w2.position.set(-3.1, 1.05, -0.5);
  w2.castShadow = true;
  g.add(w2);

  const w3 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 3.2), stoneMat);
  w3.position.set(3.1, 0.7, -1.2);
  w3.castShadow = true;
  g.add(w3);

  const fallenBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.28), beamMat);
  fallenBeam.position.set(-0.6, 1.2, 0.4);
  fallenBeam.rotation.set(0.05, 0.4, -0.36);
  fallenBeam.castShadow = true;
  g.add(fallenBeam);

  // Mossy pillar
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.2, 0.8), stoneMat);
  pillar.position.set(3.1, 1.6, 2.2);
  pillar.castShadow = true;
  g.add(pillar);

  return g;
}

/** Builds the player's craftable wooden A-frame survival shelter. */
export function createPlayerShelter(tex: TextureBundle, isGhost = false): THREE.Group {
  const g = new THREE.Group();
  const makeMat = (color: number, map?: THREE.Texture) =>
    isGhost
      ? new THREE.MeshStandardMaterial({ color: 0x63e688, transparent: true, opacity: 0.48, roughness: 0.4, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color, map, roughness: 0.88 });

  const woodMat = makeMat(0xffffff, tex.woodPlankColor);
  const logMat = makeMat(0x5c422c, tex.barkColor);
  const thatchMat = makeMat(0x84724f, tex.shingleColor);

  // Platform base
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 4.0), woodMat);
  floor.position.y = 0.06;
  floor.receiveShadow = !isGhost;
  g.add(floor);

  // A-frame angled log beams
  const beamGeo = new THREE.BoxGeometry(0.22, 3.4, 0.22);
  for (const sz of [-1.75, 0, 1.75]) {
    const lBeam = new THREE.Mesh(beamGeo, logMat);
    lBeam.position.set(-0.88, 1.48, sz);
    lBeam.rotation.z = -0.52;
    lBeam.castShadow = !isGhost;
    g.add(lBeam);

    const rBeam = new THREE.Mesh(beamGeo, logMat);
    rBeam.position.set(0.88, 1.48, sz);
    rBeam.rotation.z = 0.52;
    rBeam.castShadow = !isGhost;
    g.add(rBeam);
  }

  // Sloped planked roof panels
  const panelGeo = new THREE.BoxGeometry(2.15, 0.16, 4.3);
  const lRoof = new THREE.Mesh(panelGeo, thatchMat);
  lRoof.position.set(-0.92, 1.54, 0);
  lRoof.rotation.z = 1.05;
  lRoof.castShadow = !isGhost;
  lRoof.receiveShadow = !isGhost;
  g.add(lRoof);

  const rRoof = new THREE.Mesh(panelGeo, thatchMat);
  rRoof.position.set(0.92, 1.54, 0);
  rRoof.rotation.z = -1.05;
  rRoof.castShadow = !isGhost;
  rRoof.receiveShadow = !isGhost;
  g.add(rRoof);

  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.2, 0.18), woodMat);
  backWall.position.set(0, 1.1, -1.8);
  backWall.castShadow = !isGhost;
  g.add(backWall);

  if (!isGhost) {
    // Sleeping mat inside
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x3b6172, roughness: 0.95 })
    );
    bed.position.set(-0.35, 0.24, -0.4);
    g.add(bed);

    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.14, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xdccbb1, roughness: 0.92 })
    );
    pillow.position.set(-0.35, 0.34, -1.2);
    g.add(pillow);

    // Warm shelter lantern
    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xffc15c, emissive: 0xe68419, emissiveIntensity: 1.4 })
    );
    lantern.position.set(0.85, 1.1, 1.78);
    g.add(lantern);
  }

  return g;
}

/** Builds a crackling campfire ring with animated flame cones & dynamic light. */
export function createCampfireVisual(isGhost = false): CampfireVisual {
  const root = new THREE.Group();
  const stoneMat = isGhost
    ? new THREE.MeshStandardMaterial({ color: 0x63e688, transparent: true, opacity: 0.5, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: 0x666a69, roughness: 0.92 });
  const logMat = isGhost
    ? new THREE.MeshStandardMaterial({ color: 0x63e688, transparent: true, opacity: 0.5, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: 0x4b321e, roughness: 0.95 });

  // Stone circle
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    rock.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
    rock.scale.set(1.1, 0.7, 0.95);
    rock.castShadow = !isGhost;
    root.add(rock);
  }

  // Crossed logs
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), logMat);
    log.rotation.z = Math.PI / 2 - 0.35;
    log.rotation.y = (i * Math.PI) / 2;
    log.position.y = 0.22;
    root.add(log);
  }

  const flames: THREE.Mesh[] = [];
  const light = new THREE.PointLight(0xff9234, isGhost ? 0 : 12, 18, 1.6);
  light.position.y = 0.9;
  root.add(light);

  if (!isGhost) {
    const flameColors = [0xff6a1a, 0xffaa2b, 0xffe46b];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: flameColors[i], transparent: true, opacity: 0.88 - i * 0.12 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32 - i * 0.08, 0.92 - i * 0.16, 6), mat);
      cone.position.y = 0.45 + i * 0.08;
      root.add(cone);
      flames.push(cone);
    }
  }

  return { root, flames, light };
}

/** Builds a lootable supply crate with metal straps. */
export function createSupplyCrate(tex: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.82, 0.85),
    new THREE.MeshStandardMaterial({ map: tex.woodPlankColor, color: 0xd9c29c, roughness: 0.8 })
  );
  box.position.y = 0.41;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const strapMat = new THREE.MeshStandardMaterial({ color: 0x3b444a, roughness: 0.35, metalness: 0.8 });
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.1, 0.89), strapMat);
  s1.position.y = 0.72;
  const s2 = s1.clone();
  s2.position.y = 0.15;
  g.add(s1, s2);

  // Orange beacon stripe so players spot loot intuitively
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.14, 0.88),
    new THREE.MeshStandardMaterial({ color: 0xe29838, emissive: 0x854e0f, emissiveIntensity: 0.45, roughness: 0.5 })
  );
  stripe.position.y = 0.44;
  g.add(stripe);

  return g;
}

/** Builds a wooden dock extending over the crystal lake. */
export function createLakeDock(tex: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlankColor, roughness: 0.88 });
  const postMat = new THREE.MeshStandardMaterial({ map: tex.barkColor, roughness: 0.94 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 9.6), woodMat);
  deck.position.set(0, 0.45, 0);
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-4.2, -1.4, 1.4, 4.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.6, 7), postMat);
      post.position.set(sx, -0.8, sz);
      post.castShadow = true;
      g.add(post);
    }
  }
  return g;
}
