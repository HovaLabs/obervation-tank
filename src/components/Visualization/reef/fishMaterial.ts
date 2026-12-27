import { Color, DoubleSide, MeshStandardMaterial, Uniform, Vector2 } from "three";
import { species, type Species } from "../fishSpecies";
import { bump } from "./bump";
import { eyePosition } from "./fishGeometry";

// Deform the complete fish, including its eyes and fins, in one coordinate
// system. A travelling lateral wave builds in amplitude toward the tail.
const varyings = /* glsl */ `
  uniform float kind;
  const float pufferfish = ${species.indexOf("pufferfish")}.0;
  const float angelfish = ${species.indexOf("angelfish")}.0;
  const float lionfish = ${species.indexOf("lionfish")}.0;
  const float parrotfish = ${species.indexOf("parrotfish")}.0;
  const float firefish = ${species.indexOf("firefish")}.0;
  varying vec2 fishUV;
  varying vec3 fishWorld;
  varying vec3 fishLocal;
  varying float fishPart;
`;
const vertex = /* glsl */ `
  attribute float part;
  uniform float beat, stroke, effort;
  vec3 bendFish(vec3 p) {
    float t = p.x / 3.6 + 0.5;
    float wave = beat - 6.2 * t;
    float bend = smoothstep(kind == pufferfish ? 0.52 : 0.19, 1.0, t);
    p.z += effort * (0.034 + 0.45 * bend * bend) * sin(wave);
    if (part == 5.0) {
      float paddle = stroke + sign(p.z) * 0.62 - uv.y * 1.25;
      if (kind == pufferfish) paddle *= 2.0;
      float sweep = uv.y * effort * (kind == pufferfish ? 0.12 : 0.28);
      p.z += sign(p.z) * sweep * sin(paddle);
      p.y += sweep * 0.5 * cos(paddle);
    }
    if (part == 0.0) {
      float breath = sin(stroke * 0.78) * effort;
      p.z *= 1.0 + 0.045 * breath * exp(-275.0 * (t - 0.25) * (t - 0.25));
      p.y -= 0.022 * breath * (1.0 - smoothstep(0.0, 0.085, t));
    }
    return p;
  }
`;

