import {
  BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry,
  InstancedMesh, MathUtils, MeshStandardMaterial, Object3D, Quaternion, Vector3,
} from "three";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const tau = Math.PI * 2;
const noise = new ImprovedNoise();
const up = new Vector3(0, 1, 0);

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Build one indexed draw per material, including the many individual coral polyps.
class Surface {
  private positions: number[] = [];
  private colors: number[] = [];
  private sway: number[] = [];
  private indices: number[] = [];

  vertex(p: Vector3, c: Color, flex = 0) {
    this.positions.push(p.x, p.y, p.z);
    this.colors.push(c.r, c.g, c.b);
    return this.sway.push(flex) - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.indices.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, d, b, c, d);
  }

  // Sweep each curved stem with a transported frame so the rings don't twist.
  stem(path: Vector3[], radii: number[], colors: Color[], sides: number, flex = 0) {
    const across = new Vector3(0, 0, 1);
    const last = path.length - 1;
    for (let i = 0; i <= last; i++) {
      const axis = path[Math.min(i + 1, last)].clone().sub(path[Math.max(0, i - 1)]).normalize();
      const right = axis.clone().cross(across).normalize();
      across.crossVectors(right, axis);
      const offset = this.sway.length;
      for (let j = 0; j < sides; j++) {
        const a = j * tau / sides;
        const p = path[i].clone().addScaledVector(right, Math.cos(a) * radii[i])
          .addScaledVector(across, Math.sin(a) * radii[i]);
        this.vertex(p, colors[i], flex * (i / last) ** 2);
        const k = offset + j, next = offset + (j + 1) % sides;
        if (i) this.quad(k - sides, k, next, next - sides);
      }
    }
  }

  geometry() {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("sway", new Float32BufferAttribute(this.sway, 1));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return geo;
  }
}

const sandHeight = (x: number, z: number) => -9
  + noise.noise(x * .28, z * .4, 1) * .22
  + noise.noise(x * 1.1, z * 1.5, 4) * .06
  + .003 * x * x;

// The open channel between the two bommies is the fish's swimming volume.
// Each row gives the footprint, crown height, growth habit, pigment and size.
type Habit = "antlers" | "plate" | "anemone" | "fan" | "brain" | "bare";
type Colony = [number, number, number, number, number, Habit, string, number];
const colonies: Colony[] = [
  [-11.4, -6.1, 3.2, 2.8, -.9, "antlers", "#b98d4a", 2.7],
  [-8.4, -5.6, 2.7, 2.3, -3, "plate", "#74834c", 2.1],
  [-12.6, -3.1, 2, 2.5, -4.1, "bare", "#8a6a50", 1],
  [-10.2, -1.7, 2.7, 2.3, -5.1, "antlers", "#8a6fc0", 2],
  [-6.4, -4.9, 2.7, 2.1, -6, "brain", "#7d9a3f", 1.25],
  [-4.6, -6.8, 2.2, 1.5, -6.4, "fan", "#a83a6c", 3.2],
  [-8.3, .8, 2.2, 2.1, -6.6, "anemone", "#c08f6c", 1.5],
  [-12.3, 1.9, 2.3, 2.2, -6.5, "plate", "#b0683a", 1.7],
  [-10.9, 4.3, 1.7, 1.2, -8, "brain", "#8f7a4c", .85],
  [-5.9, 1.9, 1.3, 1.2, -8.2, "bare", "#8f7a4c", 1],
  [4.6, -6.6, 2.6, 2, -7, "antlers", "#c97a86", 1.8],
  [7.6, -6.7, 2.8, 2.1, -4.9, "bare", "#b08045", 1],
  [10.9, -5.9, 3.1, 2.7, -2.9, "plate", "#85608a", 2.5],
  [12.7, -2.3, 1.9, 2.6, -5.1, "antlers", "#6f95c0", 1.9],
  [9, -2.7, 2.7, 2.2, -6, "brain", "#a8763f", 1.45],
  [11.2, 1, 2.6, 2, -6.4, "antlers", "#c2a045", 1.7],
  [7.9, 1.9, 1.5, 1.4, -8, "anemone", "#8fae5c", 1.05],
];

