import { DoubleSide, FrontSide, MeshStandardMaterial, Uniform, type Texture } from "three";
import { bump } from "./bump";

const varyings = /* glsl */ `
  uniform float reefTime;
  varying vec3 reefPoint;
  varying vec3 reefNormal;
`;

const surface = /* glsl */ `
  uniform sampler2D reefNoise;

  vec4 triplanarAt(vec3 at, float scale) {
    vec3 w = pow(abs(normalize(reefNormal)), vec3(4.));
    w /= w.x + w.y + w.z;
    vec3 p = at * scale;
    return texture2D(reefNoise, p.zy) * w.x + texture2D(reefNoise, p.xz) * w.y
      + texture2D(reefNoise, p.xy) * w.z;
  }

  vec4 triplanar(float scale) { return triplanarAt(reefPoint, scale); }

  float reefHeight(vec3 p) {
    #ifdef SAND
      vec2 bed = p.xz + p.y * vec2(.7, 1.);
      float level = smoothstep(.1, .6, abs(normalize(reefNormal).y));
      return level * (.016 * texture2D(reefNoise, bed * .15).g + .05 * texture2D(reefNoise, bed * .11).b);
    #elif defined(ROCK)
      vec4 middle = triplanarAt(p, .17), fine = triplanarAt(p, .52);
      return .42 * middle.b + .15 * fine.b + .035 * smoothstep(.02, .55, middle.a);
    #else
      vec4 skin = triplanarAt(p, .42);
      return .02 * skin.b - .014 * smoothstep(.1, .6, skin.a);
    #endif
  }

  // Sampling the neighbouring pixels directly avoids the 2x2 blocks that
  // differentiating the height itself would leave.
  vec2 reefSlope() {
    #ifdef SIMPLE
      return vec2(0.);
    #else
      float h = reefHeight(reefPoint);
      return vec2(reefHeight(reefPoint + dFdx(reefPoint)), reefHeight(reefPoint + dFdy(reefPoint))) - h;
    #endif
  }

  // Focused light only lands on surfaces that face the lamps.
  float caustics() {
    vec2 p = reefPoint.xz + reefPoint.y * vec2(.27, -.23);
    p += .13 * sin(p.yx * 1.5 + reefTime * .61);
    float a = texture2D(reefNoise, p * .062 + reefTime * .006).r;
    float b = texture2D(reefNoise, p.yx * .079 - reefTime * .008).r;
    return (min(a, b) * 1.5 + .16 * (a + b)) * smoothstep(.05, .75, normalize(reefNormal).y);
  }

  vec3 reefColor(vec3 c) {
    #ifdef SAND
      float grain = texture2D(reefNoise, (reefPoint.xz + reefPoint.y * vec2(.7, 1.)) * .21).g;
      float coarse = texture2D(reefNoise, (reefPoint.xz + reefPoint.y * vec2(1., .6)) * .083).g;
      float drift = triplanar(.05).b;
      c *= .74 + .30 * grain + .20 * coarse;
      c = mix(c, c * vec3(.66, .58, .50), smoothstep(.86, .97, coarse) * .7);
      c *= .82 + .36 * drift;
      // Settled layers and algae, visible where the bed meets the glass.
      float cut = 1. - smoothstep(.1, .5, abs(normalize(reefNormal).y));
      float layer = texture2D(reefNoise, vec2((reefPoint.x + reefPoint.z) * .021, reefPoint.y * .34)).b;
      c *= mix(1., .45 + .75 * layer, cut);
    #elif defined(ROCK)
      vec4 broad = triplanar(.055), middle = triplanar(.17), fine = triplanar(.52);
      float eroded = smoothstep(.40, .62, triplanar(.11).b);
      float pores = mix(1., smoothstep(.02, .55, middle.a), eroded);
      float relief = broad.b * .5 + middle.b * .32 + fine.b * .18;
      // Coralline algae spreads over lit limestone; film algae fills the hollows.
      vec3 stone = mix(vec3(.17, .105, .062), vec3(.56, .40, .25), smoothstep(.30, .68, relief));
      vec3 coralline = mix(vec3(.22, .065, .12), vec3(.50, .19, .29), fine.b);
      float crust = smoothstep(.49, .58, broad.b + .28 * (fine.b - .5));
      stone = mix(stone, coralline, crust * .74);
      float moss = smoothstep(.51, .63, triplanar(.083).b + .16 * (fine.b - .5));
      stone = mix(stone, vec3(.20, .19, .07), moss * .4 * (1. - crust * .6));
      c *= stone * mix(.55, 1.05, pores) * (.62 + .76 * fine.b);
    #else
      vec4 skin = triplanar(.42);
      float polyps = smoothstep(.62, .12, skin.a);
      c *= 1.5 * (.70 + .28 * polyps + .34 * skin.b);
    #endif
    return c * (.80 + .85 * caustics());
  }
`;

export function createReefMaterial(
  part: "SAND" | "ROCK" | "CORAL", time: Uniform<number>, texture: Texture, simple: boolean,
) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    side: part === "CORAL" ? DoubleSide : FrontSide,
    roughness: part === "CORAL" ? .58 : .9,
  });
  material.defines = { ...material.defines, [part]: 1, ...(simple && { SIMPLE: 1 }) };
  material.onBeforeCompile = shader => {
    shader.uniforms.reefTime = time;
    shader.uniforms.reefNoise = new Uniform(texture);
    shader.vertexShader = varyings + "attribute float sway;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      reefPoint = position;
      reefNormal = normal;
      transformed.x += sway * (sin(reefTime * 1.1 + position.z * 1.4 + position.x * .7)
        + .24 * sin(reefTime * 2.1 + position.y * 3.));
      transformed.z += sway * .45 * cos(reefTime * .8 + position.x * 1.1);`,
    );
    shader.fragmentShader = varyings + surface + bump + shader.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb = reefColor(diffuseColor.rgb);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = bumpNormal(normal, -vViewPosition, reefSlope(), faceDirection);`);
  };
  return material;
}
