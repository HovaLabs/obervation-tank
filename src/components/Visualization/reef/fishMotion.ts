import { MathUtils, Vector3 } from "three";
import { assignRandomSpecies, seedFor, type Species } from "../fishSpecies";

const TAU = Math.PI * 2;

const profiles: Record<Species, { speed: number; size: number }> = {
  clownfish:     { speed: 1.18, size: 0.96 },
  blueTang:      { speed: 1.80, size: 0.96 },
  yellowTang:    { speed: 1.56, size: 0.96 },
  butterflyfish: { speed: 1.33, size: 0.96 },
  royalGramma:   { speed: 1.45, size: 0.92 },
  pufferfish:    { speed: 0.94, size: 0.95 },
  angelfish:     { speed: 1.24, size: 0.96 },
  lionfish:      { speed: 0.85, size: 1.02 },
  parrotfish:    { speed: 1.49, size: 1.05 },
  firefish:      { speed: 1.72, size: 0.88 },
};

// Travel in broad, gently undulating loops across the clear water in front of
// the reef. The two sides of each loop pass the viewer at different depths.
export function createSwimmer(id: string, index: number, kind = assignRandomSpecies(id)) {
  let seed = seedFor(id);
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const profile = profiles[kind];
  const width = 6.5 + 5 * random();
  const depth = 2.5 + 1.6 * random();
  const swimmer = {
    width, depth, index,
    centerX: (12.4 - width) * (2 * random() - 1),
    centerZ: 2.75 + (4.7 - depth) * (2 * random() - 1),
    centerY: -4.2 + 9.4 * ((random() + index * 0.618) % 1),
    speed: profile.speed * (0.9 + random() * 0.25),
    size: profile.size + random() * 0.13,
    direction: random() > 0.5 ? 1 : -1,
    path: ((index * 0.618 + 0.24 * random() - 0.12) % 1) * TAU,
    time: random() * TAU,
    beat: random() * TAU,
    stroke: random() * TAU,
    effort: 0.75,
    position: new Vector3(),
    dodgeY: 0, dodgeZ: 0,
    floating: false, driftX: 0,
    yaw: 0, pitch: 0, roll: 0,
  };
  followPath(swimmer, 0, true);
  return swimmer;
}

export type Swimmer = ReturnType<typeof createSwimmer>;

// Favor moving over or under a neighbor to keep both endpoint fish visible
// from the front camera. Smooth the offset independently of the normal path.
function separate(s: Swimmer, school: Set<Swimmer>, dt: number) {
  let rise = 0, depth = 0;
  for (const other of school) {
    if (other === s) continue;
    const dx = (s.position.x - other.position.x) / 4.8;
    if (Math.abs(dx) >= 1) continue;
    const dy = (s.position.y - other.position.y) / 2.8;
    const dz = (s.position.z - other.position.z) / 4;
    const distance = Math.hypot(dx, dy, dz);
    if (distance >= 1) continue;
    const side = s.index < other.index ? -1 : 1;
    rise += (Math.sign(dy) || side) * (1 - distance) * 2.9;
    depth += (Math.sign(dz) || side) * (1 - distance) * 1.65;
  }
  s.dodgeY = MathUtils.damp(s.dodgeY, MathUtils.clamp(rise, -2, 2), 3, dt);
  s.dodgeZ = MathUtils.damp(s.dodgeZ, MathUtils.clamp(depth, -1.5, 1.5), 3, dt);
}

function followPath(s: Swimmer, dt: number, initial = false, burst = 0) {
  const pace = 0.8 + 0.26 * Math.sin(s.time * 1.7) + 0.15 * Math.cos(s.time * 2.9);
  const distance = Math.hypot(s.width * Math.cos(s.path), s.depth * Math.sin(s.path));
  const angularSpeed = s.direction * s.speed * pace / distance;
  s.path += dt * (angularSpeed + s.direction * 6.5 * burst / distance);
  s.driftX = MathUtils.damp(s.driftX, 0, 0.75, dt);
  const x = MathUtils.clamp(s.centerX + s.width * Math.sin(s.path) + s.driftX, -12.4, 12.4);
  const z = MathUtils.clamp(s.centerZ + s.depth * Math.cos(s.path) + s.dodgeZ, -1.99, 7.49);
  // Rise gently before reaching the two rock shelves.
  const floor = -5.45 + 3.5 * MathUtils.smoothstep(Math.abs(x), 4, 8);
  const y = MathUtils.clamp(s.centerY + 0.85 * Math.sin(s.time * 0.6) + 0.4 * Math.sin(s.path) + s.dodgeY, floor, 6.95);
  const dx = s.width * Math.cos(s.path) * angularSpeed;
  const dz = -s.depth * Math.sin(s.path) * angularSpeed;
  s.yaw = Math.atan2(dz, -dx);
  s.pitch = MathUtils.damp(s.pitch, MathUtils.clamp((s.position.y - y) * 1.9, -0.38, 0.38), 4, dt);
  s.roll = MathUtils.damp(s.roll, angularSpeed * 0.38, 4, dt);
  s.position.set(x, initial ? y : Math.max(floor, MathUtils.damp(s.position.y, y, 3, dt)), z);
  s.effort = MathUtils.damp(s.effort, Math.max(0.18, pace - 0.2) + 0.6 * burst, 5, dt);
}

// Pose is continuous when a check fails or recovers. Leave the path frozen
// during the roll so the fish returns to the same location when it rights.
export function advanceSwimmer(s: Swimmer, delta: number, hasError: boolean, preview = false, school?: Set<Swimmer>, burst = 0) {
  const dt = Math.min(delta, 0.1);
  s.time += dt;
  s.floating = hasError;
  if (preview) {
    s.position.set(0, 0, 0);
    s.yaw = 0.24 + 0.045 * Math.sin(s.time * 0.8);
    s.pitch = 0;
    s.roll = hasError ? Math.PI : 0;
    s.effort = hasError ? 0 : 0.44;
  } else if (hasError || s.roll > 0.45) {
    s.roll = MathUtils.damp(s.roll, hasError ? Math.PI : 0, 2.8, dt);
    s.pitch = MathUtils.damp(s.pitch, 0, 3, dt);
    s.effort = MathUtils.damp(s.effort, hasError ? 0 : 0.5, 5, dt);
    if (hasError) {
      s.position.y = MathUtils.damp(s.position.y, 8 + 0.1 * Math.sin(s.time * 1.4), 1, dt);
      s.yaw += 0.045 * Math.sin(s.time * 0.7) * dt;
      // When two failed fish surface together, drift sideways until their
      // silhouettes are distinct. Ease that drift away on recovery.
      if (school) {
        let push = 0;
        for (const other of school) {
          if (other === s || !other.floating) continue;
          const dx = s.position.x - other.position.x;
          const side = Math.sign(dx) || (s.index < other.index ? -1 : 1);
          push += side * Math.max(0, 4.15 - Math.abs(dx));
        }
        const x = MathUtils.clamp(s.position.x + MathUtils.clamp(push, -1.4, 1.4) * dt, -12.4, 12.4);
        s.driftX += x - s.position.x;
        s.position.x = x;
      }
    }
  } else {
    if (school) separate(s, school, dt);
    followPath(s, dt, false, burst);
  }
  s.beat += dt * ((5 + 7 * s.effort) * s.speed + 14 * burst);
  s.stroke += dt * (4 + 4 * s.effort);
}
