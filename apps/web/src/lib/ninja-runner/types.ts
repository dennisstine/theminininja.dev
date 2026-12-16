export type BugKind = "npe" | "stackoverflow" | "oom";
export type LootKind = "floppy" | "vhs" | "dvd" | "walkman" | "flipphone";
export type HealKind = "mushroom" | "soda" | "energy" | "phoenix";
export type GameMode = "attract" | "playing" | "paused" | "gameover";

export interface ActiveEntity {
  id: number;
  category: "bug" | "loot" | "heal";
  kind: BugKind | LootKind | HealKind;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  hp: number;
  bobPhase: number;
  el: HTMLElement;
}

export interface ActiveShuriken {
  id: number;
  x: number;
  y: number;
  el: HTMLElement;
}

export interface RunSummary {
  elapsedSec: number;
  coins: number;
  hpHealed: number;
  hpLost: number;
  npeHits: number;
  stackHits: number;
  oomHits: number;
  stompCount: number;
  finalScore: number;
}
