import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, type RefObject } from "react";
import {
  HalfFloatType, Matrix4, PerspectiveCamera, Plane, Texture, Uniform, Vector3,
  WebGLRenderTarget, type Object3D,
} from "three";

export const WATER_LEVEL = 9.3;

// Seen from inside the water, the surface and the side panes are beyond the
// critical angle and act as mirrors. These planes face into the tank.
const planes = {
  surface: new Plane(new Vector3(0, -1, 0), WATER_LEVEL),
  left: new Plane(new Vector3(1, 0, 0), 14.96),
  right: new Plane(new Vector3(-1, 0, 0), 14.96),
};
type Side = keyof typeof planes;

export interface MirrorUniforms {
  [name: string]: Uniform;
  mirror: Uniform<Texture | null>;
  mirrorMatrix: Uniform<Matrix4>;
  mirrored: Uniform<number>;
}
export type Mirrors = Record<Side, MirrorUniforms>;

const bias = new Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
const target = new Vector3();

function reflectCamera(source: PerspectiveCamera, plane: Plane, camera: PerspectiveCamera) {
  const reflect = (p: Vector3) => p.addScaledVector(plane.normal, -2 * plane.distanceToPoint(p));
  source.getWorldDirection(target).add(source.position);
  camera.position.copy(reflect(camera.position.copy(source.position)));
  camera.up.set(0, 1, 0).applyQuaternion(source.quaternion).reflect(plane.normal);
  camera.lookAt(reflect(target));
  camera.updateMatrixWorld();
  camera.projectionMatrix.copy(source.projectionMatrix);
  camera.projectionMatrixInverse.copy(source.projectionMatrixInverse);
}

/**
 * Render the tank's planar reflections, with everything in `exterior` hidden
 * and the approximate surfaces in `standIn` shown in its place.
 */
export function useMirrors(
  exterior: RefObject<Object3D | null>, standIn: RefObject<Object3D | null>, enabled: boolean, fullScreen: boolean,
): Mirrors {
  const size = useThree(state => state.size);
  const dpr = useThree(state => state.viewport.dpr);
  const rig = useMemo(() => {
    const create = () => ({
      buffer: new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 }),
      uniforms: {
        mirror: new Uniform<Texture | null>(null),
        mirrorMatrix: new Uniform(new Matrix4()),
        mirrored: new Uniform(0),
      } as MirrorUniforms,
    });
    return {
      camera: new PerspectiveCamera(),
      sides: { surface: create(), left: create(), right: create() },
      frame: 0,
    };
  }, []);

  useEffect(() => {
    const scale = dpr * .6;
    for (const { buffer } of Object.values(rig.sides)) {
      buffer.setSize(Math.ceil(size.width * scale), Math.ceil(size.height * scale));
    }
  }, [rig, size, dpr]);

  useEffect(() => () => {
    for (const { buffer } of Object.values(rig.sides)) buffer.dispose();
  }, [rig]);

  useFrame(({ gl, scene, camera }) => {
    // The side panes take turns, which halves their cost.
    const pane = rig.frame++ % 2 ? "left" : "right";
    for (const side of Object.keys(planes) as Side[]) {
      const { buffer, uniforms } = rig.sides[side];
      const visible = enabled && (!fullScreen || side === "surface") && planes[side].distanceToPoint(camera.position) > 0;
      if (!visible) uniforms.mirrored.value = 0;
      if (!visible || !exterior.current || !standIn.current) continue;
      if (side !== "surface" && side !== pane && uniforms.mirrored.value) continue;

      reflectCamera(camera as PerspectiveCamera, planes[side], rig.camera);
      const shadows = gl.shadowMap.autoUpdate;
      exterior.current.visible = false;
      standIn.current.visible = true;
      gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(buffer);
      gl.render(scene, rig.camera);
      gl.setRenderTarget(null);
      gl.shadowMap.autoUpdate = shadows;
      exterior.current.visible = true;
      standIn.current.visible = false;

      uniforms.mirror.value = buffer.texture;
      uniforms.mirrorMatrix.value.copy(bias)
        .multiply(rig.camera.projectionMatrix).multiply(rig.camera.matrixWorldInverse);
      uniforms.mirrored.value = 1;
    }
  });

  return useMemo(() => ({
    surface: rig.sides.surface.uniforms,
    left: rig.sides.left.uniforms,
    right: rig.sides.right.uniforms,
  }), [rig]);
}
