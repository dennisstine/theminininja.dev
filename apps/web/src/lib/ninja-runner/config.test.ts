import { describe, expect, it } from "vitest";
import {
  BOUNCE_HP_BONUS,
  BOUNCE_VELOCITY,
  BUG_SPECS,
  COMBAT,
  HEAL_SPECS,
  HIT_GHOST_MS,
  ITEM_HEIGHT_TIERS,
  JUMP_GRAVITY,
  JUMP_VELOCITY,
  LOOT_SPECS,
  MAX_JUMP_ALTITUDE,
  MAX_RESET_CHARGES,
  MAX_SHURIKEN_CHARGES,
  MILESTONE_HP_BONUS,
  MILESTONE_STEP_SEC,
  MUSHROOM_HP_HEAL,
  PHYSICS,
  SHIELD_DURATION_MS,
  SHIELD_ZAP_TRIM_MS,
  SHURIKEN_COOLDOWN_MS,
  SHURIKEN_REGEN_SEC,
  STAMINA,
  STARTING_LIVES,
} from "./config";

describe("ninja-runner config", () => {
  it("defines positive scalar gameplay constants", () => {
    expect(STARTING_LIVES).toBeGreaterThan(0);
    expect(JUMP_VELOCITY).toBeGreaterThan(0);
    expect(JUMP_GRAVITY).toBeGreaterThan(0);
    expect(MAX_JUMP_ALTITUDE).toBeGreaterThan(0);
    expect(BOUNCE_VELOCITY).toBeGreaterThan(0);
    expect(MAX_SHURIKEN_CHARGES).toBeGreaterThan(0);
    expect(SHURIKEN_COOLDOWN_MS).toBeGreaterThan(0);
    expect(SHURIKEN_REGEN_SEC).toBeGreaterThan(0);
    expect(MAX_RESET_CHARGES).toBeGreaterThan(0);
    expect(SHIELD_DURATION_MS).toBeGreaterThan(0);
    expect(SHIELD_ZAP_TRIM_MS).toBeGreaterThan(0);
    expect(MILESTONE_STEP_SEC).toBeGreaterThan(0);
    expect(MILESTONE_HP_BONUS).toBeGreaterThan(0);
    expect(BOUNCE_HP_BONUS).toBeGreaterThan(0);
    expect(MUSHROOM_HP_HEAL).toBeGreaterThan(0);
    expect(HIT_GHOST_MS).toBeGreaterThan(0);
  });

  it("defines valid physics, stamina, and combat thresholds", () => {
    expect(PHYSICS.GRAVITY_DOWN).toBeGreaterThan(PHYSICS.GRAVITY_FLUTTER_HANG);
    expect(PHYSICS.MAX_ALTITUDE).toBeGreaterThan(
      PHYSICS.FLUTTER_CUTOFF_ALTITUDE,
    );

    expect(STAMINA.FLUTTER_START_COST).toBeGreaterThanOrEqual(
      STAMINA.MIN_FLUTTER_START,
    );
    expect(STAMINA.OVERUSE_COOLDOWN_MS).toBeGreaterThan(STAMINA.COOLDOWN_MS);
    expect(STAMINA.MAX_DOUBLE_JUMPS).toBeGreaterThan(0);

    expect(COMBAT.MAX_LIVES).toBeGreaterThan(0);
    expect(COMBAT.MAX_HP_PER_LIFE).toBeGreaterThan(0);
    expect(COMBAT.RECOVERY_GHOST_DURATION_MS).toBeGreaterThan(
      COMBAT.GHOST_DURATION_MS,
    );
    expect(COMBAT.OOM_SLOW_MULTIPLIER).toBeGreaterThan(0);
    expect(COMBAT.OOM_SLOW_MULTIPLIER).toBeLessThan(1);
    expect(COMBAT.BUG_SPAWN_BASE_SEC).toBeGreaterThanOrEqual(
      COMBAT.BUG_SPAWN_MIN_SEC,
    );
  });

  it("defines non-overlapping ascending height tiers and valid entity specs", () => {
    expect(ITEM_HEIGHT_TIERS.low.max).toBeGreaterThanOrEqual(
      ITEM_HEIGHT_TIERS.low.min,
    );
    expect(ITEM_HEIGHT_TIERS.mid.min).toBeGreaterThan(
      ITEM_HEIGHT_TIERS.low.max,
    );
    expect(ITEM_HEIGHT_TIERS.high.min).toBeGreaterThan(
      ITEM_HEIGHT_TIERS.mid.max,
    );

    expect(BUG_SPECS.npe.hp).toBe(1);
    expect(BUG_SPECS.stackoverflow.hp).toBeGreaterThan(BUG_SPECS.npe.hp);
    expect(BUG_SPECS.oom.damage).toBeGreaterThan(0);

    expect(LOOT_SPECS.floppy.coins).toBe(1);
    expect(LOOT_SPECS.vhs.coins).toBe(2);
    expect(LOOT_SPECS.dvd.coins).toBe(2);
    expect(LOOT_SPECS.walkman.rare).toBe(true);
    expect(LOOT_SPECS.flipphone.rare).toBe(true);

    expect(HEAL_SPECS.mushroom.healHp).toBeGreaterThan(0);
    expect(HEAL_SPECS.soda.healStamina).toBeGreaterThan(0);
    expect(HEAL_SPECS.energy.rare).toBe(true);
    expect(HEAL_SPECS.phoenix.clearCooldown).toBe(true);
  });
});
