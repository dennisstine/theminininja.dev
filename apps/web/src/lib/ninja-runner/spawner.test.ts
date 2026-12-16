import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type HeightTier,
  ITEM_HEIGHT_TIERS,
  pickTierY,
  pickWeighted,
} from "./spawner";

describe("ninja-runner spawner", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defines ordered height tiers", () => {
    expect(ITEM_HEIGHT_TIERS.low.min).toBeLessThan(ITEM_HEIGHT_TIERS.low.max);
    expect(ITEM_HEIGHT_TIERS.mid.min).toBeLessThan(ITEM_HEIGHT_TIERS.mid.max);
    expect(ITEM_HEIGHT_TIERS.high.min).toBeLessThan(ITEM_HEIGHT_TIERS.high.max);
    expect(ITEM_HEIGHT_TIERS.low.max).toBeLessThan(ITEM_HEIGHT_TIERS.mid.min);
    expect(ITEM_HEIGHT_TIERS.mid.max).toBeLessThan(ITEM_HEIGHT_TIERS.high.min);
  });

  describe("pickWeighted", () => {
    it("selects entries according to cumulative weight", () => {
      const entries: Array<[string, number]> = [
        ["common", 70],
        ["uncommon", 20],
        ["rare", 10],
      ];

      vi.spyOn(Math, "random").mockReturnValue(0);
      expect(pickWeighted(entries)).toBe("common");

      vi.spyOn(Math, "random").mockReturnValue(0.69);
      expect(pickWeighted(entries)).toBe("common");

      vi.spyOn(Math, "random").mockReturnValue(0.75);
      expect(pickWeighted(entries)).toBe("uncommon");

      vi.spyOn(Math, "random").mockReturnValue(0.95);
      expect(pickWeighted(entries)).toBe("rare");
    });

    it("falls back to the first entry if roll never reaches <= 0", () => {
      vi.spyOn(Math, "random").mockReturnValue(0.5);
      expect(
        pickWeighted([
          ["fallback", -2],
          ["other", 1],
        ]),
      ).toBe("fallback");
    });
  });

  describe("pickTierY", () => {
    it("always picks within the high tier when rare is true", () => {
      const { min, max } = ITEM_HEIGHT_TIERS.high;

      vi.spyOn(Math, "random").mockReturnValue(0);
      expect(pickTierY(true)).toBe(min);

      vi.spyOn(Math, "random").mockReturnValue(1);
      expect(pickTierY(true)).toBe(max);

      vi.spyOn(Math, "random").mockReturnValue(0.5);
      expect(pickTierY(true)).toBe(min + Math.round(0.5 * (max - min)));
    });

    it("selects from low, mid, or high tiers when rare is false", () => {
      // First Math.random() selects the tier via pickWeighted (total = 100: low 0..34, mid 34..68, high 68..100)
      // Second Math.random() picks the offset within that tier
      vi.spyOn(Math, "random").mockReturnValueOnce(0.1).mockReturnValueOnce(0);
      expect(pickTierY(false)).toBe(ITEM_HEIGHT_TIERS.low.min);

      vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValueOnce(1);
      expect(pickTierY(false)).toBe(ITEM_HEIGHT_TIERS.mid.max);

      vi.spyOn(Math, "random")
        .mockReturnValueOnce(0.8)
        .mockReturnValueOnce(0.5);
      const highTier: HeightTier = ITEM_HEIGHT_TIERS.high;
      expect(pickTierY(false)).toBe(
        highTier.min + Math.round(0.5 * (highTier.max - highTier.min)),
      );
    });
  });
});