export function makeSand() {
  const sand = new Surface();
  const cols = 144, rows = 96;
  const sandColor = new Color("#c4ad86");
  const p = new Vector3();
  // Close the bed against the glass with a skirt. Its top ring repeats the edge
  // so that the vertical faces don't bend the normals of the sand above.
  const ring = (i: number, n: number) => i < 0 ? -1 - i : i > n ? i - n : 0;
  const stride = cols + 5;
  for (let j = -2; j <= rows + 2; j++) {
    for (let i = -2; i <= cols + 2; i++) {
      const x = 29.9 * (MathUtils.clamp(i / cols, 0, 1) - .5);
      const z = 19.9 * (MathUtils.clamp(j / rows, 0, 1) - .5);
      const skirt = Math.max(ring(i, cols), ring(j, rows));
      let shade = skirt ? .62 : 1;
      for (const [cx, cz, rx, rz] of colonies) {
        const d2 = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
        shade *= 1 - .7 * Math.exp(-d2);
      }
      shade *= .84 + .22 * noise.noise(.8 * x, 2, z);
      const k = sand.vertex(p.set(x, skirt > 1 ? -9.98 : sandHeight(x, z), z), sandColor.clone().multiplyScalar(shade));
      if (i > -2 && j > -2) sand.quad(k - stride - 1, k - 1, k, k - stride);
    }
  }
  return sand.geometry();
}

export function makePebbles() {
  const random = randomSequence(216);
  const colors = ["#8d8271", "#a8957f", "#b5ac99", "#c9bda5", "#d8ccb2", "#7d7468"];
  const pebbles = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshStandardMaterial({ roughness: .85 }), 520);
  const stone = new Object3D();
  for (let i = 0; i < pebbles.count; i++) {
    const x = (random() - .5) * 28.9, z = (random() - .5) * 19.1;
    const r = .025 + random() ** 5 * .17;
    stone.position.set(x, sandHeight(x, z) + r * .15, z);
    stone.scale.set(r, r * (.3 + random() * .5), r * (.5 + random() * .9));
    stone.rotation.set(.3 * random(), tau * random(), .3 * random());
    stone.updateMatrix();
    pebbles.setMatrixAt(i, stone.matrix);
    pebbles.setColorAt(i, new Color(colors[Math.floor(random() * colors.length)]));
  }
  return pebbles;
}

function radial(angle: number, radius: number, y: number) {
  return new Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle));
}

const fractal = (x: number, y: number, z: number) => noise.noise(x, y, z)
  + .5 * noise.noise(2.1 * x, 2.1 * y, 2.1 * z) + .25 * noise.noise(4.3 * x, 4.3 * y, 4.3 * z);

// Eroded limestone. Return displaced vertices on the lit front face, where the
// smaller colonies can sit flush against the stone at either level of detail.
function rock(reef: Surface, unit: BufferGeometry, colony: Colony) {
  const [x, z, rx, rz, crown] = colony;
  const ry = (crown - sandHeight(x, z) + .65) * .5;
  const points: Vector3[] = [];
  const p = new Vector3(), center = new Vector3(x, crown - ry, z);
  const shape = unit.getAttribute("position");
  const indices = unit.getIndex()!;
  const offset: number[] = [];
  for (let i = 0; i < shape.count; i++) {
    p.fromBufferAttribute(shape, i);
    const side = p.y;
    p.multiplyScalar(.74 + .26 * (p.x ** 4 + p.y ** 4 + p.z ** 4) ** -.25);
    p.set(p.x * rx, p.y * ry, p.z * rz).add(center);
    const mass = fractal(p.x * .42 + x, p.y * .55, p.z * .42);
    const shelf = fractal(p.x * .5, p.y * 1.5, p.z * .5 + x);
    // Creases where the ridged noise crosses zero read as cracks and overhangs.
    const crease = Math.exp(-Math.abs(fractal(p.x * .8, p.y * 1.1, p.z * .8)) * 9);
    const knobs = fractal(p.x * 2.3, p.y * 2.3, p.z * 2.3);
    const relief = .46 * mass + .15 * shelf + .075 * knobs - .13 * crease;
    p.sub(center).multiplyScalar(1 + relief * (1 - .85 * side * side)).add(center);
    p.x = Math.max(-14.7, Math.min(14.7, p.x));
    p.z = Math.max(-9.7, p.z);
    const shade = Math.max(.25, 1.05 + .28 * mass - .55 * crease);
    if (side > .1 && side < .75 && p.z > z + rz * .4 && Math.abs(p.x) < 13.2) points.push(p.clone());
    offset.push(reef.vertex(p, new Color(shade, shade, shade)));
  }
  for (let i = 0; i < indices.count; i += 3) {
    reef.triangle(offset[indices.getX(i)], offset[indices.getX(i + 1)], offset[indices.getX(i + 2)]);
  }
  return points;
}

