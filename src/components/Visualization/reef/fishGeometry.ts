import { BufferGeometry, Float32BufferAttribute, MathUtils } from "three";
import type { Species } from "../fishSpecies";

// Each cross section gives the half-height, half-thickness and spine elevation
// at one station from the tip of the mouth to the caudal peduncle.
const stations = [0, 0.04, 0.09, 0.16, 0.26, 0.4, 0.53, 0.64, 0.72, 0.78, 0.82];
type Point = [number, number, number];
interface Anatomy {
  sections: Point[];
  eye: Point; // length fraction, elevation, radius
  tail: [number, number]; // height and fork depth
  dorsal: number;
  anal: number;
  finStarts?: [number, number]; // dorsal and anal fin origins along the spine
}

const anatomy: Record<Species, Anatomy> = {
  clownfish: {
    sections: [[0,0,0.03],[0.257,0.167,0.04],[0.388,0.235,0.045],[0.498,0.28,0.05],
      [0.57,0.32,0.06],[0.6,0.33,0.065],[0.52,0.26,0.065],[0.39,0.18,0.055],
      [0.23,0.11,0.04],[0.165,0.067,0.04],[0,0,0.04]],
    eye: [0.119,0.197,0.089], tail: [0.475,-0.04], dorsal: 0.21, anal: 0.2,
  },
  blueTang: {
    sections: [[0,0,-0.101],[0.196,0.095,-0.093],[0.345,0.166,-0.047],[0.512,0.228,0.006],
      [0.62,0.262,0.08],[0.69,0.27,0.09],[0.59,0.215,0.095],[0.417,0.15,0.072],
      [0.2,0.075,0.06],[0.135,0.05,0.04],[0,0,0.04]],
    eye: [0.158,0.23,0.082], tail: [0.53,0.06], dorsal: 0.23, anal: 0.19,
  },
  yellowTang: {
    sections: [[0,0,-0.172],[0.126,0.067,-0.16],[0.234,0.125,-0.09],[0.472,0.19,-0.01],
      [0.628,0.22,0.05],[0.737,0.236,0.053],[0.609,0.19,0.064],[0.4,0.145,0.055],
      [0.197,0.081,0.043],[0.119,0.044,0.04],[0,0,0.04]],
    eye: [0.188,0.225,0.079], tail: [0.465,0.033], dorsal: 0.398, anal: 0.31,
  },
  butterflyfish: {
    sections: [[0,0,-0.196],[0.105,0.06,-0.163],[0.163,0.101,-0.102],[0.37,0.18,-0.03],
      [0.63,0.24,0.024],[0.78,0.285,0.052],[0.736,0.232,0.057],[0.503,0.145,0.06],
      [0.255,0.079,0.04],[0.14,0.05,0.04],[0,0,0.04]],
    eye: [0.194,0.155,0.073], tail: [0.393,-0.02], dorsal: 0.21, anal: 0.2,
  },
  royalGramma: {
    sections: [[0,0,0.06],[0.134,0.122,0.053],[0.243,0.18,0.05],[0.343,0.245,0.043],
      [0.407,0.26,0.023],[0.392,0.237,0.019],[0.335,0.179,0.02],[0.269,0.145,0.023],
      [0.196,0.106,0.031],[0.164,0.075,0.04],[0,0,0.04]],
    eye: [0.123,0.154,0.076], tail: [0.398,-0.03], dorsal: 0.185, anal: 0.179,
  },
  pufferfish: {
    sections: [[0,0,0.085],[0.20,0.158,0.08],[0.50,0.423,0.014],[0.74,0.62,-0.025],
      [0.91,0.779,-0.066],[0.957,0.82,-0.092],[0.787,0.715,-0.076],[0.473,0.41,-0.008],
      [0.213,0.161,0.035],[0.131,0.074,0.04],[0,0,0.04]],
    eye: [0.155,0.287,0.144], tail: [0.387,-0.057], dorsal: 0.226, anal: 0.19, finStarts: [0.56,0.574],
  },
  angelfish: {
    sections: [[0,0,0],[0.151,0.079,0.01],[0.279,0.13,0.038],[0.421,0.168,0.048],
      [0.663,0.209,0.049],[0.812,0.227,0.033],[0.711,0.19,0.029],[0.42,0.125,0.033],
      [0.216,0.072,0.034],[0.131,0.051,0.04],[0,0,0.04]],
    eye: [0.14,0.143,0.091], tail: [0.57,0.052], dorsal: 0.883, anal: 0.797, finStarts: [0.235,0.297],
  },
  lionfish: {
    sections: [[0,0,0.044],[0.213,0.143,0.019],[0.323,0.216,0.02],[0.48,0.289,0.02],
      [0.604,0.36,0.029],[0.624,0.324,0.055],[0.497,0.249,0.083],[0.35,0.167,0.057],
      [0.236,0.11,0.048],[0.153,0.073,0.04],[0,0,0.04]],
    eye: [0.141,0.213,0.093], tail: [0.433,-0.063], dorsal: 0.386, anal: 0.271, finStarts: [0.182,0.448],
  },
  parrotfish: {
    sections: [[0,0,-0.104],[0.181,0.147,-0.073],[0.36,0.236,0.007],[0.521,0.304,0.063],
      [0.589,0.351,0.068],[0.55,0.317,0.059],[0.47,0.257,0.057],[0.331,0.18,0.046],
      [0.23,0.103,0.035],[0.176,0.08,0.04],[0,0,0.04]],
    eye: [0.153,0.235,0.082], tail: [0.527,0.114], dorsal: 0.164, anal: 0.185, finStarts: [0.237,0.419],
  },
  firefish: {
    sections: [[0,0,0.071],[0.12,0.091,0.06],[0.203,0.143,0.052],[0.27,0.181,0.047],
      [0.303,0.203,0.038],[0.291,0.187,0.024],[0.255,0.157,0.021],[0.218,0.122,0.022],
      [0.172,0.093,0.029],[0.134,0.07,0.04],[0,0,0.04]],
    eye: [0.111,0.137,0.081], tail: [0.337,0.043], dorsal: 0.148, anal: 0.146, finStarts: [0.32,0.355],
  },
};

