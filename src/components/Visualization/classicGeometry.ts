import type { BufferGeometry } from "three";
import { MathUtils, Vector3 } from "three";
import type { Species } from "./fishSpecies";

type Variant = Exclude<Species, "clownfish">;

// The rig faces +Z. Shape the torso separately from the tail so the narrow
// tail joint stays on its pivot. Keep the eyes and cheeks together.
const profiles = {
  blueTang:      { tile: [0, 0], width: 0.87, height: 0.91, snout: 0,    tail: 1.12, fork: 0.72 },
  yellowTang:    { tile: [1, 0], width: 0.72, height: 1.18, snout: 1.32, tail: 0.96, fork: 0.38 },
  butterflyfish: { tile: [0, 1], width: 0.78, height: 1.1,  snout: 0.62, tail: 0.83, fork: 0 },
  royalGramma:   { tile: [1, 1], width: 0.81, height: 0.64, snout: 0,    tail: 0.76, fork: 0 },
  pufferfish:    { tile: [2, 0], width: 2.05, height: 1.06, snout: 0,    tail: 0.62, fork: 0 },
  angelfish:     { tile: [2, 1], width: 0.68, height: 1.12, snout: 0.4,  tail: 1.04, fork: 0.38 },
  lionfish:      { tile: [0, 2], width: 1.04, height: 0.92, snout: 0.66, tail: 0.96, fork: 0 },
  parrotfish:    { tile: [1, 2], width: 1.18, height: 0.84, snout: 0.64, tail: 1.05, fork: 0.9 },
  firefish:      { tile: [2, 2], width: 0.65, height: 0.5,  snout: 0.44, tail: 0.63, fork: 0.4 },
};

// Swatch centers in the first row of the 60 by 48 atlas.
function borderColor(kind: Variant, y: number, z: number) {
  if (z > 5) return 5; // Mouth
  switch (kind) {
    case "yellowTang":
    case "pufferfish": return 7;
    case "royalGramma": return z < -7 ? 7 : 5;
    case "lionfish": return 9;
    case "parrotfish": return 11;
    case "firefish": return y > 4 && z > -3 ? 15 : 13;
    default: return 5;
  }
}