// UV on the body is distance along the spine and signed height on the
// cross section. On fins it runs along each fin's base and out along its rays.
const fragment = /* glsl */ `
  uniform float fishTime;
  uniform vec2 eye;
  uniform vec3 accent;
  const vec3 ink = vec3(0.004, 0.006, 0.013);
  const vec3 pearl = vec3(0.95, 0.93, 0.84);
  const vec3 gold = vec3(1.0, 0.47, 0.020);
  const vec3 orange = vec3(0.92, 0.135, 0.012);
  const vec3 blue = vec3(0.010, 0.085, 0.56);
  const vec3 violet = vec3(0.24, 0.018, 0.40);
  const vec3 scarlet = vec3(0.83, 0.024, 0.012);
  const vec3 crimson = vec3(0.24, 0.01, 0.012);
  const vec3 lagoon = vec3(0.009, 0.55, 0.46);
  const vec3 coralPink = vec3(0.89, 0.075, 0.23);
  const vec3 silver = vec3(0.66, 0.79, 0.84);

  float fishHeight = 0.0;

  float stripe(float d, float width) {
    float aa = max(fwidth(d) * 0.55, 0.001);
    return 1.0 - smoothstep(width - aa, width + aa, abs(d));
  }
  float grain(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float mottle(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f *= f * (3.0 - 2.0 * f);
    return mix(mix(grain(i), grain(i + vec2(1.0, 0.0)), f.x),
      mix(grain(i + vec2(0.0, 1.0)), grain(i + 1.0), f.x), f.y);
  }

  // Bands align across the angelfish's body and its tall fins.
  float angelBars(float x, float y) {
    float d = x - 0.059 * y * y - 0.012 * y;
    return max(max(stripe(d - 0.138, 0.027), stripe(d - 0.352, 0.042)),
               max(stripe(d - 0.564, 0.043), stripe(d - 0.739, 0.022)));
  }

  // Staggered, irregular spots follow the rounded flanks.
  float spots(vec2 grid) {
    grid.x += 0.5 * mod(floor(grid.y), 2.0);
    vec2 cell = floor(grid);
    vec2 jitter = vec2(grain(cell), grain(cell + 17.0)) - 0.5;
    float d = length(fract(grid) - 0.5 + 0.29 * jitter);
    return stripe(d, 0.13 + 0.124 * grain(cell + 8.0));
  }

  vec3 markings(float x, float h, float y) {
    vec3 c;
    if (kind < 0.5) {
      float gillBand = abs(x - 0.218 - 0.036 * (1.0 - h * h)) - 0.036;
      float saddle = abs(x - 0.493 + 0.049 * exp(-9.0 * (h - 0.23) * (h - 0.23))) - 0.05;
      float tailBand = abs(x - 0.716 - 0.009 * h) - 0.026;
      float d = min(min(gillBand, saddle), tailBand);
      c = mix(orange, ink, 1.0 - smoothstep(0.012, 0.022, d));
      c = mix(c, pearl, 1.0 - smoothstep(-0.005, 0.004, d));
    } else if (kind < 1.5) {
      // The blue tang's dark palette surrounds an oval of cobalt.
      float sweep = 0.23 + 0.42 * sin(5.3 * x + 0.48);
      float loop = length(vec2((x - 0.432) * 9.9, (h - 0.15 + 0.14 * sin(x * 14.0)) * 3.15));
      float black = smoothstep(mix(sweep, -0.19 + 0.085 * cos(12.0 * x),
        smoothstep(0.235, 0.38, x)) - 0.055, mix(sweep, -0.19 + 0.085 * cos(12.0 * x),
        smoothstep(0.235, 0.38, x)) + 0.035, h);
      black *= smoothstep(0.94, 1.055, loop) * smoothstep(0.085, 0.16, x);
      c = mix(blue, ink, black);
      c = mix(c, gold, smoothstep(0.0, 0.014, x - 0.643 - 0.119 * abs(h)));
    } else if (kind < 2.5) {
      c = mix(vec3(1.0, 0.60, 0.025), gold, 0.35 + 0.3 * h);
      c = mix(c, pearl, stripe(h - 0.02, 0.075) * smoothstep(0.604, 0.676, x));
    } else if (kind < 3.5) {
      float chevron = sin(83.0 * x + 16.0 * abs(y - 0.095));
      c = mix(pearl, vec3(0.29, 0.19, 0.092), 0.64 * smoothstep(0.68, 0.96, chevron));
      c = mix(c, gold, smoothstep(0.46, 0.53, x + 0.095 * h));
      c = mix(c, ink, stripe(x - 0.181 - 0.067 * y, 0.036));
      float spot = length(vec2((x - 0.588) * 3.6, y - 0.386));
      c = mix(c, pearl, 1.0 - smoothstep(0.17, 0.196, spot));
      c = mix(c, ink, 1.0 - smoothstep(0.13, 0.151, spot));
    } else if (kind < 4.5) {
      float fleck = grain(floor(vec2(x * 113.0, y * 31.0)));
      c = mix(violet, gold, smoothstep(0.43, 0.55, x + fleck * 0.085 + h * 0.045));
      c = mix(c, ink, stripe(y - 0.223 + 0.57 * x, 0.028) * (1.0 - smoothstep(0.125, 0.275, x)));
    } else if (kind == pufferfish) {
      float belly = 1.0 - smoothstep(-0.38, -0.11, h + 0.04 * sin(11.0 * x));
      c = mix(vec3(1.0, 0.59, 0.015), vec3(0.53, 0.23, 0.018), smoothstep(0.24, 0.97, h));
      c = mix(c, pearl, belly);
      float dots = spots(vec2(11.2 * x, 3.0 * asin(clamp(h, -1.0, 1.0)) + 0.36));
      float brow = length(vec2((x - eye.x) * 3.6, y - eye.y));
      dots *= smoothstep(0.13, 0.21, brow) * smoothstep(0.054, 0.081, x);
      c = mix(c, vec3(0.027, 0.016, 0.007), dots * smoothstep(-0.257, -0.165, h));
      c = mix(c, vec3(1.0, 0.64, 0.26), 1.0 - smoothstep(0.018, 0.047, x));
    } else if (kind == angelfish) {
      c = mix(silver, pearl, 0.51 - 0.44 * h);
      c = mix(c, orange, smoothstep(0.27, 0.56, h) * (1.0 - smoothstep(0.207, 0.38, x)));
      c = mix(c, ink, angelBars(x, y));
    } else if (kind == lionfish) {
      float band = x * 9.7 + 0.53 * y + 0.19 * sin(7.4 * y + 5.8 * x);
      band += 0.146 * mottle(vec2(42.0 * x, y * 9.6));
      float stripeWidth = 0.088 + 0.075 * sin(18.0 * x + 2.1 * y);
      float d = fract(band) - 0.5;
      c = mix(crimson, scarlet, 0.74 * smoothstep(0.01, 0.3, abs(d)));
      c = mix(c, pearl, max(stripe(d, stripeWidth), 0.87 * stripe(abs(d) - 0.386, 0.043)));
    } else if (kind == parrotfish) {
      c = mix(vec3(0.016, 0.19, 0.31), lagoon, smoothstep(-0.78, 0.01, h));
      float cheek = y - 0.22 * sin(x * 14.0) + 0.08;
      float ribbons = max(stripe(cheek, 0.046), stripe(cheek + 0.205, 0.031));
      c = mix(c, coralPink, ribbons * (1.0 - smoothstep(0.158, 0.232, x)));
      c = mix(c, ink, 1.0 - smoothstep(0.029, 0.062, x));
      c = mix(c, pearl, 1.0 - smoothstep(0.031, 0.038, x + 0.014 * h));
    } else {
      float flame = x + 0.055 * sin(5.8 * h + 16.0 * x) * smoothstep(0.248, 0.477, x);
      c = mix(pearl, gold, smoothstep(0.282, 0.594, flame));
      c = mix(c, scarlet, smoothstep(0.47, 0.709, flame));
      c = mix(c, vec3(1.0, 0.63, 0.071), smoothstep(0.45, 0.99, h) * (1.0 - smoothstep(0.11, 0.254, x)));
      c = mix(c, violet, stripe(y - 0.167 + 0.34 * x, 0.024) * (1.0 - smoothstep(0.12, 0.22, x)));
    }
    return c;
  }

  vec3 bodyColor() {
    float x = fishUV.x, h = fishUV.y, y = fishLocal.y;
    vec3 c = markings(x, h, y);
    // Pigment is never uniform: blotches, then finer freckling.
    float blotch = 0.6 * mottle(vec2(x * 17.0, y * 5.5)) + 0.4 * mottle(vec2(x * 58.0, y * 18.0));
    c *= 0.80 + 0.38 * blotch;
    // Stagger overlapping scale arcs. Filter out the pattern at a distance.
    vec2 grid = vec2(x * 88.0, y * 27.0);
    if (kind == parrotfish) grid *= 0.31;
    float detail = 1.0 - smoothstep(0.18, 0.62, length(fwidth(grid)));
    grid.x += mod(floor(grid.y), 2.0) * 0.5;
    vec2 scale = fract(grid) - 0.5;
    float rim = length((scale + vec2(0.23, 0.0)) * vec2(1.0, 0.84));
    float scales = kind == pufferfish ? 0.0 : smoothstep(0.2, 0.32, x) * detail;
    if (kind == parrotfish) {
      float crescent = stripe(rim - 0.492, 0.067);
      c = mix(c, coralPink, scales * crescent * (0.26 + 0.48 * grain(floor(grid))));
    }
    c *= 1.0 + scales * (0.24 * (grain(floor(grid)) - 0.5) - 0.24 * smoothstep(0.40, 0.56, rim));
    fishHeight += scales * 0.0045 * (1.0 - smoothstep(0.30, 0.60, rim));
    fishHeight += 0.010 * mottle(vec2(x * 24.0, y * 8.0));
    // Countershading and a faint wash of the endpoint colour on the flank.
    c *= 1.0 - 0.50 * smoothstep(0.25, 1.0, h);
    c = mix(c, pearl * 0.8, 0.20 * smoothstep(0.35, 1.0, -h));
    c += accent * 0.05 * stripe(h - 0.1, 0.2) * smoothstep(0.23, 0.37, x);
    float lateral = stripe(h - 0.34 + 0.5 * (x - 0.4), 0.018) * smoothstep(0.27, 0.33, x);
    c *= 1.0 - 0.16 * lateral;
    // The gill cover is a raised plate with a soft shadow behind it.
    float gill = x - 0.25 + 0.075 * h * h + 0.02 * h;
    float cheek = 1.0 - smoothstep(0.35, 0.80, abs(h + 0.08));
    fishHeight += 0.022 * cheek * (1.0 - smoothstep(-0.003, 0.007, gill));
    c *= 1.0 - 0.42 * cheek * smoothstep(-0.004, 0.002, gill) * (1.0 - smoothstep(0.002, 0.022, gill));
    // A short mouth, turned down at the corner.
    float mouth = stripe(h + 0.10 + 5.0 * x, 0.045) * (1.0 - smoothstep(0.022, 0.040, x));
    c *= 1.0 - 0.72 * mouth;
    fishHeight -= 0.008 * mouth;
    // The skin darkens around the eye socket.
    c *= 1.0 - 0.5 * exp(-90.0 * dot(vec2((x - eye.x) * 3.6, y - eye.y), vec2((x - eye.x) * 3.6, y - eye.y)));
    return c;
  }

  vec3 eyeColor() {
    float r = length(fishUV);
    float fibres = 0.75 + 0.25 * sin(43.0 * atan(fishUV.y, fishUV.x) + 6.0 * r);
    vec3 base = kind > 0.5 && kind < 1.5 ? vec3(0.10, 0.075, 0.05) : vec3(0.36, 0.17, 0.045);
    if (kind == pufferfish) base = vec3(0.071, 0.32, 0.42);
    if (kind == angelfish) base = scarlet;
    if (kind == parrotfish) base = gold;
    vec3 iris = base * fibres * (1.0 - 0.6 * smoothstep(0.70, 1.0, r));
    iris += vec3(0.30, 0.22, 0.10) * stripe(r - 0.60, 0.025);
    return mix(vec3(0.002), iris, smoothstep(0.55, 0.60, r));
  }

  vec4 finColor() {
    float q = fishUV.x, r = fishUV.y;
    bool tail = fishPart < 2.5;
    bool paired = fishPart > 4.5;
    vec3 c = orange;
    if (kind > 0.5 && kind < 1.5) c = tail || paired ? gold : blue;
    if (kind > 1.5 && kind < 3.5) c = gold;
    if (kind > 3.5 && kind < 4.5) c = mix(violet, gold, smoothstep(-0.28, 0.09, fishLocal.x));
    float x = fishLocal.x / 3.6 + 0.5;
    if (kind == pufferfish) {
      c = mix(gold, pearl, 0.25 + 0.42 * r);
      c = mix(c, vec3(0.116, 0.052, 0.013), stripe(r - 0.805, 0.035));
    } else if (kind == angelfish) {
      c = mix(silver, ink, paired ? 0.0 : angelBars(x, fishLocal.y));
      if (fishPart == 6.0) c = pearl;
    } else if (kind == lionfish) {
      float band = r * 3.75 + 0.16 * sin(q * 9.0);
      float bars = stripe(fract(band) - 0.5, 0.18);
      c = mix(mix(crimson, scarlet, 0.53), pearl, bars);
      if (tail || fishPart == 4.0) c = mix(pearl, crimson, spots(vec2(q * 5.4, r * 4.6)));
    } else if (kind == parrotfish) {
      c = mix(lagoon, vec3(0.008, 0.104, 0.26), smoothstep(0.13, 0.93, r));
      c = mix(c, coralPink, stripe(r - 0.767, 0.083));
    } else if (kind == firefish) {
      c = mix(pearl, scarlet, smoothstep(0.345, 0.673, x));
      if (fishPart == 3.0 && x < 0.406) {
        c = mix(pearl, orange, smoothstep(0.45, 1.3, fishLocal.y) * (1.0 - 0.24 * q));
      }
      c = mix(c, crimson, smoothstep(0.73, 0.95, r) * smoothstep(0.45, 0.7, x));
    }
    // Preserve the natural palette while keeping the pectorals identifiable.
    if (paired) c = mix(c, accent, 0.18 + 0.42 * smoothstep(0.3, 1.0, r));
    if (kind < 1.5 && !paired) {
      float edge = tail ? max(abs(q - 0.5) * 2.0, r) : r;
      c = mix(c, ink, smoothstep(0.73, 0.81, edge));
      c = mix(c, pearl, 0.22 * smoothstep(0.95, 0.99, edge));
    }
    // Rays fork toward the margin, with thin membrane stretched between them.
    float count = tail ? 19.0 : paired ? 13.0 : 25.0;
    if (kind == lionfish && fishPart == 5.0) count = 11.0;
    if (kind == firefish && fishPart == 3.0 && x < 0.35) count = 5.0;
    float ray = q * count + 0.10 * sin(r * 7.0 + q * 31.0);
    float visible = 1.0 - smoothstep(0.25, 0.8, fwidth(ray));
    float ridge = pow(0.5 + 0.5 * cos(ray * 6.28318), 4.0);
    float fork = pow(0.5 + 0.5 * cos(ray * 12.56637), 4.0) * smoothstep(0.4, 0.8, r);
    ridge = mix(0.3, max(ridge, 0.7 * fork), visible);
    c *= (0.62 + 0.62 * ridge) * (0.82 + 0.36 * mottle(vec2(q * 21.0, r * 6.0)));
    fishHeight += 0.012 * ridge * visible;
    float alpha = paired ? mix(0.26, 0.74, ridge) : mix(0.72, 0.97, ridge) - 0.24 * r * r * (1.0 - ridge);
    if (kind == lionfish && fishPart == 5.0) alpha = mix(0.54, 0.96, ridge);
    if (kind == angelfish && fishPart == 6.0) alpha = 0.86;
    if (paired) alpha *= smoothstep(0.0, 0.25, r);
    if (tail) alpha *= smoothstep(0.02, 0.28, r);
    // Membrane recedes between the ray tips, leaving a slightly ragged margin.
    float margin = 0.985 - 0.075 * (1.0 - ridge) * visible - 0.05 * mottle(vec2(q * 17.0, 3.0));
    alpha *= 1.0 - smoothstep(margin - 0.03, margin, r);
    return vec4(c, alpha);
  }

  vec4 fishColor() {
    vec4 c = vec4(1.0);
    if (fishPart < 0.5) c.rgb = bodyColor();
    else if (fishPart < 1.5) c.rgb = eyeColor();
    else if (fishPart > 6.5) {
      float band = fract(3.89 * fishUV.y + 0.25 * fishUV.x) - 0.5;
      c.rgb = mix(crimson, pearl, stripe(band, 0.178));
    }
    else c = finColor();
    vec2 p = (fishWorld.xz + 0.45 * fishWorld.y) * 2.3;
    float lines = sin(p.x + 1.18 * sin(p.y + fishTime * 0.6)) + cos(p.y * 1.4 - fishTime * 0.85);
    c.rgb *= 1.0 + 0.23 * exp(-16.0 * lines * lines);
    return c;
  }
`;

