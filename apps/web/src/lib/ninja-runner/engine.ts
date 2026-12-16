import {
  BOUNCE_HP_BONUS,
  BOUNCE_VELOCITY,
  HIT_GHOST_MS,
  JUMP_GRAVITY,
  JUMP_VELOCITY,
  MAX_JUMP_ALTITUDE,
  MAX_RESET_CHARGES,
  MAX_SHURIKEN_CHARGES,
  MILESTONE_HP_BONUS,
  MILESTONE_STEP_SEC,
  MUSHROOM_HP_HEAL,
  SHIELD_DURATION_MS,
  SHIELD_ZAP_TRIM_MS,
  SHURIKEN_COOLDOWN_MS,
  SHURIKEN_REGEN_SEC,
  STARTING_LIVES,
} from "./config";

export interface RunnerState {
  mode: string;
  altitude: number;
  vy: number;
  isAirborne: boolean;
  shurikenCharges: number;
  maxShurikenCharges: number;
  shurikenRegenSec: number;
  shurikenCooldownUntil: number;
  resetCharges: number;
  maxResetCharges: number;
  resetBonusPoints: number;
  lives: number;
  hp: number;
  milestoneCount: number;
  shieldHits: number;
  shieldUntil: number;
  ghostUntil: number;
  downUntil: number;
  slowUntil: number;
  elapsedSec: number;
  distancePx: number;
  coins: number;
  lootCounts: Record<string, number>;
  bugCounts: Record<string, number>;
  healCounts: Record<string, number>;
  hpHealed: number;
  hpLost: number;
  bugsCleared: number;
  nextId: number;
  nextBugIn: number;
  nextLootIn: number;
  nextHealIn: number;
}

export function createInitialRunnerState(mode = "off"): RunnerState {
  return {
    mode,
    altitude: 0,
    vy: 0,
    isAirborne: false,
    shurikenCharges: MAX_SHURIKEN_CHARGES,
    maxShurikenCharges: MAX_SHURIKEN_CHARGES,
    shurikenRegenSec: 0,
    shurikenCooldownUntil: 0,
    resetCharges: 1,
    maxResetCharges: MAX_RESET_CHARGES,
    resetBonusPoints: 0,
    lives: STARTING_LIVES,
    hp: 100,
    milestoneCount: 0,
    shieldHits: 0,
    shieldUntil: 0,
    ghostUntil: 0,
    downUntil: 0,
    slowUntil: 0,
    elapsedSec: 0,
    distancePx: 0,
    coins: 0,
    lootCounts: { floppy: 0, vhs: 0, walkman: 0 },
    bugCounts: { npe: 0, stackoverflow: 0, oom: 0, heapdump: 0 },
    healCounts: { mushroom: 0, soda: 0, pizza: 0, shield: 0, reset: 0 },
    hpHealed: 0,
    hpLost: 0,
    bugsCleared: 0,
    nextId: 1,
    nextBugIn: 0.05,
    nextLootIn: 0.45,
    nextHealIn: 2.2,
  };
}

export function healRunnerHp(state: RunnerState, amount: number): number {
  const before: number = state.hp;
  const nextHp: number = Math.min(100, before + amount);
  state.hp = nextHp;
  const gained: number = nextHp - before;
  if (gained > 0) {
    state.hpHealed += gained;
  }
  return gained;
}

export function damageRunnerHp(
  state: RunnerState,
  amount: number,
  now: number,
): {
  lost: number;
  lostLife: boolean;
} {
  const lost: number = Math.min(state.hp, amount);
  state.hpLost += lost;
  state.hp = Math.max(0, state.hp - amount);
  state.ghostUntil = now + HIT_GHOST_MS;
  const lostLife: boolean = state.hp <= 0;
  if (lostLife) {
    state.lives = 0;
  }
  return { lost, lostLife };
}

export function applyRunnerPickup(
  state: RunnerState,
  kind: string,
  now: number,
): void {
  if (Object.hasOwn(state.healCounts, kind)) {
    state.healCounts[kind] = (state.healCounts[kind] || 0) + 1;
  }

  if (kind === "mushroom") {
    healRunnerHp(state, MUSHROOM_HP_HEAL);
  } else if (kind === "soda") {
    state.shurikenCharges = Math.min(
      state.maxShurikenCharges,
      state.shurikenCharges + 1,
    );
  } else if (kind === "shield") {
    state.shieldHits = 1;
    state.shieldUntil = now + SHIELD_DURATION_MS;
  } else if (kind === "reset") {
    state.resetCharges = Math.min(
      state.maxResetCharges,
      state.resetCharges + 1,
    );
  } else if (kind === "pizza") {
    healRunnerHp(state, 100);
    state.shurikenCharges = state.maxShurikenCharges;
    state.shurikenRegenSec = 0;
  }
}

export function trimRunnerShield(state: RunnerState, now: number): boolean {
  if (state.shieldHits > 0 && now < state.shieldUntil) {
    state.shieldUntil = Math.max(now, state.shieldUntil - SHIELD_ZAP_TRIM_MS);
    if (state.shieldUntil <= now) {
      state.shieldHits = 0;
      state.shieldUntil = 0;
      return true;
    }
  }
  return false;
}

export function bounceRunnerOnBug(
  state: RunnerState,
  kind: string,
  now: number,
): void {
  state.vy = BOUNCE_VELOCITY;
  state.isAirborne = true;
  state.bugsCleared += 1;
  if (Object.hasOwn(state.bugCounts, kind)) {
    state.bugCounts[kind] = (state.bugCounts[kind] || 0) + 1;
  }
  state.shurikenCharges = Math.min(
    state.maxShurikenCharges,
    state.shurikenCharges + 1,
  );
  healRunnerHp(state, BOUNCE_HP_BONUS);
  trimRunnerShield(state, now);
}

export function stepRunnerJumpAndTimers(state: RunnerState, dt: number): void {
  const speed: number =
    (185 + Math.min(95, state.elapsedSec * 1.6)) *
    (state.slowUntil > 0 ? 0.56 : 1);
  state.elapsedSec += dt;
  state.distancePx += speed * dt;

  const milestones: number = Math.floor(state.elapsedSec / MILESTONE_STEP_SEC);
  if (milestones > state.milestoneCount) {
    state.milestoneCount = milestones;
    healRunnerHp(state, MILESTONE_HP_BONUS);
  }

  if (state.shurikenCharges < state.maxShurikenCharges) {
    state.shurikenRegenSec += dt;
    if (state.shurikenRegenSec >= SHURIKEN_REGEN_SEC) {
      state.shurikenRegenSec = 0;
      state.shurikenCharges += 1;
    }
  } else {
    state.shurikenRegenSec = 0;
  }

  if (state.altitude > 0 || state.vy > 0) {
    state.vy -= JUMP_GRAVITY * dt;
    state.altitude += state.vy * dt;
    if (state.altitude >= MAX_JUMP_ALTITUDE) {
      state.altitude = MAX_JUMP_ALTITUDE;
      if (state.vy > 0) state.vy = 0;
    }
    if (state.altitude <= 0) {
      state.altitude = 0;
      state.vy = 0;
      state.isAirborne = false;
    }
  }

  if (state.shurikenCooldownUntil < 0) {
    state.shurikenCooldownUntil = 0;
  }
  void JUMP_VELOCITY;
  void SHURIKEN_COOLDOWN_MS;
}