function growCoral(reef: Surface, low: boolean, seed: number) {
  const random = randomSequence(seed);
  const sides = low ? 4 : 6;

  // Staghorn: upright, tapering branches with pale growing tips.
  function antlers(root: Vector3, h: number, pigment: Color) {
    function branch(start: Vector3, dir: Vector3, length: number, radius: number, depth: number) {
      const middle = start.clone().addScaledVector(dir, length * .5);
      middle.add(radial(random() * tau, .07 * length, 0));
      const end = start.clone().addScaledVector(dir, length);
      end.y += .06 * length;
      const level = MathUtils.clamp((end.y - root.y) / h, 0, 1);
      const tint = pigment.clone().multiplyScalar(.5 + .5 * level + .12 * random());
      const tip = depth ? tint : tint.clone().lerp(new Color("#efe6cf"), .55);
      const path = [start, middle, end], sizes = [radius, radius * .88, radius * .7];
      const shades = [tint.clone().multiplyScalar(.75), tint, tip];
      if (!depth) {
        path.push(end.clone().addScaledVector(dir, radius * .5));
        sizes.push(.02 * radius);
        shades.push(tip);
      }
      reef.stem(path, sizes, shades, sides);
      if (!depth) return;
      const count = depth === 1 && !low ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const turn = radial(tau * (i + random()) / count, .5 + random() * .45, .35 + random() * .4)
          .add(dir).normalize();
        branch(end.clone().lerp(middle, i ? random() * .9 : 0), turn,
          length * (.6 + .25 * random()), radius * .74, depth - 1);
      }
    }
    for (let i = 0; i < 12; i++) {
      const d = radial(tau * i * .618, .1 + .95 * i / 12, .75 + .4 * random()).normalize();
      branch(root, d, h * .4 * (.8 + random() * .35), h * .036, 2);
    }
  }

  // Gorgonian: a flat lattice of fine branches spread across the current.
  function fan(root: Vector3, h: number, pigment: Color) {
    const facing = random() * .5 - .25;
    function branch(start: Vector3, angle: number, length: number, radius: number, depth: number) {
      const at = (t: number, bend: number) => start.clone().add(new Vector3(
        Math.sin(angle + bend) * Math.cos(facing), Math.cos(angle + bend),
        Math.sin(angle + bend) * Math.sin(facing) + .12 * (random() - .5)).multiplyScalar(length * t));
      const middle = at(.5, .12 * (random() - .5)), end = at(1, 0);
      const tint = pigment.clone().multiplyScalar(.75 + .35 * random());
      reef.stem([start, middle, end], [radius, radius * .9, radius * .8], [tint, tint, tint], 4, .012);
      if (!depth) return;
      const spread = .2 + .2 * random();
      branch(end, angle * .94 - spread, length * (.78 + .16 * random()), radius * .8, depth - 1);
      branch(end, angle * .94 + spread, length * (.78 + .16 * random()), radius * .8, depth - 1);
      if (depth > 2) branch(middle, angle + (random() > .5 ? .62 : -.62), length * .7, radius * .66, depth - 2);
    }
    for (let i = -2; i <= 2; i++) branch(root, i * .36, h * .2, h * .013, low ? 4 : 6);
  }

  // Plating montipora: broad, thin whorls stepped around a short base.
  function plate(root: Vector3, r: number, color: Color) {
    const around = low ? 40 : 96, rings = low ? 6 : 12;
    const rim = color.clone().lerp(new Color("#e8dcc0"), .5);
    const phase = tau * random();
    for (let tier = 0; tier < 3; tier++) {
      const radius = r * (.78 - .17 * tier);
      const middle = root.clone().add(radial(phase + tier * 2.3, r * (.12 + .13 * tier), r * (.02 + .17 * tier)));
      for (let i = 0; i <= rings; i++) {
        const t = i / rings;
        const shade = color.clone().multiplyScalar(.55 + .4 * t + .04 * Math.sin(t * 34))
          .lerp(rim, MathUtils.smoothstep(t, .88, 1));
        for (let j = 0; j < around; j++) {
          const a = tau * j / around, cx = Math.cos(a), cz = Math.sin(a);
          const wave = noise.noise(cx * 1.5 + phase, tier * 5, cz * 1.5);
          const ruffle = noise.noise(cx * 4 + phase, tier * 5 + 2, cz * 4);
          const reach = radius * t * (1 + .36 * wave + .035 * ruffle);
          const height = r * (.20 * t ** 1.7 + t * t * (.10 * wave + .05 * ruffle)) - r * .12 * (1 - t) ** 4;
          const k = reef.vertex(radial(a, reach, height).add(middle), shade);
          const next = j === around - 1 ? k - j : k + 1;
          if (i) reef.quad(k - around, next - around, next, k);
        }
      }
    }
  }

  // Brain coral: a low dome folded into winding valleys.
  function brain(root: Vector3, r: number, pigment: Color, normal = up) {
    const around = low ? 44 : 128, rings = low ? 16 : 46;
    const turn = new Quaternion().setFromUnitVectors(up, normal);
    const valley = pigment.clone().multiplyScalar(.34);
    const crest = pigment.clone().lerp(new Color("#d9cda6"), .1);
    const seed = random() * 50, pitch = 3.1 + .5 * r;
    for (let i = 0; i <= rings; i++) {
      const lean = i / rings * 1.95;
      for (let j = 0; j < around; j++) {
        const a = tau * j / around;
        const d = radial(a, Math.sin(lean), Math.cos(lean));
        const lump = 1 + .16 * noise.noise(d.x * 1.3 + seed, d.y * 1.3, d.z * 1.3);
        const wx = d.x * pitch + seed, wy = d.y * pitch, wz = d.z * pitch;
        const warp = noise.noise(wx * .7, wy * .7, wz * .7 + 9) * 1.3;
        const fold = MathUtils.smoothstep(Math.abs(noise.noise(wx + warp, wy, wz - warp)), .02, .19);
        const size = r * lump * (1 + .05 * fold);
        const k = reef.vertex(d.multiply(new Vector3(size, size * .62, size)).applyQuaternion(turn).add(root),
          valley.clone().lerp(crest, fold));
        const next = j === around - 1 ? k - j : k + 1;
        if (i) reef.quad(k - around, next - around, next, k);
      }
    }
  }

  function anemone(root: Vector3, r: number, pigment: Color) {
    const tip = pigment.clone().lerp(new Color("#e9dfc4"), .5);
    for (let i = 0; i < (low ? 70 : 170); i++) {
      const a = i * 2.39996;
      const spread = Math.sqrt(random());
      const p = root.clone().add(radial(a, r * spread * .33, 0));
      const h = r * (.75 + random() * .38 - .33 * spread);
      const bulge = r * (.02 + .014 * random());
      const q = root.clone().add(radial(a, r * spread * .96, h));
      const c = pigment.clone().multiplyScalar(.62 + random() * .45);
      reef.stem([p, p.clone().lerp(q, .46).add(radial(a + 1.3, .12 * r, 0)),
        q.clone().addScaledVector(up, -.13 * r), q, q.clone().addScaledVector(up, bulge)],
        [bulge * 1.2, bulge * .78, bulge * .87, bulge * 1.18, .001],
        [c.clone().multiplyScalar(.17), c, c, tip, tip], sides, r * .11);
    }
  }
  return { antlers, fan, plate, anemone, brain, bare: () => {} };
}

