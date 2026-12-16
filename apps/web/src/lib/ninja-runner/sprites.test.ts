import { describe, expect, it } from "vitest";
import { getBugSvg, getHealSvg, getLootSvg, getShurikenSvg } from "./sprites";

describe("ninja-runner sprites", () => {
  it("renders crisp-edge SVG markup for shurikens", () => {
    const svg = getShurikenSvg();
    expect(svg).toContain("<svg");
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain("</svg>");
  });

  it("renders distinct SVGs for all bug kinds including fallback", () => {
    const npe = getBugSvg("npe");
    const stack = getBugSvg("stackoverflow");
    const heap = getBugSvg("heapdump");
    const oom = getBugSvg("oom");
    const fallback = getBugSvg("unknown");

    for (const svg of [npe, stack, heap, oom]) {
      expect(svg).toContain("<svg");
      expect(svg).toContain("</svg>");
    }
    expect(new Set([npe, stack, heap, oom]).size).toBe(4);
    expect(fallback).toBe(oom);
  });

  it("renders distinct SVGs for loot kinds including walkman fallback", () => {
    const floppy = getLootSvg("floppy");
    const vhs = getLootSvg("vhs");
    const walkman = getLootSvg("walkman");

    expect(floppy).toContain("<svg");
    expect(vhs).toContain("<svg");
    expect(walkman).toContain("<svg");
    expect(new Set([floppy, vhs, walkman]).size).toBe(3);
    expect(getLootSvg("dvd")).toBe(walkman);
  });

  it("renders distinct SVGs for heal and powerup kinds", () => {
    const mushroom = getHealSvg("mushroom");
    const soda = getHealSvg("soda");
    const shield = getHealSvg("shield");
    const reset = getHealSvg("reset");
    const pizza = getHealSvg("pizza");

    for (const svg of [mushroom, soda, shield, reset, pizza]) {
      expect(svg).toContain("<svg");
      expect(svg).toContain("</svg>");
    }
    expect(new Set([mushroom, soda, shield, reset, pizza]).size).toBe(5);
    expect(getHealSvg("unknown")).toBe(pizza);
  });
});
