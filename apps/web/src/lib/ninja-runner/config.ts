import type { BugKind, HealKind, LootKind } from "./types";

export const STARTING_LIVES: number = 1;

export const JUMP_VELOCITY: number = 270;
export const JUMP_GRAVITY: number = 943;
export const MAX_JUMP_ALTITUDE: number = 58;
export const BOUNCE_VELOCITY: number = 245;

export const MAX_SHURIKEN_CHARGES: number = 5;
export const SHURIKEN_COOLDOWN_MS: number = 120;
export const SHURIKEN_REGEN_SEC: number = 0.4;

export const MAX_RESET_CHARGES: number = 2;

export const SHIELD_DURATION_MS: number = 10000;
export const SHIELD_ZAP_TRIM_MS: number = 650;

export const MILESTONE_STEP_SEC: number = 10;
export const MILESTONE_HP_BONUS: number = 10;
export const BOUNCE_HP_BONUS: number = 5;
export const MUSHROOM_HP_HEAL: number = 25;

export const HIT_GHOST_MS: number = 1100;

export const PHYSICS = {
  GRAVITY_DOWN: 820,
  GRAVITY_FLUTTER_HANG: 140,
  INITIAL_JUMP_VEL: 270,
  FLUTTER_LIFT_IMPULSE: 155,
  FLUTTER_SUSTAIN_ACCEL: 420,
  MAX_ALTITUDE: 58,
  FLUTTER_CUTOFF_ALTITUDE: 52,
  FLUTTER_MAX_HOLD_MS: 230,
  BOUNCE_VEL: 245,
} as const;

export const STAMINA = {
  FLUTTER_START_COST: 28,
  MIN_FLUTTER_START: 25,
  DRAIN_PER_SEC: 360,
  REGEN_PER_SEC: 16,
  COOLDOWN_MS: 950,
  OVERUSE_COOLDOWN_MS: 1800,
  MAX_DOUBLE_JUMPS: 2,
} as const;

export const COMBAT = {
  SHURIKEN_COOLDOWN_MS: 85,
  SHURIKEN_SPEED: 660,
  MAX_LIVES: 3,
  MAX_HP_PER_LIFE: 100,
  GHOST_DURATION_MS: 1100,
  RECOVERY_GHOST_DURATION_MS: 2400,
  OOM_SLOW_DURATION_MS: 1500,
  OOM_SLOW_MULTIPLIER: 0.56,
  BASE_SCROLL_SPEED: 185,
  MAX_SPEED_BONUS: 95,
  MAX_ACTIVE_BUGS: 5,
  BUG_SPAWN_BASE_SEC: 1.05,
  BUG_SPAWN_JITTER_SEC: 1.15,
  BUG_SPAWN_MIN_SEC: 0.65,
  BUG_SPAWN_RAMP_PER_SEC: 0.009,
} as const;

export const ITEM_HEIGHT_TIERS = {
  low: { min: 6, max: 14 },
  mid: { min: 22, max: 32 },
  high: { min: 44, max: 52 },
} as const;

export const BUG_SPECS: Record<
  BugKind,
  {
    name: string;
    hp: number;
    damage: number;
    width: number;
    height: number;
    y: number;
    speedMult: number;
  }
> = {
  npe: {
    name: "NullPointerException",
    hp: 1,
    damage: 10,
    width: 20,
    height: 14,
    y: 0,
    speedMult: 1.05,
  },
  stackoverflow: {
    name: "StackOverflowError",
    hp: 2,
    damage: 25,
    width: 32,
    height: 15,
    y: 0,
    speedMult: 0.92,
  },
  oom: {
    // biome-ignore lint/security/noSecrets: game enemy label, not a credential
    name: "OutOfMemoryError",
    hp: 1,
    damage: 5,
    width: 22,
    height: 26,
    y: 0,
    speedMult: 0.78,
  },
};

export const LOOT_SPECS: Record<
  LootKind,
  {
    label: string;
    coins: number;
    width: number;
    height: number;
    rare?: boolean;
  }
> = {
  floppy: { label: "Floppy Disk", coins: 1, width: 14, height: 14 },
  vhs: { label: "Blockbuster VHS", coins: 2, width: 18, height: 12 },
  dvd: { label: "Blockbuster DVD", coins: 2, width: 15, height: 15 },
  walkman: { label: "Walkman", coins: 5, width: 16, height: 18, rare: true },
  flipphone: {
    label: "Flip Phone",
    coins: 5,
    width: 14,
    height: 20,
    rare: true,
  },
};

export const HEAL_SPECS: Record<
  HealKind,
  {
    label: string;
    healHp?: number;
    healStamina?: number;
    clearCooldown?: boolean;
    width: number;
    height: number;
    rare?: boolean;
  }
> = {
  mushroom: { label: "1-Up Mushroom", healHp: 20, width: 15, height: 15 },
  soda: { label: "Coke Can", healStamina: 20, width: 12, height: 16 },
  energy: {
    label: "Energy Drink",
    healStamina: 35,
    width: 13,
    height: 17,
    rare: true,
  },
  phoenix: {
    label: "Phoenix Down",
    healHp: 100,
    healStamina: 100,
    clearCooldown: true,
    width: 16,
    height: 16,
    rare: true,
  },
};