function seaGrass(reef: Surface, x: number, z: number, height: number, low: boolean) {
  const random = randomSequence(7715 + 300 * x);
  for (let i = 0; i < (low ? 24 : 42); i++) {
    const angle = random() * tau;
    const h = height * (.34 + random() * .66);
    const width = .025 + random() * .065;
    const base = new Vector3(x, sandHeight(x, z) - .18, z).add(radial(angle, random() * .8, 0));
    const color = new Color("#2f5a3c").lerp(new Color("#7d8a4a"), random());
    const lean = Math.min(.09 + .36 * random(),
      Math.max(.05, (14.6 - Math.sign(Math.cos(angle)) * base.x) / h - .1));
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      const p = radial(angle, lean * h * t ** 2, h * t).add(base);
      p.x += .16 * Math.sin(angle + t * 7);
      const normal = radial(angle + 2.3 * t, width * (1 - t ** 3), 0);
      const shade = color.clone().multiplyScalar(.19 + .85 * t);
      const k = reef.vertex(p.clone().sub(normal), shade, h * .1 * t * t);
      reef.vertex(p.add(normal), shade, h * .1 * t * t);
      if (j) reef.quad(k - 2, k - 1, k + 1, k);
    }
  }
}

// Bake contact shading from a coarse density grid. Crevices and the undersides
// of colonies stay dark without paying for screen-space occlusion every frame.
function occlude(surfaces: BufferGeometry[]) {
  const cell = .4, nx = 78, ny = 54, nz = 52;
  const grid = new Float32Array(nx * ny * nz);
  const index = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const toGrid = (x: number, y: number, z: number): [number, number, number] =>
    [(x + 15.4) / cell, (y + 10.4) / cell, (z + 10.4) / cell];
  for (const geometry of surfaces) {
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = toGrid(position.getX(i), position.getY(i), position.getZ(i)).map(Math.round);
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
      const k = index(x, y, z);
      grid[k] = Math.min(1, grid[k] + .12);
    }
  }
  const sample = (px: number, py: number, pz: number) => {
    const [x, y, z] = toGrid(px, py, pz);
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return 0;
    const u = x - i, v = y - j, w = z - k, at = index(i, j, k), row = nx, slab = nx * ny;
    const mix = (n: number) => (grid[n] * (1 - u) + grid[n + 1] * u) * (1 - v)
      + (grid[n + row] * (1 - u) + grid[n + row + 1] * u) * v;
    return mix(at) * (1 - w) + mix(at + slab) * w;
  };
  const tilts = [[0, 0, 0], [.8, .3, 0], [-.8, .3, 0], [0, .3, .8], [0, .3, -.8], [0, 1, 0]];
  for (const geometry of surfaces) {
    const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal");
    const color = geometry.getAttribute("color");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      let blocked = 0;
      for (const [tx, ty, tz] of tilts) {
        const dx = normal.getX(i) + tx, dy = normal.getY(i) + ty, dz = normal.getZ(i) + tz;
        const scale = 1 / Math.max(.2, Math.hypot(dx, dy, dz));
        let clear = 1;
        for (const step of [.65, 1.2, 2]) {
          clear *= 1 - .8 * sample(x + dx * scale * step, y + dy * scale * step, z + dz * scale * step);
        }
        blocked += 1 - clear;
      }
      const light = Math.max(.14, 1 - 1.05 * blocked / tilts.length);
      color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
    }
  }
}

