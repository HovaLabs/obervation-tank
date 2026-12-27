import { describe, expect, it } from "vitest";
import { clickFish, fishReaction } from "./fishInteraction";
import { species } from "./fishSpecies";

describe("fish interactions", () => {
  it("puffs up quickly, then gradually deflates for a full minute", () => {
    const click = clickFish(undefined, 20);
    const at = (seconds: number) => fishReaction("pufferfish", click, 20 + seconds);
    expect(at(0)).toEqual({ puff: 0, shimmy: 0, burst: 0 });
    expect(at(0.1).puff).toBeGreaterThan(0.5);
    expect(at(0.35).puff).toBeCloseTo(1);
    for (const seconds of [1, 15, 30, 45, 59]) {
      const { puff, shimmy, burst } = at(0.35 + seconds);
      expect(puff).toBeCloseTo(1 - seconds / 60);
      expect(shimmy).toBe(0);
      expect(burst).toBe(0);
    }
    expect(at(60.35).puff).toBeCloseTo(0);
    expect(at(120).puff).toBe(0);
  });

  it("re-inflates from the current size and keeps toggling the endpoint URL", () => {
    const first = clickFish(undefined, 0);
    const second = clickFish(first, 30.35);
    expect(first.showLabel).toBe(true);
    expect(second.showLabel).toBe(false);
    expect(fishReaction("pufferfish", second, 30.35).puff).toBeCloseTo(0.5);
    expect(fishReaction("pufferfish", second, 30.7).puff).toBeCloseTo(1);
    expect(fishReaction("pufferfish", second, 60.7).puff).toBeCloseTo(0.5);
    expect(fishReaction("pufferfish", undefined, 30.7).puff).toBe(0);
  });

  it.each(species.filter(kind => kind !== "pufferfish"))("makes a %s shimmy and dart without puffing", kind => {
    const click = clickFish(undefined, 10);
    const at = (seconds: number) => fishReaction(kind, click, 10 + seconds);
    expect(at(0.06).shimmy).toBeGreaterThan(0);
    expect(at(0.2).shimmy).toBeLessThan(0);
    expect(at(0.3).burst).toBeGreaterThan(0.9);
    expect(at(0.3).puff).toBe(0);
    expect(at(1)).toEqual({ puff: 0, shimmy: 0, burst: 0 });
  });
});
