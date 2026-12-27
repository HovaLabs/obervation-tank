import { describe, expect, it } from "vitest";
import { clickFish, fishReaction } from "../fishInteraction";
import { species } from "../fishSpecies";
import { buildFishGeometry } from "./fishGeometry";
import { advanceSwimmer, createSwimmer } from "./fishMotion";

describe("reef fish", () => {
  it.each(species)("builds finite, indexed %s meshes at both detail levels", kind => {
    const high = buildFishGeometry(kind, false);
    const low = buildFishGeometry(kind, true);
    for (const part of ["body", "fins"] as const) {
      expect(low[part].index!.count).toBeLessThan(high[part].index!.count);
      for (const mesh of [low[part], high[part]]) {
        const count = mesh.getAttribute("position").count;
        expect(mesh.index!.array.every(i => i < count)).toBe(true);
        for (const attr of Object.values(mesh.attributes)) {
          expect(attr.count).toBe(count);
          expect(attr.array.every(Number.isFinite)).toBe(true);
        }
        mesh.dispose();
      }
    }
  });

  it.each([true, false])("inflates the pufferfish and its fins at lowDetail=%s", lowDetail => {
    const { body, fins } = buildFishGeometry("pufferfish", lowDetail);
    for (const mesh of [body, fins]) {
      for (const key of ["position", "normal"] as const) {
        const [target] = mesh.morphAttributes[key]!;
        expect(target.count).toBe(mesh.getAttribute(key).count);
        expect(target.array.every(Number.isFinite)).toBe(true);
      }
    }
    const rest = body.getAttribute("position");
    const [inflated] = body.morphAttributes.position!;
    const heights = [rest, inflated].map(attr => {
      const ys = Array.from({ length: attr.count }, (_, i) => attr.getY(i));
      return Math.max(...ys) - Math.min(...ys);
    });
    expect(heights[1]).toBeGreaterThan(2 * heights[0]);
    body.dispose();
    fins.dispose();
  });

  it("darts along the usual path when clicked, leaving the other swimmers alone", () => {
    const resting = createSwimmer("same-id", 0, "parrotfish");
    const clicked = createSwimmer("same-id", 0, "parrotfish");
    const interaction = clickFish(undefined, 0);
    for (let i = 0; i < 60; i++) {
      const { burst } = fishReaction("parrotfish", interaction, i / 60);
      advanceSwimmer(resting, 1 / 60, false);
      advanceSwimmer(clicked, 1 / 60, false, false, undefined, burst);
    }
    expect(clicked.position.distanceTo(resting.position)).toBeGreaterThan(2);
    expect(clicked.beat).toBeGreaterThan(resting.beat);
    expect(clicked.speed).toBe(resting.speed);
  });

  it("uses the selected species for swimming speed and size", () => {
    const tang = createSwimmer("same-id", 0, "blueTang");
    const gramma = createSwimmer("same-id", 0, "royalGramma");
    expect(tang.speed).toBeGreaterThan(gramma.speed);
    expect(tang.size).toBeGreaterThan(gramma.size);
  });

  it("stays above both rock shelves and inside the water over repeated laps", () => {
    for (let i = 0; i < 20; i++) {
      const fish = createSwimmer(String(i), i, species[i % species.length]);
      let minClearance = Infinity;
      for (let frame = 0; frame < 3600; frame++) {
        advanceSwimmer(fish, 1 / 30, false);
        const { x, y, z } = fish.position;
        minClearance = Math.min(minClearance, 12.5 - Math.abs(x), z + 2, 7.5 - z,
          7 - y, y + (Math.abs(x) > 8 ? 2 : 5.5));
      }
      expect(minClearance).toBeGreaterThan(0);
    }
  });

  it("steers neighboring fish apart before returning to the usual route", () => {
    const a = createSwimmer("school", 0);
    const b = { ...a, index: 1, position: a.position.clone() };
    const school = new Set([a, b]);
    for (let i = 0; i < 60; i++) {
      for (const fish of school) advanceSwimmer(fish, 1 / 60, false, false, school);
    }
    expect(a.position.distanceTo(b.position)).toBeGreaterThan(1);
    school.delete(b);
    for (let i = 0; i < 180; i++) advanceSwimmer(a, 1 / 60, false, false, school);
    expect(a.dodgeY).toBeCloseTo(0);
    expect(a.dodgeZ).toBeCloseTo(0);
  });

  it("swims at a comparable speed on slower displays", () => {
    const a = createSwimmer("reef", 1);
    const b = createSwimmer("reef", 1);
    for (let i = 0; i < 300; i++) advanceSwimmer(a, 1 / 30, false);
    for (let i = 0; i < 1200; i++) advanceSwimmer(b, 1 / 120, false);
    expect(a.position.distanceTo(b.position)).toBeLessThan(0.1);
  });

  it("floats a failed fish belly-up, rights it and then returns it to its route", () => {
    const fish = createSwimmer("reef", 0);
    const { x, z } = fish.position;
    for (let i = 0; i < 480; i++) advanceSwimmer(fish, 1 / 60, true);
    expect(fish.position.x).toBe(x);
    expect(fish.position.z).toBe(z);
    expect(fish.position.y).toBeGreaterThan(7.8);
    expect(fish.roll).toBeCloseTo(Math.PI);
    expect(fish.effort).toBeCloseTo(0);
    const floating = fish.position.clone();
    for (let i = 0; i < 30; i++) advanceSwimmer(fish, 1 / 60, false);
    expect(fish.position).toEqual(floating);
    expect(fish.roll).toBeLessThan(1);
    for (let i = 0; i < 240; i++) advanceSwimmer(fish, 1 / 60, false);
    expect(fish.position.y).toBeLessThan(7);
    expect(fish.position.x).not.toBe(x);
    expect(fish.effort).toBeGreaterThan(0);
  });

  it("allows neighboring failures to drift apart at the surface without jumping on recovery", () => {
    const a = createSwimmer("school", 0);
    const b = { ...a, index: 1, position: a.position.clone() };
    const school = new Set([a, b]);
    for (let i = 0; i < 300; i++) {
      for (const fish of school) advanceSwimmer(fish, 1 / 60, true, false, school);
    }
    expect(Math.abs(a.position.x - b.position.x)).toBeGreaterThan(4);
    for (let i = 0; i < 600; i++) {
      const previous = a.position.x;
      advanceSwimmer(a, 1 / 60, false, false, school);
      expect(Math.abs(a.position.x - previous)).toBeLessThan(0.1);
    }
    expect(a.driftX).toBeCloseTo(0);
  });

  it("keeps healthy and failed previews centered", () => {
    const fish = createSwimmer("preview", 0);
    advanceSwimmer(fish, 1 / 60, true, true);
    expect(fish.roll).toBe(Math.PI);
    expect(fish.position.length()).toBe(0);
    advanceSwimmer(fish, 1 / 60, false, true);
    expect(fish.roll).toBe(0);
    expect(fish.position.length()).toBe(0);
  });
});
