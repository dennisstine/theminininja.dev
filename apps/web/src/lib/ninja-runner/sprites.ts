// apps/web/src/lib/ninja-runner/sprites.ts
export type BugSpriteKind =
  "npe" | "stackoverflow" | "oom" | "heapdump" | string;
export type LootSpriteKind = "floppy" | "vhs" | "walkman" | string;
export type HealSpriteKind =
  "mushroom" | "soda" | "pizza" | "shield" | "reset" | string;

export function getShurikenSvg(): string {
  return `<svg width="14" height="14" viewBox="0 0 9 9" shape-rendering="crispEdges">
    <title>Shuriken</title>
    <rect x="4" y="0" width="1" height="2" fill="#cbd5e1"/>
    <rect x="3" y="2" width="3" height="1" fill="#94a3b8"/>
    <rect x="0" y="4" width="2" height="1" fill="#cbd5e1"/>
    <rect x="2" y="3" width="1" height="3" fill="#94a3b8"/>
    <rect x="7" y="4" width="2" height="1" fill="#94a3b8"/>
    <rect x="6" y="3" width="1" height="3" fill="#64748b"/>
    <rect x="4" y="7" width="1" height="2" fill="#64748b"/>
    <rect x="3" y="6" width="3" height="1" fill="#475569"/>
    <rect x="3" y="3" width="3" height="3" fill="#64748b"/>
    <rect x="4" y="4" width="1" height="1" fill="#1e293b"/>
  </svg>`;
}

export function getBugSvg(kind: BugSpriteKind): string {
  switch (kind) {
    case "heapdump":
      return `<svg width="36" height="28" viewBox="0 0 18 14" shape-rendering="crispEdges">
        <title>Heap dump bug</title>
        <rect x="3" y="1" width="12" height="2" fill="#dc2626"/>
        <rect x="2" y="3" width="14" height="8" fill="#7f1d1d"/>
        <rect x="4" y="4" width="3" height="3" fill="#fde047"/>
        <rect x="11" y="4" width="3" height="3" fill="#fde047"/>
        <rect x="5" y="5" width="1" height="1" fill="#090a10"/>
        <rect x="12" y="5" width="1" height="1" fill="#090a10"/>
        <rect x="4" y="8" width="10" height="2" fill="#f97316"/>
        <rect x="2" y="11" width="3" height="3" fill="#cbd5e1"/>
        <rect x="7" y="11" width="4" height="3" fill="#94a3b8"/>
        <rect x="13" y="11" width="3" height="3" fill="#cbd5e1"/>
      </svg>`;
    case "npe":
      return `<svg width="20" height="14" viewBox="0 0 10 7" shape-rendering="crispEdges">
        <title>Null pointer bug</title>
        <rect x="2" y="1" width="6" height="4" fill="#f97316"/>
        <rect x="3" y="2" width="4" height="2" fill="#fde047"/>
        <rect x="1" y="2" width="1" height="1" fill="#ef4444"/>
        <rect x="1" y="5" width="2" height="2" fill="#cbd5e1"/>
        <rect x="4" y="5" width="2" height="2" fill="#cbd5e1"/>
        <rect x="7" y="5" width="2" height="2" fill="#cbd5e1"/>
      </svg>`;
    case "stackoverflow":
      return `<svg width="32" height="15" viewBox="0 0 16 8" shape-rendering="crispEdges">
        <title>Stack overflow bug</title>
        <rect x="1" y="2" width="3" height="4" fill="#ef4444"/>
        <rect x="2" y="1" width="1" height="1" fill="#fde047"/>
        <rect x="4" y="2" width="3" height="4" fill="#a855f7"/>
        <rect x="7" y="2" width="3" height="4" fill="#ec4899"/>
        <rect x="10" y="2" width="3" height="4" fill="#a855f7"/>
        <rect x="13" y="3" width="2" height="3" fill="#ec4899"/>
        <rect x="2" y="6" width="1" height="2" fill="#00f5d4"/>
        <rect x="5" y="6" width="1" height="2" fill="#00f5d4"/>
        <rect x="8" y="6" width="1" height="2" fill="#00f5d4"/>
        <rect x="11" y="6" width="1" height="2" fill="#00f5d4"/>
      </svg>`;
    default:
      return `<svg width="22" height="26" viewBox="0 0 11 13" shape-rendering="crispEdges">
        <title>Out of memory bug</title>
        <rect x="3" y="0" width="5" height="2" fill="#a855f7"/>
        <rect x="2" y="2" width="7" height="8" fill="#6366f1"/>
        <rect x="3" y="3" width="2" height="2" fill="#fde047"/>
        <rect x="6" y="3" width="2" height="2" fill="#fde047"/>
        <rect x="3" y="7" width="5" height="2" fill="#312e81"/>
        <rect x="2" y="10" width="2" height="3" fill="#818cf8"/>
        <rect x="7" y="10" width="2" height="3" fill="#818cf8"/>
      </svg>`;
  }
}

