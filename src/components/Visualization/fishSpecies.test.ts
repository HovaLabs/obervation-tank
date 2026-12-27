import { describe, expect, it } from "vitest";
import { assignRandomSpecies, species, speciesFor } from "./fishSpecies";

describe("speciesFor", () => {
  it("selects a stable species by endpoint ID, independent of list order", () => {
    const ids = Array.from({ length: 100 }, (_, n) => `1750251182000-${n}`);
    const kinds = ids.map(assignRandomSpecies);
    expect(new Set(kinds)).toEqual(new Set(species));
    expect(ids.reverse().map(assignRandomSpecies)).toEqual(kinds.reverse());
  });

  it.each(species)("uses an explicit %s instead of the automatic choice", kind => {
    expect(speciesFor("1766700000001", kind)).toBe(kind);
    expect(speciesFor("1766700000007", kind, "pufferfish")).toBe(kind);
    expect(speciesFor("1766700000007", "random", kind)).toBe(kind);
  });

  it.each([
    ["1766700000001", "clownfish"],
    ["1766700000007", "blueTang"],
    ["1766700000010", "yellowTang"],
    ["1766700000011", "butterflyfish"],
    ["1766700000015", "royalGramma"],
    ["1766700000019", "clownfish"],
  ])("keeps demo endpoint %s assigned to %s", (id, expected) => {
    expect(speciesFor(id)).toBe(expected);
    expect(speciesFor(id, "random")).toBe(expected);
  });
});
