import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { AdditiveBlending, DoubleSide, Uniform } from "three";
import { WATER_LEVEL, type MirrorUniforms } from "./mirrors";

const surfaceVertex = /* glsl */ `
  uniform float seconds;
  varying vec3 waterPoint;
  varying vec2 vUv;
  void main() {
    vec3 p = position;
    vUv = uv;
    p.z += .020 * sin(1.1*p.x + .7*p.y + seconds*1.1)
         + .012 * sin(2.3*p.y - .8*p.x - seconds*1.5);
    waterPoint = (modelMatrix * vec4(p, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(waterPoint, 1.);
  }
`;

// From below, the surface mirrors the tank and ripples break up the image.
// From above, it is clear water with a grazing reflection of the lamps.
const surfaceFragment = /* glsl */ `
  uniform float seconds;
  uniform sampler2D mirror;
  uniform mat4 mirrorMatrix;
  uniform float mirrored;
  varying vec3 waterPoint;
  varying vec2 vUv;

  // Directional waves at unrelated angles never settle into a visible grid.
  vec2 ripples(vec2 p) {
    vec2 slope = vec2(0.);
    float angle = .4, frequency = .9, height = .030;
    for (int i = 0; i < 7; i++) {
      vec2 d = vec2(cos(angle), sin(angle));
      slope += d * height * cos(dot(d, p) * frequency + seconds * sqrt(frequency) * 1.3 + angle * 5.);
      p += slope * 1.6;
      angle += 2.17; frequency *= 1.42; height *= .80;
    }
    return slope;
  }

  void main() {
    vec2 slope = ripples(waterPoint.xz);
    vec3 view = normalize(cameraPosition - waterPoint);
    vec2 rim = min(vUv, 1. - vUv) * vec2(29.9, 19.9);
    float meniscus = 1. - smoothstep(.0, .07, min(rim.x, rim.y));
    vec3 c;
    float alpha = 1.;
    if (view.y < 0.) {
      c = vec3(.012, .13, .22);
      if (mirrored > .5) {
        vec4 q = mirrorMatrix * vec4(waterPoint + vec3(slope.x, 0., slope.y) * 9., 1.);
        c = texture2D(mirror, q.xy / q.w).rgb * vec3(.70, .93, 1.);
      }
      // Steep facets let the lamps through.
      float lamp = smoothstep(.035, .13, slope.y + .3 * slope.x);
      c += vec3(.20, .48, .58) * lamp * .55;
    } else {
      vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
      float fresnel = .02 + .98 * pow(1. - max(dot(view, n), 0.), 5.);
      vec3 r = reflect(-view, n);
      float lamp = smoothstep(.93, .995, r.y);
      c = mix(vec3(.01, .10, .15), vec3(.30, .52, .60), fresnel) + lamp * vec3(.6, .75, .8);
      alpha = clamp(.14 + fresnel + lamp * .4, 0., 1.);
    }
    c += vec3(.16, .32, .36) * meniscus;
    gl_FragColor = vec4(c, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const shafts = /* glsl */ `
  uniform float seconds;
  varying vec2 vUv;
  void main() {
    float y = vUv.y;
    float x = vUv.x + (y - 1.) * .10;
    float a = sin(23. * x + 1.7 * sin(9. * x + seconds * .11) + seconds * .07);
    float b = sin(61. * x - seconds * .13 + 1.3 * cos(17. * x));
    float strength = smoothstep(-.4, 1.5, a + .45 * b) * y * y;
    float fade = smoothstep(0., .2, min(vUv.x, 1. - vUv.x));
    // The shafts lie on a plane, so fade them out when it is seen from above.
    fade *= 1. - smoothstep(9., 17., cameraPosition.y);
    gl_FragColor = vec4(.45, .85, 1., strength * fade * .075);
  }