/** Eye position as a fraction of body length and an elevation. */
export function eyePosition(kind: Species): [number, number] {
  const [x, y] = anatomy[kind].eye;
  return [x, y];
}

function section(shape: Anatomy, t: number): Point {
  const next = Math.max(1, stations.findIndex(x => x >= Math.min(0.82, t)));
  const k = MathUtils.clamp((t - stations[next - 1]) / (stations[next] - stations[next - 1]), 0, 1);
  const a = shape.sections[Math.max(0, next - 2)], b = shape.sections[next - 1];
  const c = shape.sections[next], d = shape.sections[Math.min(stations.length - 1, next + 1)];
  // Cubic interpolation keeps the contours smooth at the station boundaries.
  function interpolate(i: number) {
    const span = stations[next] - stations[next - 1];
    const m = (c[i] - a[i]) * span / (stations[next] - stations[Math.max(0, next - 2)]);
    const n = (d[i] - b[i]) * span / (stations[Math.min(stations.length - 1, next + 1)] - stations[next - 1]);
    return MathUtils.lerp(b[i], c[i], k * k * (3 - 2 * k)) + k * (1 - k) * ((1 - k) * m - k * n);
  }
  // Blunt lips and a rounded forehead, then a thin join into the tail fan.
  const round = t < 0.04 ? Math.sqrt(t / 0.04) * (1 - t / 0.04) ** 2 : 0;
  return [interpolate(0) + round * 0.21, interpolate(1) + round * 0.16, interpolate(2)];
}

// Keep the same skin rings and UVs as the resting puffer. The lower half
// expands a little farther than the back, leaving the lips above the belly.
const puffRadius = 2.16;
function puffAxis(t: number) {
  // Hold the first few rings close together so the mouth stays small.
  return t * (0.08 + 0.92 * MathUtils.smoothstep(t, 0, 0.12)) / 0.41 - 1;
}

function puffSection(t: number): Point {
  const axis = puffAxis(t);
  const radius = puffRadius * Math.sqrt(Math.max(0, 1 - axis * axis));
  return [radius, radius, -0.18 + 0.32 * axis * axis];
}

function puffLength(t: number) {
  const snout = 0.17 * Math.exp(-((t / 0.019) ** 2));
  const tail = 0.08 * Math.exp(-(((t - 0.82) / 0.024) ** 2));
  return 0.5 + (puffAxis(t) * puffRadius - 0.07 - snout + tail) / 3.6;
}

// A sheet can be a closed elliptical tube or an open, curved fin. Use one
// indexed mesh for all opaque surfaces and another for all fin membranes.
class Surface {
  positions: number[] = [];
  coordinates: number[] = [];
  parts: number[] = [];
  indices: number[] = [];

