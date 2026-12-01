import { BUG_SPECS, HEAL_SPECS, ITEM_HEIGHT_TIERS, LOOT_SPECS } from './config';
import { getBugSvg, getHealSvg, getLootSvg } from './sprites';
import type { ActiveEntity, BugKind, HealKind, LootKind } from './types';

function pickWeighted<T>(entries: Array<[T, number]>): T {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const [item, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return entries[0][0];
}

function pickTierY(rare?: boolean): number {
  const tier = rare
    ? ITEM_HEIGHT_TIERS.high
    : pickWeighted([
        [ITEM_HEIGHT_TIERS.low, 34],
        [ITEM_HEIGHT_TIERS.mid, 34],
        [ITEM_HEIGHT_TIERS.high, 32],
      ]);
  return tier.min + Math.round(Math.random() * (tier.max - tier.min));
}

export function createBugEntity(
  id: number,
  spawnX: number,
  scrollSpeed: number,
  elapsedSec = 0
): ActiveEntity {
  const lateBoost = Math.min(14, elapsedSec * 0.35);
  const kind = pickWeighted<BugKind>([
    ['npe', Math.max(30, 50 - lateBoost)],
    ['stackoverflow', 28 + lateBoost * 0.6],
    ['oom', 22 + lateBoost * 0.4],
  ]);
  const spec = BUG_SPECS[kind];
  const el = document.createElement('div');
  el.className = `runner-entity entity-bug bug-${kind}`;
  el.innerHTML = getBugSvg(kind);

  return {
    id,
    category: 'bug',
    kind,
    x: spawnX,
    y: spec.y,
    width: spec.width,
    height: spec.height,
    speed: scrollSpeed * spec.speedMult,
    hp: spec.hp,
    bobPhase: Math.random() * Math.PI * 2,
    el,
  };
}

export function createLootEntity(id: number, spawnX: number, scrollSpeed: number): ActiveEntity {
  const kind = pickWeighted<LootKind>([
    ['floppy', 52],
    ['vhs', 18],
    ['dvd', 18],
    ['walkman', 6],
    ['flipphone', 6],
  ]);
  const spec = LOOT_SPECS[kind];
  const y = pickTierY(spec.rare);
  const el = document.createElement('div');
  el.className = `runner-entity entity-loot loot-${kind}${spec.rare ? ' is-rare' : ''}`;
  el.innerHTML = getLootSvg(kind);

  return {
    id,
    category: 'loot',
    kind,
    x: spawnX,
    y,
    width: spec.width,
    height: spec.height,
    speed: scrollSpeed,
    hp: 1,
    bobPhase: Math.random() * Math.PI * 2,
    el,
  };
}

export function createHealEntity(id: number, spawnX: number, scrollSpeed: number): ActiveEntity {
  const kind = pickWeighted<HealKind>([
    ['mushroom', 44],
    ['soda', 32],
    ['energy', 14],
    ['phoenix', 10],
  ]);
  const spec = HEAL_SPECS[kind];
  const y = pickTierY(spec.rare);
  const el = document.createElement('div');
  el.className = `runner-entity entity-heal heal-${kind}${spec.rare ? ' is-rare' : ''}`;
  el.innerHTML = getHealSvg(kind);

  return {
    id,
    category: 'heal',
    kind,
    x: spawnX,
    y,
    width: spec.width,
    height: spec.height,
    speed: scrollSpeed,
    hp: 1,
    bobPhase: Math.random() * Math.PI * 2,
    el,
  };
}