`;

const motes = /* glsl */ `
  uniform float seconds;
  uniform float pixelHeight;
  varying float alpha;
  varying float bubble;
  attribute float radius;
  void main() {
    vec3 p = position;
    bubble = step(.001, radius);
    if (bubble > 0.) {
      // Air stones behind the reef. Larger bubbles overtake the smaller ones.
      float travel = mod(p.y + seconds * (1.24 + radius*15.), 17.);
      p.y = travel - 7.75;
      p.x += travel * .045 * sin(p.z*3. + seconds*.88) + .17*sin(p.y*2.1 + p.z);
      p.z += .2*cos(p.y + seconds);
      alpha = .55 * smoothstep(0.,1.,travel) * (1. - smoothstep(16.4,17.,travel));
    } else {
      p.y = mod(p.y + seconds*(.08 + .04*sin(p.z*4.)), 18.) - 8.8;
      p.x += .46 * sin(p.z + seconds*.4 + p.y*.3);
      alpha = .07 + .05 * sin(p.x*3. + seconds + p.y);
    }
    vec4 mv = modelViewMatrix * vec4(p,1.);
    gl_Position = projectionMatrix * mv;
    float scale = pixelHeight * projectionMatrix[1][1] / -mv.z;
    gl_PointSize = clamp(scale * max(.029, radius), 1., 22.);
  }
`;

export function WaterSurface({ mirror }: { mirror: MirrorUniforms }) {
  const uniforms = useMemo(() => ({ ...mirror, seconds: new Uniform(0) }), [mirror]);
  useFrame((_, dt) => { uniforms.seconds.value += Math.min(dt, .1); });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={WATER_LEVEL} renderOrder={2}>
      <planeGeometry args={[29.9, 19.9, 96, 64]} />
      <shaderMaterial
        uniforms={uniforms} vertexShader={surfaceVertex} fragmentShader={surfaceFragment}
        side={DoubleSide} transparent
      />
    </mesh>
  );
}

/** Light shafts, bubbles and suspended particles. */
export function WaterColumn({ lowDetail }: { lowDetail: boolean }) {
  const height = useThree(state => state.size.height * state.viewport.dpr);
  const uniforms = useMemo(() => ({ seconds: new Uniform(0), pixelHeight: new Uniform(0) }), []);
  const particles = useMemo(() => {
    const points = new Float32Array(800 * 3);
    const radii = new Float32Array(800);
    for (let i = 0; i < points.length; i += 3) {
      const index = i / 3;
      if (index % 9 === 0) {
        radii[index] = .025 + .06 * Math.random() ** 2;
        points[i] = -12.6 + Math.random() * .7;
        points[i + 1] = Math.random() * 17;
        points[i + 2] = Math.random() * .8 - 6.6;
        continue;
      }
      points[i] = (Math.random() - .5) * 28;
      points[i + 1] = Math.random() * 18;
      points[i + 2] = (Math.random() - .5) * 19;
    }
    return { points, radii };
  }, []);
  useFrame((_, dt) => {
    uniforms.seconds.value += Math.min(dt, .1);
    uniforms.pixelHeight.value = height;
  });

  return (
    <group>
      <mesh position={[0, 0, -1]}>
        <planeGeometry args={[30, 18.7]} />
        <shaderMaterial
          uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
          `}
          fragmentShader={shafts}
        />
      </mesh>
      <points>
        <bufferGeometry drawRange={{ start: 0, count: lowDetail ? 240 : 800 }}>
          <bufferAttribute attach="attributes-position" args={[particles.points, 3]} />
          <bufferAttribute attach="attributes-radius" args={[particles.radii, 1]} />
        </bufferGeometry>
        <shaderMaterial
          uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending}
          vertexShader={motes}
          fragmentShader={`
            varying float alpha;
            varying float bubble;
            void main() {
              vec2 p = gl_PointCoord - .5;
              float d = length(p);
              float rim = .55 * (1. - smoothstep(.0, .14, abs(d - .38)));
              float glint = 1. - smoothstep(.06, .22, length(p + vec2(.11,.22)));
              float light = mix(1. - smoothstep(.04,.5,d), rim + glint, bubble);
              gl_FragColor = vec4(.72,.95,1.,alpha * light);
            }
          `}
        />
      </points>
    </group>
  );
}
