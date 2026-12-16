import { describe, expect, it } from "vitest";
import {
  BOUNCE_HP_BONUS,
  BOUNCE_VELOCITY,
  HIT_GHOST_MS,
  JUMP_GRAVITY,
  MAX_JUMP_ALTITUDE,
  MAX_RESET_CHARGES,
  MAX_SHURIKEN_CHARGES,
  MILESTONE_HP_BONUS,
  MILESTONE_STEP_SEC,
  MUSHROOM_HP_HEAL,
  SHIELD_DURATION_MS,
  SHIELD_ZAP_TRIM_MS,
  SHURIKEN_REGEN_SEC,
  STARTING_LIVES,
} from "./config";
import {
  applyRunnerPickup,
  bounceRunnerOnBug,
  createInitialRunnerState,
  damageRunnerHp,
  healRunnerHp,
  stepRunnerJumpAndTimers,
  trimRunnerShield,
} from "./engine";

describe("ninja-runner engine", () => {
  it("initializes state with default mode and full health/charges", () => {
    const defaultState = createInitialRunnerState();
    expect(defaultState.mode).toBe("off");
    expect(defaultState.lives).toBe(STARTING_LIVES);
    expect(defaultState.hp).toBe(100);
    expect(defaultState.shurikenCharges).toBe(MAX_SHURIKEN_CHARGES);
    expect(defaultState.maxShurikenCharges).toBe(MAX_SHURIKEN_CHARGES);
    expect(defaultState.resetCharges).toBe(1);
    expect(defaultState.maxResetCharges).toBe(MAX_RESET_CHARGES);

    const playingState = createInitialRunnerState("playing");
    expect(playingState.mode).toBe("playing");
  });

  it("heals HP capped at 100 and records only actual HP gained", () => {
    const state = createInitialRunnerState();
    state.hp = 90;

    expect(healRunnerHp(state, 25)).toBe(10);
    expect(state.hp).toBe(100);
    expect(state.hpHealed).toBe(10);

    expect(healRunnerHp(state, 10)).toBe(0);
    expect(state.hpHealed).toBe(10);
  });

  it("damages HP, sets ghost invulnerability, and zeroes lives on lethal hit", () => {
    const state = createInitialRunnerState();

    const nonLethal = damageRunnerHp(state, 40, 1000);
    expect(nonLethal).toEqual({ lost: 40, lostLife: false });
    expect(state.hp).toBe(60);
    expect(state.hpLost).toBe(40);
    expect(state.ghostUntil).toBe(1000 + HIT_GHOST_MS);
    expect(state.lives).toBe(STARTING_LIVES);

    const lethal = damageRunnerHp(state, 999, 2500);
    expect(lethal).toEqual({ lost: 60, lostLife: true });
    expect(state.hp).toBe(0);
    expect(state.hpLost).toBe(100);
    expect(state.lives).toBe(0);
    expect(state.ghostUntil).toBe(2500 + HIT_GHOST_MS);
  });

  it("applies mushroom, soda, shield, reset, pizza, and unknown pickups", () => {
    const state = createInitialRunnerState();
    state.hp = 40;
    state.shurikenCharges = 1;
    state.resetCharges = 0;

    applyRunnerPickup(state, "mushroom", 100);
    expect(state.hp).toBe(40 + MUSHROOM_HP_HEAL);
    expect(state.healCounts.mushroom).toBe(1);

    applyRunnerPickup(state, "soda", 100);
    expect(state.shurikenCharges).toBe(2);
    expect(state.healCounts.soda).toBe(1);

    applyRunnerPickup(state, "shield", 200);
    expect(state.shieldHits).toBe(1);
    expect(state.shieldUntil).toBe(200 + SHIELD_DURATION_MS);
    expect(state.healCounts.shield).toBe(1);

    applyRunnerPickup(state, "reset", 200);
    expect(state.resetCharges).toBe(1);
    expect(state.healCounts.reset).toBe(1);

    state.hp = 10;
    state.shurikenCharges = 0;
    state.shurikenRegenSec = 0.3;
    applyRunnerPickup(state, "pizza", 200);
    expect(state.hp).toBe(100);
    expect(state.shurikenCharges).toBe(MAX_SHURIKEN_CHARGES);
    expect(state.shurikenRegenSec).toBe(0);
    expect(state.healCounts.pizza).toBe(1);

    applyRunnerPickup(state, "unknown_item", 200);
    expect(Object.hasOwn(state.healCounts, "unknown_item")).toBe(false);
  });

  it("trims active shield time and returns true only when depleted", () => {
    const state = createInitialRunnerState();
    expect(trimRunnerShield(state, 1000)).toBe(false);

    state.shieldHits = 1;
    state.shieldUntil = 1000 + SHIELD_ZAP_TRIM_MS + 500;
    expect(trimRunnerShield(state, 1000)).toBe(false);
    expect(state.shieldHits).toBe(1);
    expect(state.shieldUntil).toBe(1500);

    expect(trimRunnerShield(state, 1500 - SHIELD_ZAP_TRIM_MS)).toBe(true);
    expect(state.shieldHits).toBe(0);
    expect(state.shieldUntil).toBe(0);
  });

  it("bounces on bugs, increments counters, restores charge/HP, and trims shield", () => {
    const state = createInitialRunnerState();
    state.hp = 60;
    state.shurikenCharges = 2;
    state.shieldHits = 1;
    state.shieldUntil = 5000;

    bounceRunnerOnBug(state, "stackoverflow", 1000);
    expect(state.vy).toBe(BOUNCE_VELOCITY);
    expect(state.isAirborne).toBe(true);
    expect(state.bugsCleared).toBe(1);
    expect(state.bugCounts.stackoverflow).toBe(1);
    expect(state.shurikenCharges).toBe(3);
    expect(state.hp).toBe(60 + BOUNCE_HP_BONUS);
    expect(state.shieldUntil).toBe(5000 - SHIELD_ZAP_TRIM_MS);
  });

  it("steps distance, slow multiplier, milestones, shuriken regen, and jump physics", () => {
    const state = createInitialRunnerState();
    state.hp = 75;
    state.slowUntil = 1000;
    state.shurikenCharges = MAX_SHURIKEN_CHARGES - 1;
    state.shurikenCooldownUntil = -5;

    stepRunnerJumpAndTimers(state, 5);
    expect(state.elapsedSec).toBe(5);
    expect(state.distancePx).toBeCloseTo(185 * 0.56 * 5);
    expect(state.milestoneCount).toBe(0);
    expect(state.shurikenCharges).toBe(MAX_SHURIKEN_CHARGES);
    expect(state.shurikenRegenSec).toBe(0);
    expect(state.shurikenCooldownUntil).toBe(0);

    state.slowUntil = 0;
    stepRunnerJumpAndTimers(state, MILESTONE_STEP_SEC - 5);
    expect(state.milestoneCount).toBe(1);
    expect(state.hp).toBe(75 + MILESTONE_HP_BONUS);
    expect(SHURIKEN_REGEN_SEC).toBeGreaterThan(0);

    state.vy = 10000;
    state.altitude = 10;
    state.isAirborne = true;
    stepRunnerJumpAndTimers(state, 0.01);
    expect(state.altitude).toBe(MAX_JUMP_ALTITUDE);
    expect(state.vy).toBe(0);

    stepRunnerJumpAndTimers(state, 2);
    expect(JUMP_GRAVITY).toBeGreaterThan(0);
    expect(state.altitude).toBe(0);
    expect(state.vy).toBe(0);
    expect(state.isAirborne).toBe(false);
  });
});
