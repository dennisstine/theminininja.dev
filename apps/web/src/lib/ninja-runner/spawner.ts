export interface HeightTier {
  readonly min: number;
  readonly max: number;
}

export type TierKey = "low" | "mid" | "high";

export const ITEM_HEIGHT_TIERS: Record<TierKey, HeightTier> = {
  low: { min: 6, max: 14 },
  mid: { min: 22, max: 32 },
  high: { min: 44, max: 52 },
};

export function pickWeighted<T>(entries: Array<[T, number]>): T {
  const total: number = entries.reduce((sum, pair) => sum + pair[1], 0);
  let roll: number = Math.random() * total;
  for (const pair of entries) {
    roll -= pair[1];
    if (roll <= 0) return pair[0];
  }
  return entries[0][0];
}

export function pickTierY(rare: boolean): number {
  const tier: HeightTier = rare
    ? ITEM_HEIGHT_TIERS.high
    : pickWeighted<HeightTier>([
        [ITEM_HEIGHT_TIERS.low, 34],
        [ITEM_HEIGHT_TIERS.mid, 34],
        [ITEM_HEIGHT_TIERS.high, 32],
      ]);
  return tier.min + Math.round(Math.random() * (tier.max - tier.min));
}