  sheet(part: number, rows: number, columns: number,
    sample: (s: number, t: number) => [number, number, number, number, number],
    closed = false, flip = false) {
    const start = this.parts.length;
    const stride = closed ? columns : columns + 1;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < stride; j++) {
        const [length, y, z, u, v] = sample(i / rows, j / columns);
        this.positions.push((length - 0.5) * 3.6, y, z);
        this.coordinates.push(u, v);
        this.parts.push(part);
        if (i === rows || j === columns) continue;
        const a = start + i * stride + j;
        const b = start + i * stride + (j + 1) % stride;
        const c = a + stride, d = b + stride;
        if (flip) this.indices.push(a, c, b, b, c, d);
        else this.indices.push(a, b, c, b, d, c);
      }
    }
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(this.coordinates, 2));
    geometry.setAttribute("part", new Float32BufferAttribute(this.parts, 1));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

function buildPose(kind: Species, lowDetail: boolean, puffed = false) {
  const shape = anatomy[kind];
  const profile = puffed ? puffSection : (t: number) => section(shape, t);
  const alongSpine = puffed ? puffLength : (t: number) => t;
  function skinDepth(t: number, y: number) {
    const [h, w, center] = profile(t);
    return w * Math.sqrt(Math.max(0, 1 - ((y - center) / h) ** 2));
  }
  const opaque = new Surface(), fins = new Surface();
  const radial = lowDetail ? (kind === "pufferfish" ? 20 : 12) : 32;
  const span = lowDetail ? 12 : 32;
  const bands = lowDetail ? 3 : 7;
  // The long fins on the tangs grow out of a fleshy ridge. Carry the
  // contour and pigment of the flank up to the base of each membrane.
  const ridge = kind === "yellowTang" || kind === "blueTang" ? 0.66 : kind === "angelfish" ? 0.08 : 0.35;
  const [dorsalStart, analStart] = shape.finStarts ?? [0.215, 0.375];
  function finHeight(x: number, dorsal: boolean) {
    const begin = dorsal ? dorsalStart : analStart;
    const q = MathUtils.clamp((x - begin) / (0.725 - begin), 0, 1);
    if (kind === "angelfish") {
      // A steep leading edge and a concave trailing edge form the tall sails.
      const triangular = q < 0.42 ? q / 0.42 : (1 - q) / 0.58;
      return (dorsal ? shape.dorsal : shape.anal) * triangular ** 1.36;
    }
    const curve = Math.pow(Math.sin(Math.PI * q), 0.85);
    const notch = kind === "clownfish" && dorsal ? 0.41 * Math.exp(-(((q - 0.49) / 0.095) ** 2)) : 0;
    return ((dorsal ? shape.dorsal : shape.anal) + 0.11 * q) * curve * (1 - notch);
  }
  opaque.sheet(0, lowDetail ? 28 : 72, radial, (s, t) => {
    const length = 0.82 * (1 - Math.cos(s * Math.PI)) / 2;
    const [h, w, center] = profile(length);
    const angle = t * 2 * Math.PI;
    const height = Math.cos(angle);
    const crest = ridge * finHeight(length, height > 0) * height ** 7;
    return [alongSpine(length), center + height * h + crest, w * Math.sin(angle), length, height];
  }, true);

  // Rounded corneas follow the sloping cheek instead of floating above it.
  for (const side of [-1, 1]) {
    const [eyeX, eyeY, restRadius] = shape.eye;
    const radius = puffed ? 0.205 : restRadius;
    opaque.sheet(1, bands, radial, (r, t) => {
      const u = r * Math.cos(t * 2 * Math.PI), v = r * Math.sin(t * 2 * Math.PI);
      const x = eyeX + u * radius / (puffed ? puffRadius / 0.41 : 3.6);
      const y = (puffed ? 0.61 : eyeY) + v * radius;
      return [alongSpine(x), y, side * (skinDepth(x, y) + 0.006 + radius * 0.42 * Math.sqrt(1 - r*r)), u, v];
    }, true, side === 1);
  }

  const [tailHeight, fork] = shape.tail;
  const tailOffset = alongSpine(0.82) - 0.82;
  fins.sheet(2, span, bands, (q, reach) => {
    const h = 2 * q - 1;
    const tip = 1 - Math.max(fork, 0) + fork * h * h - (fork < 0 ? 0.068 : 0.029) * h ** 8;
    const fan = reach * (0.6 + 0.4 * reach);
    const y = 0.04 + h * MathUtils.lerp(0.134, tailHeight + 0.113 * (1 - h * h), fan);
    return [MathUtils.lerp(0.744, tip, reach) + tailOffset, y, 0.028 * Math.sin(q * Math.PI) * reach, q, reach];
  });
  for (const side of [1, -1]) {
    const dorsal = side === 1;
    const begin = dorsal ? dorsalStart : analStart;
    fins.sheet(dorsal ? 3 : 4, span, bands, (q, reach) => {
      const x = MathUtils.lerp(begin, 0.725, q);
      const [h, , center] = profile(x);
      const curve = Math.pow(Math.sin(Math.PI * q), 0.65);
      const tip = finHeight(x, dorsal);
      const edge = MathUtils.lerp(tip * ridge - 0.056, tip, reach);
      const sweep = kind === "angelfish" ? 0.18 : kind === "pufferfish" ? 0.074 : 0.038;
      return [alongSpine(x) + sweep * reach * curve, center + side * (h + edge),
        0.023 * curve * Math.sin(q * 5) * reach, q, reach];
    });
    const fanRays = 11;
    fins.sheet(5, kind === "lionfish" ? fanRays * (lowDetail ? 2 : 6) : span, bands, (q, reach) => {
      if (kind === "lionfish") {
        // Scalloped pectorals splay outward like a pair of open fans.
        const angle = -0.31 + q * 1.9;
        const y = 0.064 - 0.302 * q;
        const scallop = 0.85 + 0.15 * Math.cos(q * fanRays * Math.PI * 2) ** 3;
        const radius = reach * scallop * (1.1 - 0.125 * q + 0.21 * Math.sin(Math.PI * q));
        return [0.255 + radius * Math.cos(angle) / 3.6, y - radius * Math.sin(angle),
          side * (skinDepth(0.255, y) * 0.96 + radius * (0.86 - 0.35 * reach)), q, reach];
      }
      if (kind === "pufferfish") {
        const y = 0.087 - 0.18 * q;
        const fan = 0.5 + 0.5 * Math.sin(Math.PI * q);
        return [alongSpine(0.265) + reach * 0.089 * fan, y + reach * (0.055 - 0.163 * q),
          side * (skinDepth(0.265, y) * 0.97 + reach * 0.30 * fan), q, reach];
      }
      const y0 = 0.038 - 0.164 * q;
      const x0 = 0.279 + 0.013 * q;
      const edge = Math.sqrt(Math.sin(Math.PI * q));
      return [x0 + reach * (0.115 + 0.102 * edge - 0.047 * q), y0 + reach * (0.068 - 0.285 * q),
        side * (skinDepth(x0, y0) * 0.965 + reach * (0.16 + 0.125 * edge)), q, reach];
    });
    // Pufferfish have no pelvic fins.
    if (kind === "pufferfish") continue;
    fins.sheet(6, Math.floor(span / 2), bands, (q, reach) => {
      if (kind === "angelfish") {
        const x = 0.252 + 0.035 * q * (1 - reach) + 0.107 * reach + 0.107 * reach ** 2;
        return [x, -0.49 - 1.1 * reach, side * (0.114 + 0.088 * reach), q, reach];
      }
      const x = 0.309 + 0.075 * q;
      const [h, , center] = section(shape, x);
      return [x + (0.103 + 0.041 * Math.sin(Math.PI * q)) * reach, center - h * 0.83 - (0.342 - 0.155 * q) * reach,
        side * (0.083 + 0.085 * reach), q, reach];
    });
  }
  if (kind === "firefish") {
    // The first dorsal stands apart from the low, swept second dorsal.
    fins.sheet(3, bands, span, (q, reach) => {
      const x = 0.194 + 0.094 * q * (1 - 0.78 * reach);
      return [x + 0.145 * reach ** 1.6, 0.286 + (1.25 - 0.373 * q) * reach,
        0.034 * reach * Math.sin(reach * 6), q, reach];
    });
  }
  if (kind === "lionfish") {
    // Solid, tapering dorsal spines project beyond the translucent membranes.
    for (let i = 0; i < 12; i++) {
      const q = i / 11;
      const base = 0.203 + 0.452 * q;
      const [h, , center] = section(shape, base);
      opaque.sheet(7, bands, lowDetail ? 4 : 8, (reach, t) => {
        const radius = 0.041 * (1 - reach ** 1.8);
        const x = base + (0.014 + 0.128 * q) * reach + 0.025 * reach ** 2;
        const y = center + h - 0.03 + (0.745 + 0.235 * Math.sin(q * Math.PI * 1.7)) * reach;
        return [x + radius * Math.cos(2 * Math.PI * t) / 3.6, y,
          radius * Math.sin(2 * Math.PI * t), q, reach];
      }, true, true);
    }
  }
  return { body: opaque.build(), fins: fins.build() };
}

export function buildFishGeometry(kind: Species, lowDetail: boolean) {
  const rest = buildPose(kind, lowDetail);
  if (kind === "pufferfish") {
    const puffed = buildPose(kind, lowDetail, true);
    for (const part of ["body", "fins"] as const) {
      for (const attribute of ["position", "normal"] as const) {
        rest[part].morphAttributes[attribute] = [puffed[part].getAttribute(attribute)];
      }
    }
  }
  return rest;
}
