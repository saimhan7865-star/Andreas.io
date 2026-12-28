export type GameMode = 'menu' | 'playing' | 'paused' | 'inventory' | 'victory' | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TouchMode = 'auto' | 'on' | 'off';

export type ItemId =
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'berries'
  | 'rawMeat'
  | 'cookedMeat'
  | 'cannedFood'
  | 'waterFlask'
  | 'bandage'
  | 'stoneAxe'
  | 'campfireKit'
  | 'shelterKit';

export type BuildItemId = 'campfireKit' | 'shelterKit';

export interface InventoryState {
  wood: number;
  stone: number;
  fiber: number;
  berries: number;
  rawMeat: number;
  cookedMeat: number;
  cannedFood: number;
  waterFlask: number; // 0..3 charges
  bandage: number;
  stoneAxe: number; // 0 = flint hatchet, 1 = forged stone axe
  campfireKit: number;
  shelterKit: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  description: string;
  outputItem: ItemId;
  outputQty: number;
  requiresCampfire?: boolean;
  costs: Partial<Record<ItemId, number>>;
}

export interface MissionState {
  id: string;
  title: string;
  hint: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface GameSettings {
  quality: GraphicsQuality;
  sensitivity: number; // 0.3..2.0
  masterVolume: number; // 0..1
  muted: boolean;
  invertY: boolean;
  touchControls: TouchMode;
  daySpeed: number; // 0.5..2.0
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'cabin' | 'tower' | 'ruin' | 'lake' | 'campfire' | 'shelter' | 'wolf' | 'bear' | 'deer' | 'boar' | 'objective';
}

export interface NotificationItem {
  id: number;
  text: string;
  kind: 'info' | 'gain' | 'warn' | 'mission' | 'craft';
}

export interface InteractPrompt {
  label: string;
  sublabel?: string;
  key: string;
  progress?: number; // 0..1 when holding/chopping
}

export interface HudSnapshot {
  mode: GameMode;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  thirst: number;
  warmth: number;
  day: number;
  timeOfDay: number; // 0..24
  isNight: boolean;
  weatherLabel: string;
  biomeLabel: string;
  inventory: InventoryState;
  hotbarIndex: number; // 0..5
  missions: MissionState[];
  activeMissionIndex: number;
  prompt: InteractPrompt | null;
  buildMode: BuildItemId | null;
  buildValid: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number; // camera yaw in radians
  cameraYaw: number;
  blips: MinimapBlip[];
  notifications: NotificationItem[];
  pointerLocked: boolean;
  nearCampfire: boolean;
  nearShelter: boolean;
  nearWater: boolean;
  damageFlash: number; // 0..1
  stats: {
    woodGathered: number;
    stonesGathered: number;
    foodEaten: number;
    animalsHunted: number;
    distanceTraveled: number;
    daysSurvived: number;
    sheltersBuilt: number;
    bestDays: number;
  };
  deathReason: string;
  endlessMode: boolean;
}

export const ITEM_LABELS: Record<ItemId, string> = {
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Plant Fiber',
  berries: 'Wild Berries',
  rawMeat: 'Raw Meat',
  cookedMeat: 'Cooked Meat',
  cannedFood: 'Ration Can',
  waterFlask: 'Water Flask',
  bandage: 'Bandage',
  stoneAxe: 'Stone Axe',
  campfireKit: 'Campfire Kit',
  shelterKit: 'Shelter Kit',
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_campfire',
    name: 'Campfire Kit',
    description: 'Provides warmth at night, light, and lets you cook meat.',
    outputItem: 'campfireKit',
    outputQty: 1,
    costs: { wood: 4, stone: 3 },
  },
  {
    id: 'craft_shelter',
    name: 'Wooden Shelter',
    description: 'A sturdy timber A-frame. Rest inside to heal and skip the night.',
    outputItem: 'shelterKit',
    outputQty: 1,
    costs: { wood: 8, stone: 4, fiber: 2 },
  },
  {
    id: 'cook_meat',
    name: 'Cooked Meat',
    description: 'Restores +48 Hunger and +18 Health. Requires a lit campfire nearby.',
    outputItem: 'cookedMeat',
    outputQty: 1,
    requiresCampfire: true,
    costs: { rawMeat: 1 },
  },
  {
    id: 'craft_bandage',
    name: 'Field Bandage',
    description: 'Woven cloth dressing that restores +38 Health immediately.',
    outputItem: 'bandage',
    outputQty: 1,
    costs: { fiber: 2 },
  },
  {
    id: 'craft_stone_axe',
    name: 'Heavy Stone Axe',
    description: 'Doubles chopping speed and melee damage against wild animals.',
    outputItem: 'stoneAxe',
    outputQty: 1,
    costs: { wood: 3, stone: 4, fiber: 2 },
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'medium',
  sensitivity: 1.0,
  masterVolume: 0.7,
  muted: false,
  invertY: false,
  touchControls: 'auto',
  daySpeed: 1.0,
};

export function createInitialInventory(): InventoryState {
  return {
    wood: 2,
    stone: 1,
    fiber: 1,
    berries: 2,
    rawMeat: 0,
    cookedMeat: 0,
    cannedFood: 1,
    waterFlask: 2,
    bandage: 1,
    stoneAxe: 0,
    campfireKit: 0,
    shelterKit: 0,
  };
}

export function createInitialMissions(): MissionState[] {
  return [
    {
      id: 'gather_materials',
      title: 'Gather Building Materials',
      hint: 'Collect 6 Wood from trees/logs and 4 Stone from boulders.',
      current: 0,
      target: 10,
      completed: false,
    },
    {
      id: 'food_and_water',
      title: 'Forage & Hydrate',
      hint: 'Drink water from the river or lake (E) and eat wild food.',
      current: 0,
      target: 2,
      completed: false,
    },
    {
      id: 'explore_cabin',
      title: 'Scavenge the Abandoned Cabin',
      hint: 'Follow the orange compass marker to the old cabin and loot a supply crate.',
      current: 0,
      target: 1,
      completed: false,
    },
    {
      id: 'build_campfire',
      title: 'Build a Campfire',
      hint: 'Open Crafting (I), craft a Campfire Kit, and place it on level ground.',
      current: 0,
      target: 1,
      completed: false,
    },
    {
      id: 'build_shelter',
      title: 'Construct a Shelter',
      hint: 'Craft a Wooden Shelter (8 Wood, 4 Stone, 2 Fiber) and place it.',
      current: 0,
      target: 1,
      completed: false,
    },
    {
      id: 'survive_night',
      title: 'Survive Until Day 2',
      hint: 'Stay warm near your fire or rest in your shelter until morning.',
      current: 0,
      target: 1,
      completed: false,
    },
  ];
}