export function getLootSvg(kind: LootSpriteKind): string {
  switch (kind) {
    case "floppy":
      return `<svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges">
        <title>Floppy disk loot</title>
        <rect x="0" y="0" width="6" height="7" fill="#38bdf8"/>
        <rect x="6" y="1" width="1" height="6" fill="#38bdf8"/>
        <rect x="2" y="0" width="3" height="2" fill="#e2e8f0"/>
        <rect x="1" y="4" width="5" height="3" fill="#f8fafc"/>
      </svg>`;
    case "vhs":
      return `<svg width="18" height="12" viewBox="0 0 9 6" shape-rendering="crispEdges">
        <title>VHS tape loot</title>
        <rect x="0" y="0" width="9" height="6" fill="#1e293b"/>
        <rect x="0" y="0" width="9" height="1" fill="#fde047"/>
        <rect x="2" y="2" width="2" height="2" fill="#f8fafc"/>
        <rect x="5" y="2" width="2" height="2" fill="#f8fafc"/>
      </svg>`;
    default:
      return `<svg width="16" height="18" viewBox="0 0 8 9" shape-rendering="crispEdges">
        <title>Walkman loot</title>
        <rect x="1" y="1" width="6" height="8" fill="#2563eb"/>
        <rect x="5" y="1" width="2" height="8" fill="#cbd5e1"/>
        <rect x="2" y="3" width="2" height="3" fill="#090a10"/>
        <rect x="2" y="0" width="4" height="1" fill="#fde047"/>
      </svg>`;
  }
}

export function getHealSvg(kind: HealSpriteKind): string {
  switch (kind) {
    case "mushroom":
      return `<svg width="20" height="16" viewBox="0 0 11 8" shape-rendering="crispEdges">
        <title>Mushroom heal</title>
        <rect x="3" y="0" width="5" height="1" fill="#ef4444"/>
        <rect x="1" y="1" width="9" height="1" fill="#ef4444"/>
        <rect x="0" y="2" width="11" height="3" fill="#dc2626"/>
        <rect x="2" y="1" width="2" height="2" fill="#f8fafc"/>
        <rect x="7" y="1" width="2" height="2" fill="#f8fafc"/>
        <rect x="5" y="3" width="1" height="2" fill="#f8fafc"/>
        <rect x="3" y="5" width="5" height="3" fill="#fde68a"/>
        <rect x="4" y="6" width="1" height="1" fill="#090a10"/>
        <rect x="6" y="6" width="1" height="1" fill="#090a10"/>
      </svg>`;
    case "soda":
      return `<svg width="12" height="16" viewBox="0 0 6 8" shape-rendering="crispEdges">
        <title>Soda heal</title>
        <rect x="1" y="0" width="4" height="1" fill="#cbd5e1"/>
        <rect x="1" y="1" width="4" height="6" fill="#dc2626"/>
        <rect x="1" y="3" width="2" height="1" fill="#f8fafc"/>
        <rect x="3" y="4" width="2" height="1" fill="#f8fafc"/>
        <rect x="1" y="7" width="4" height="1" fill="#cbd5e1"/>
      </svg>`;
    case "shield":
      return `<svg width="16" height="18" viewBox="0 0 9 10" shape-rendering="crispEdges">
        <title>Shield powerup</title>
        <rect x="1" y="0" width="7" height="1" fill="#38bdf8"/>
        <rect x="0" y="1" width="9" height="4" fill="#0284c7"/>
        <rect x="1" y="5" width="7" height="2" fill="#0369a1"/>
        <rect x="2" y="7" width="5" height="2" fill="#075985"/>
        <rect x="4" y="9" width="1" height="1" fill="#7dd3fc"/>
        <rect x="2" y="2" width="5" height="1" fill="#bae6fd"/>
        <rect x="4" y="2" width="1" height="5" fill="#e0f2fe"/>
      </svg>`;
    case "reset":
      return `<svg width="16" height="16" viewBox="0 0 9 9" shape-rendering="crispEdges">
        <title>Reset powerup</title>
        <rect x="4" y="0" width="1" height="2" fill="#fde047"/>
        <rect x="0" y="4" width="2" height="1" fill="#fde047"/>
        <rect x="7" y="4" width="2" height="1" fill="#fde047"/>
        <rect x="4" y="7" width="1" height="2" fill="#fde047"/>
        <rect x="2" y="2" width="5" height="5" fill="#e11d48"/>
        <rect x="3" y="3" width="3" height="3" fill="#fb923c"/>
        <rect x="4" y="4" width="1" height="1" fill="#fef08a"/>
      </svg>`;
    default:
      return `<svg width="18" height="16" viewBox="0 0 9 8" shape-rendering="crispEdges">
        <title>Pizza heal</title>
        <rect x="1" y="0" width="7" height="2" fill="#d97706"/>
        <rect x="1" y="1" width="7" height="1" fill="#f59e0b"/>
        <rect x="2" y="2" width="5" height="2" fill="#fde047"/>
        <rect x="3" y="4" width="3" height="2" fill="#facc15"/>
        <rect x="4" y="6" width="1" height="2" fill="#fde047"/>
        <rect x="2" y="2" width="1" height="1" fill="#dc2626"/>
        <rect x="5" y="3" width="1" height="1" fill="#dc2626"/>
        <rect x="4" y="5" width="1" height="1" fill="#dc2626"/>
      </svg>`;
  }
}