export function createFishMaterials(name: Species) {
  const uniforms = {
    kind: new Uniform(species.indexOf(name)),
    accent: new Uniform(new Color()),
    fishTime: new Uniform(0),
    eye: new Uniform(new Vector2(...eyePosition(name))),
    beat: new Uniform(0),
    stroke: new Uniform(0),
    effort: new Uniform(0),
  };
  const body = new MeshStandardMaterial({ roughness: 0.34 });
  const fins = new MeshStandardMaterial({ roughness: 0.5, side: DoubleSide, transparent: true, depthWrite: false });
  fins.forceSinglePass = true;
  for (const material of [body, fins]) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = varyings + vertex + shader.vertexShader
        .replace("#include <morphnormal_vertex>", `
          #include <morphnormal_vertex>
          float slope = (bendFish(position + vec3(0.01, 0., 0.)).z - bendFish(position).z) * 100.0;
          objectNormal.x -= slope * objectNormal.z;
        `)
        .replace("#include <morphtarget_vertex>", `
          #include <morphtarget_vertex>
          // Swim in rest-space so the inflated puffer keeps its tail beat
          // and fin strokes. Sample caustics at the expanded skin surface.
          transformed += bendFish(position) - position;
          fishUV = uv;
          fishLocal = position;
          fishWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
          fishPart = part;
        `);
      shader.fragmentShader = varyings + fragment + bump + shader.fragmentShader
        .replace("#include <color_fragment>", "diffuseColor *= fishColor();")
        .replace("#include <roughnessmap_fragment>", `
          #include <roughnessmap_fragment>
          if (fishPart > 0.5 && fishPart < 1.5) roughnessFactor = 0.06;
        `)
        .replace("#include <normal_fragment_maps>", `
          #include <normal_fragment_maps>
          normal = bumpNormal(normal, -vViewPosition, vec2(dFdx(fishHeight), dFdy(fishHeight)), faceDirection);
        `)
        .replace("#include <emissivemap_fragment>", `
          #include <emissivemap_fragment>
          // Guanine crystals under the skin give a cool sheen at grazing angles.
          if (fishPart < 0.5) {
            float sheen = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
            totalEmissiveRadiance += (0.5 * diffuseColor.rgb + vec3(0.02, 0.05, 0.07)) * sheen * 0.35;
          }
        `);
    };
  }
  return { body, fins, uniforms };
}