export function buildClassicGeometry(source: BufferGeometry, kind: Variant) {
  const mesh = source.clone();
  const pos = mesh.getAttribute("position");
  const uv = mesh.getAttribute("uv");
  const { tile, width, height, snout, tail, fork } = profiles[kind];
  const body: number[] = [];
  const fins: number[] = [];
  const index = mesh.getIndex()!;
  const paddles = kind === "pufferfish" ? new Set<number>() : undefined;

  // Only the paired fins extend beyond the cheek at |x| = 2.18. Group the
  // inner faces for tinting without baking an endpoint color into the mesh.
  for (let i = 0; i < index.count; i += 3) {
    const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const sideFin = face.some(p => Math.abs(pos.getX(p)) > 2.2);
    if (paddles && sideFin) face.forEach(p => paddles.add(p));
    const accent = sideFin && !isBorder(uv.getX(face[0]), uv.getY(face[0]));
    (accent ? fins : body).push(...face);
  }
  mesh.setIndex([...body, ...fins]);
  mesh.addGroup(0, body.length, 0);
  mesh.addGroup(body.length, fins.length, 1);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const u = uv.getX(i), v = uv.getY(i);
    // The GLB uses a 32px swatch palette. Preserve its modeled facial
    // details, and project the new markings from both sides in bind pose.
    const eye = u > 0.9 && v > 0.9;
    const glint = u > 0.9 && u < 0.94;
    if (eye || glint) uv.setXY(i, (glint ? 3 : 1) / 60, 47 / 48);
    else if (kind === "lionfish" && isBorder(u, v) && Math.abs(x) > 2.2) {
      // Project the fan tips separately into the bottom corner of the tile.
      uv.setXY(i, (14.8 + (Math.abs(x) - 1.7) * 1.5) / 60, (3 + y * 0.9) / 48);
    } else if (isBorder(u, v) && !(kind === "lionfish" && y > 3 && z > -7)) {
      uv.setXY(i, borderColor(kind, y, z) / 60, 47 / 48);
    } else {
      uv.setXY(i, (tile[0] * 20 + 8 - z) / 60, 1 - (tile[1] * 16 + 8 - y) / 48);
    }

    const tailWeight = MathUtils.smoothstep(-z, 5.5, 8);
    const nose = MathUtils.smoothstep(z, 5, 6.4) * snout;
    const notch = MathUtils.smoothstep(-z, 8.4, 9.5) * Math.max(0, 1 - Math.abs(y - 0.2) / 2);
    const depth = MathUtils.lerp(height, tail, tailWeight);
    let across = x * width;
    let up = y * depth - nose * 0.38;
    let forward = z + nose + notch * fork;
    if (kind === "yellowTang") {
      const sail = MathUtils.smoothstep(y, 2, 6);
      up += sail * 0.52;
      forward -= sail;
    } else if (kind === "pufferfish") {
      // Round out the trunk, leaving only tiny paddles on either side.
      const paddle = Math.max(0, Math.abs(x) - 2.18);
      across -= Math.sign(x) * paddle * 1.61;
      up *= 1 - MathUtils.smoothstep(paddle, 0, 1.3) * 0.42;
      up -= Math.max(y - 4.7, 0) * 0.46;
      up += Math.max(-y - 4.1, 0) * 0.85;
      forward *= 1 - 0.16 * (1 - tailWeight);
    } else if (kind === "angelfish") {
      // Pointed dorsal and anal fins, with a long trailing pelvic fin.
      const dorsal = MathUtils.smoothstep(y, 4, 6) * Math.max(0, 1 - Math.abs(z + 2.4) / 3);
      const anal = MathUtils.smoothstep(-y, 3.1, 4.5) * Math.max(0, 1 - Math.abs(z + 2.2) / 3);
      const pelvic = MathUtils.smoothstep(-y, 4.5, 5.7);
      up += dorsal * 2.8 - anal * 2.9 - pelvic * 2.2;
      forward -= dorsal * 2.4 + anal * 3.2 + pelvic * 2.2;
    } else if (kind === "lionfish") {
      const fan = Math.max(0, Math.abs(x) - 2.2);
      across += Math.sign(x) * fan * 0.44;
      up += y * fan * 0.36 + MathUtils.smoothstep(y, 4.3, 6) * 2.7;
      forward -= fan * 1.05;
    } else if (kind === "parrotfish") {
      forward += MathUtils.smoothstep(z, 5.3, 6.3) * (y > -0.6 ? 0.28 : -0.1);
    } else if (kind === "firefish") {
      if (eye || glint) up += (y - 1.1) * 0.43; // Keep both eyes round.
      // Stretch the leading pair of dorsal vertices into a narrow pennant.
      const pennant = y > 5.5 && z > -1 ? 1 : 0;
      up += pennant * 4.5;
      forward -= pennant * 1.2;
    }
    pos.setXYZ(i, across, up, forward);
  }

  mesh.computeVertexNormals();
  if (paddles) addInflationTarget(mesh, source, paddles);
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  return mesh;
}

// Keep the same animation rig and atlas at every stage of inflation. Only the
// trunk balloons out. Move the little fins to the new surface at their old size.
function addInflationTarget(mesh: BufferGeometry, source: BufferGeometry, paddles: Set<number>) {
  const target = source.clone();
  const pos = target.getAttribute("position");
  const uv = target.getAttribute("uv");
  const point = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (paddles.has(i)) {
      point.set(Math.sign(x) * (9.6 + Math.abs(x) * 0.78), y - 1.8, z + 1.3);
    } else if (z < -7) {
      point.set(x, y, z - 5.1);
    } else {
      // Normalize the original rig's elliptical cross section, keeping a
      // little relief on the modeled eyes, lips and dorsal fin.
      point.set(x / 2.12, (y - 0.5) / 4.83, z / 6.35);
      const eye = uv.getX(i) > 0.9 && (uv.getY(i) > 0.9 || uv.getX(i) < 0.94);
      const relief = eye ? (point.length() - 0.88) * 6 : (point.length() - 1) * 2;
      point.setLength(11.8 + relief);
      // Bury the thin fin roots inside the swollen belly and back.
      const finRoot = Math.abs(x) > 0.1 && Math.abs(x) < 0.3 && z < 3.2 && Math.abs(y) > 1.8;
      if (finRoot || y < -4.3 || y > 5.4) point.multiplyScalar(0.88);
    }
    pos.setXYZ(i, point.x, point.y, point.z);
  }
  target.computeVertexNormals();
  mesh.morphAttributes.position = [pos];
  mesh.morphAttributes.normal = [target.getAttribute("normal")];
}

function isBorder(u: number, v: number) {
  return Math.floor(u * 32) === 21 && Math.floor(v * 32) === 29;
}
