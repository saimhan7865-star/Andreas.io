import { fbm2D, ridged2D } from './noise';

export const WORLD_SIZE = 440;
export const PLAYABLE_RADIUS = 166;
export const WATER_LEVEL = 0.0;

/** Key landmark positions in the open world (flat pads cleared in heightmap). */
export const LANDMARKS = {
  spawn: { x: -8, z: 14 },
  cabin: { x: -46, z: -38, radius: 13 },
  watchtower: { x: 64, z: -56, radius: 11 },
  stoneRuin: { x: -72, z: 54, radius: 12 },
  oldDock: { x: 24, z: 24, radius: 7 },
  lakeCenter: { x: 48, z: 30, rx: 28, rz: 22 },
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Distance from the winding mountain river centerline (negative inside bed center). */
export function getRiverCenterX(z: number): number {
  return 16 * Math.sin(z * 0.022 + 0.4) + 8 * Math.cos(z * 0.048 - 0.8) + 12;
}

export function getRiverDistance(x: number, z: number): number {
  const cx = getRiverCenterX(z);
  const dx = Math.abs(x - cx);
  // River widens near lake and narrows in north hills
  const width = 7.2 + 2.2 * Math.sin(z * 0.03 + 1.2);
  return dx - width;
}

/** Normalized distance to the scenic alpine lake (< 1.0 means inside lake basin). */
export function getLakeNormDist(x: number, z: number): number {
  const dx = (x - LANDMARKS.lakeCenter.x) / LANDMARKS.lakeCenter.rx;
  const dz = (z - LANDMARKS.lakeCenter.z) / LANDMARKS.lakeCenter.rz;
  const wobble = 0.14 * Math.sin(Math.atan2(dz, dx) * 3.0 + 0.6);
  return Math.sqrt(dx * dx + dz * dz) + wobble;
}

/** Single source of truth for 3D terrain elevation at any (x, z). */
export function getTerrainHeight(x: number, z: number): number {
  const distFromOrigin = Math.hypot(x, z);

  // Rolling valley hills & forest ridges
  const macro = fbm2D(x * 0.0065, z * 0.0065, 4, 101) * 10.5;
  const medium = fbm2D(x * 0.019, z * 0.019, 3, 211) * 3.2;
  const detail = fbm2D(x * 0.06, z * 0.06, 2, 307) * 0.45;

  let h = 4.2 + macro + medium + detail;

  // Gently flatten central meadow valley near spawn so sightlines feel grand
  const valleyMask = 1 - smoothstep(16, 66, Math.hypot(x + 6, z - 6));
  h = h * (1 - valleyMask * 0.65) + 3.2 * (valleyMask * 0.65);

  // Elevated scenic highlands to the north-west and north-east
  const northRidge = smoothstep(-20, -145, z) * ridged2D(x * 0.012, z * 0.012, 3, 509) * 16;
  h += northRidge;

  // Outer towering alpine mountain ring (natural outdoor boundary—no invisible box walls)
  const rimT = smoothstep(PLAYABLE_RADIUS - 26, PLAYABLE_RADIUS + 48, distFromOrigin);
  if (rimT > 0) {
    const peakShape = 0.65 + 0.85 * ridged2D(x * 0.018, z * 0.018, 4, 701);
    h += rimT * rimT * 46 * peakShape;
  }

  // Carve winding river bed across the valley
  const rDist = getRiverDistance(x, z);
  const rDepthMask = 1 - smoothstep(-1.5, 11.5, rDist);
  if (rDepthMask > 0) {
    const riverFloor = -2.3 + detail * 0.25;
    h = h * (1 - rDepthMask) + riverFloor * rDepthMask;
  }

  // Carve alpine lake basin
  const lDist = getLakeNormDist(x, z);
  const lMask = 1 - smoothstep(0.68, 1.32, lDist);
  if (lMask > 0) {
    const lakeFloor = -3.4 + fbm2D(x * 0.05, z * 0.05, 2, 419) * 0.35;
    h = h * (1 - lMask) + lakeFloor * lMask;
  }

  // Level building pads for abandoned structures so foundations sit flush
  const cabinD = Math.hypot(x - LANDMARKS.cabin.x, z - LANDMARKS.cabin.z);
  const cabinPad = 1 - smoothstep(6.5, 15.5, cabinD);
  if (cabinPad > 0) h = h * (1 - cabinPad) + 5.6 * cabinPad;

  const towerD = Math.hypot(x - LANDMARKS.watchtower.x, z - LANDMARKS.watchtower.z);
  const towerPad = 1 - smoothstep(5.5, 14.0, towerD);
  if (towerPad > 0) h = h * (1 - towerPad) + 8.8 * towerPad;

  const ruinD = Math.hypot(x - LANDMARKS.stoneRuin.x, z - LANDMARKS.stoneRuin.z);
  const ruinPad = 1 - smoothstep(6.5, 15.0, ruinD);
  if (ruinPad > 0) h = h * (1 - ruinPad) + 6.4 * ruinPad;

  // Gentle spawn plateau above river bank
  const spawnD = Math.hypot(x - LANDMARKS.spawn.x, z - LANDMARKS.spawn.z);
  const spawnPad = 1 - smoothstep(4.5, 13.0, spawnD);
  if (spawnPad > 0) h = h * (1 - spawnPad) + 3.0 * spawnPad;

  return h;
}

export function getTerrainSlope(x: number, z: number): number {
  const e = 0.8;
  const hx = getTerrainHeight(x + e, z) - getTerrainHeight(x - e, z);
  const hz = getTerrainHeight(x, z + e) - getTerrainHeight(x, z - e);
  return Math.hypot(hx, hz) / (2 * e);
}

export function getWaterDepth(x: number, z: number): number {
  return WATER_LEVEL - getTerrainHeight(x, z);
}

export function isNearWater(x: number, z: number, margin = 3.2): boolean {
  const rDist = getRiverDistance(x, z);
  const lDist = getLakeNormDist(x, z);
  return rDist < margin || lDist < 1.15 || getTerrainHeight(x, z) < WATER_LEVEL + 0.7;
}

export function getBiomeLabel(x: number, z: number): string {
  const h = getTerrainHeight(x, z);
  const d = Math.hypot(x, z);
  if (getLakeNormDist(x, z) < 1.08) return 'Crystal Lake';
  if (getRiverDistance(x, z) < 4.5) return 'Pine Riverbank';
  if (Math.hypot(x - LANDMARKS.cabin.x, z - LANDMARKS.cabin.z) < 18) return 'Old Homestead';
  if (Math.hypot(x - LANDMARKS.watchtower.x, z - LANDMARKS.watchtower.z) < 18) return 'Ridge Outpost';
  if (Math.hypot(x - LANDMARKS.stoneRuin.x, z - LANDMARKS.stoneRuin.z) < 18) return 'Stone Ruins';
  if (h > 18 || d > PLAYABLE_RADIUS - 30) return 'Alpine Peaks';
  if (h > 8.5) return 'Highland Timber';
  return 'Green Valley';
}
