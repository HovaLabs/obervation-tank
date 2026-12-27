import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { buildClassicCoral } from "./classicCoral";
import { buildClassicGeometry } from "./classicGeometry";
import { species } from "./fishSpecies";

describe("Classic fish", () => {
  let source;
  const variants = species.filter(kind => kind !== "clownfish");

  beforeAll(async () => {
    // Load the real rig without asking jsdom to decode its embedded image.
    const bytes = readFileSync("public/assets/clownFish.glb");
    const loader = new GLTFLoader().register(() => ({
      name: "skipTextures",
      loadTexture: async () => null,
    }));
    const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, "");
    source = scene.getObjectByName("Object_7").geometry;
  });

  it.each(variants)("keeps the %s rig intact and separates the fin accents", kind => {
    const original = source.clone();
    const mesh = buildClassicGeometry(source, kind);
    for (const key of ["position", "normal", "uv", "skinIndex", "skinWeight"]) {
      const attr = mesh.getAttribute(key);
      expect(attr.array.every(Number.isFinite)).toBe(true);
      expect(source.getAttribute(key).array).toEqual(original.getAttribute(key).array);
    }
    for (const key of ["skinIndex", "skinWeight"]) {
      expect(mesh.getAttribute(key).array).toEqual(source.getAttribute(key).array);
    }
    expect(mesh.groups.map(group => group.materialIndex)).toEqual([0, 1]);
    const [body, fins] = mesh.groups;
    expect(fins.start).toBe(body.count);
    expect(fins.count).toBeGreaterThan(0);
    expect(body.count + fins.count).toBe(original.index.count);
    const triangles = geometry => {
      const faces = [];
      for (let i = 0; i < geometry.index.count; i += 3) {
        faces.push(geometry.index.array.slice(i, i + 3).join(","));
      }
      return faces.sort();
    };
    expect(triangles(mesh)).toEqual(triangles(original));
    expect(mesh.attributes.uv.array.every(n => n >= 0 && n <= 1)).toBe(true);
    mesh.dispose();
    original.dispose();
  });

  it("inflates the Classic pufferfish without moving the shared resting mesh", () => {
    const mesh = buildClassicGeometry(source, "pufferfish");
    const rest = mesh.getAttribute("position");
    const [inflated] = mesh.morphAttributes.position;
    for (const target of [inflated, ...mesh.morphAttributes.normal]) {
      expect(target.count).toBe(rest.count);
      expect(target.array.every(Number.isFinite)).toBe(true);
    }
    function height(attr) {
      const ys = Array.from({ length: attr.count }, (_, i) => attr.getY(i));
      return Math.max(...ys) - Math.min(...ys);
    }
    expect(height(inflated)).toBeGreaterThan(height(rest) * 2);
    expect(source.morphAttributes.position).toBeUndefined();
    mesh.dispose();
  });

  it("gives every species a distinct silhouette", () => {
    const shapes = [source, ...variants.map(kind => buildClassicGeometry(source, kind))];
    const sizes = shapes.map(mesh => {
      mesh.computeBoundingBox();
      const { min, max } = mesh.boundingBox;
      return [max.x - min.x, max.y - min.y, max.z - min.z].join();
    });
    expect(new Set(sizes).size).toBe(species.length);
    shapes.slice(1).forEach(mesh => mesh.dispose());
  });
});

it("keeps Classic coral inside the tank and below the lowest fish", () => {
  const reef = buildClassicCoral();
  reef.computeBoundingBox();
  const { min, max } = reef.boundingBox;
  expect(min.y).toBe(0);
  expect(max.y).toBeLessThan(4.2);
  expect(Math.max(-min.x, max.x)).toBeLessThan(15);
  expect(Math.max(-min.z, max.z)).toBeLessThan(10);
  const positions = reef.getAttribute("position");
  expect(reef.getAttribute("color").count).toBe(positions.count);
  expect(reef.index.array.every(i => i < positions.count)).toBe(true);
  for (const attr of Object.values(reef.attributes)) {
    expect(attr.array.every(Number.isFinite)).toBe(true);
  }
  reef.dispose();
});

it("extends both Classic reefs from the rear to the foreground, leaving a clear channel", () => {
  const reef = buildClassicCoral();
  const points = reef.getAttribute("position");
  const flanks = [new Set(), new Set()];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    if (Math.abs(x) < 3) throw new Error("Coral extends into the center channel");
    if (points.getY(i) < 1) continue;
    const side = flanks[x < 0 ? 0 : 1];
    if (z < -6) side.add("rear");
    if (z > 3) side.add("front");
    if (Math.abs(x) < 5) side.add("inner ledge");
  }
  for (const side of flanks) expect(side).toEqual(new Set(["rear", "front", "inner ledge"]));
  reef.dispose();
});