export function makeReef(low: boolean) {
  const rocks = new Surface(), coral = new Surface();
  const sphere = new IcosahedronGeometry(1, low ? 9 : 26);
  sphere.deleteAttribute("normal");
  sphere.deleteAttribute("uv");
  const unit = mergeVertices(sphere);
  sphere.dispose();
  const accents = ["#8a7a4a", "#8c5f52", "#66785a"];
  colonies.forEach((colony, i) => {
    const [x, z, , , crown, habit, pigment, size] = colony;
    const ledge = rock(rocks, unit, colony);
    const grow = growCoral(coral, low, 1481 + i);
    grow[habit](new Vector3(x, crown - .2, z), size, new Color(pigment));
    // One small encrusting dome on every other rock leaves bare stone between colonies.
    const spot = ledge[Math.floor(ledge.length * ((i * .37) % 1))];
    if (spot && i % 2 === 0) {
      const outward = new Vector3(spot.x - x, 1.1, spot.z - z).normalize();
      grow.brain(spot, .42 + .1 * (i % 3), new Color(accents[i % accents.length]), outward);
    }
  });
  unit.dispose();
  for (const [x, z, h] of [[-13.2, -.6, 4.2], [-3, -7.6, 3.2], [13.2, 3.4, 3.6]]) {
    seaGrass(coral, x, z, h, low);
  }
  const reef = { rocks: rocks.geometry(), coral: coral.geometry() };
  occlude([reef.rocks, reef.coral]);
  return reef;
}
