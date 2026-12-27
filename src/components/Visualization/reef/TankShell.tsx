import { RoundedBox } from "@react-three/drei";
import { WATER_LEVEL, type MirrorUniforms, type Mirrors } from "./mirrors";

const dither = /* glsl */ `
  // A little noise hides 8-bit banding in the long, dark gradients.
  vec3 dither(vec3 c) {
    return c + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255.;
  }
`;

const worldVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 point;
  void main() {
    vUv = uv;
    point = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
  }
`;

// Blue film on the back pane, lit from above and absorbed with depth.
const film = /* glsl */ `
  vec3 waterColor(vec3 p) {
    // Above the waterline, continue as the surface's reflection of the film.
    float y = p.y > ${WATER_LEVEL.toFixed(2)} ? 2. * ${WATER_LEVEL.toFixed(2)} - p.y : p.y;
    float h = clamp((y + 9.) / 18.3, 0., 1.);
    vec3 c = mix(vec3(.0025, .016, .040), vec3(.005, .070, .175), smoothstep(0., .72, h));
    c = mix(c, vec3(.030, .25, .43), pow(h, 3.6));
    float spread = p.x / mix(12., 17., h);
    return c * mix(.36, 1.12, exp(-spread * spread));
  }
`;

const backFragment = /* glsl */ `
  varying vec3 point;
  ${film}
  ${dither}
  void main() {
    gl_FragColor = vec4(waterColor(point), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = dither(gl_FragColor.rgb);
  }
`;

const sideFragment = /* glsl */ `
  uniform sampler2D mirror;
  uniform mat4 mirrorMatrix;
  uniform float mirrored;
  varying vec3 point;
  ${film}
  ${dither}
  void main() {
    vec3 room = vec3(.002, .007, .012);
    vec3 c = waterColor(vec3(11., point.y, 0.)) * .55;
    if (mirrored > .5) {
      vec4 q = mirrorMatrix * vec4(point, 1.);
      vec3 reflection = texture2D(mirror, q.xy / q.w).rgb;
      // Refraction at the front pane flattens the angle, so the critical angle
      // is reached only when looking almost straight at a side pane.
      float facing = abs(normalize(cameraPosition - point).x) / 1.33;
      float strength = mix(.76, .09, smoothstep(.56, .70, facing));
      c = room + reflection * vec3(.80, .95, 1.) * strength;
    }
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = dither(gl_FragColor.rgb);
  }
`;

/** The film on the far pane, visible directly and in the reflections. */
export function BackWalls() {
  return (
    <>
      {[1, -1].map(sign => (
        <mesh key={sign} position={[0, -.3, -sign * 9.96]} rotation-y={sign === 1 ? 0 : Math.PI}>
          <planeGeometry args={[29.96, 19.3]} />
          <shaderMaterial vertexShader={worldVertex} fragmentShader={backFragment} />
        </mesh>
      ))}
    </>
  );
}

const paneFragment = /* glsl */ `
  varying vec3 point;
  ${film}
  void main() {
    gl_FragColor = vec4(waterColor(vec3(9., point.y, 0.)) * .8, 1.);
  }
`;

/**
 * Stands in for the mirrors while a reflection renders. It approximates the
 * second bounce, where one mirror is seen in another.
 */
export function SecondBounce() {
  return (
    <>
      {[1, -1].map(sign => (
        <group key={sign}>
          <mesh position={[0, 18.7, -sign * 9.96]} rotation-y={sign === 1 ? 0 : Math.PI}>
            <planeGeometry args={[29.96, 18.7]} />
            <shaderMaterial vertexShader={worldVertex} fragmentShader={backFragment} />
          </mesh>
          <mesh position={[sign * 14.96, 9, 0]} rotation-y={-sign * Math.PI / 2}>
            {/* Reach past the front pane, where ripples can bend the reflection. */}
            <planeGeometry args={[40, 38]} />
            <shaderMaterial vertexShader={worldVertex} fragmentShader={paneFragment} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function SidePane({ side, uniforms }: { side: 1 | -1; uniforms: MirrorUniforms }) {
  return (
    <mesh position={[side * 14.96, -.3, 0]} rotation-y={-side * Math.PI / 2}>
      <planeGeometry args={[19.96, 19.3]} />
      <shaderMaterial uniforms={uniforms} vertexShader={worldVertex} fragmentShader={sideFragment} />
    </mesh>
  );
}

// Low-iron panes with polished edges and a clear silicone seam.
function Glass() {
  return (
    <>
      <RoundedBox args={[30.28, 20.02, 20.28]} radius={.05} smoothness={2} renderOrder={5}>
        <meshStandardMaterial
          color="#0c1a1e" roughness={.04} metalness={0} envMapIntensity={.8}
          transparent opacity={.045} depthWrite={false} fog={false}
        />
      </RoundedBox>
      {[1, -1].map(side => (
        <group key={side}>
          <mesh position={[15.05 * side, 9.98, 0]}>
            <boxGeometry args={[.17, .05, 20.27]} />
            <meshStandardMaterial color="#5f8f8c" roughness={.2} fog={false} />
          </mesh>
          <mesh position={[0, 9.98, 10.05 * side]}>
            <boxGeometry args={[30.27, .05, .17]} />
            <meshStandardMaterial color="#5f8f8c" roughness={.2} fog={false} />
          </mesh>
          {[1, -1].map(end => (
            <mesh key={end} position={[15.05 * side, 0, 10.05 * end]}>
              <boxGeometry args={[.17, 19.96, .17]} />
              <meshStandardMaterial
                color="#2c5558" roughness={.18} transparent opacity={.8} fog={false}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

// A dim room. The tank is its main light source, so the stand catches a little
// of the blue glow and everything else falls away.
function Room() {
  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          depthWrite={false} depthTest={false}
          vertexShader={`
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }
          `}
          fragmentShader={`
            varying vec2 vUv;
            ${dither}
            void main() {
              vec2 p = (vUv - vec2(.5, .52)) * vec2(1.5, 1.25);
              vec3 c = mix(vec3(.0016, .0024, .0034), vec3(.0065, .017, .025), exp(-3.2 * dot(p, p)));
              gl_FragColor = vec4(c, 1.);
              #include <colorspace_fragment>
              gl_FragColor.rgb = dither(gl_FragColor.rgb);
            }
          `}
        />
      </mesh>
      <mesh position-y={-10.7} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[90, 70]} />
        <shaderMaterial
          transparent depthWrite={false} vertexShader={worldVertex}
          fragmentShader={`
            varying vec3 point;
            void main() {
              vec2 d = max(abs(point.xz) - vec2(15.3, 10.3), 0.);
              float r = length(d);
              float contact = exp(-2.4 * r);
              vec3 c = mix(vec3(.010, .040, .055) * exp(-.24 * r), vec3(0.), contact);
              gl_FragColor = vec4(c, max(contact, .85 * exp(-.14 * r)));
              #include <colorspace_fragment>
            }
          `}
        />
      </mesh>
    </>
  );
}

export function TankShell({ mirrors }: { mirrors: Mirrors }) {
  return (
    <>
      <Room />
      <SidePane side={-1} uniforms={mirrors.left} />
      <SidePane side={1} uniforms={mirrors.right} />
      <Glass />
      <RoundedBox args={[30.6, .62, 20.6]} position-y={-10.33} radius={.05} smoothness={2}>
        <meshStandardMaterial color="#0b0d0f" roughness={.42} fog={false} />
      </RoundedBox>
    </>
  );
}
