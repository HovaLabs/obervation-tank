import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ComponentRef } from "react";
import { MOUSE, TOUCH, Vector3 } from "three";
import type { AquariumMode } from "../../context/AquariumModeContext";
import { constrainPan, interiorFrame } from "./interiorFrame";

interface View {
  position: Vector3;
  target: Vector3;
  fit: number;
}

const CLASSIC_POSITION = new Vector3(0, 17, 55);

export function TankCamera({ mode, fullScreen }: { mode: AquariumMode; fullScreen: boolean }) {
  const camera = useThree(state => state.camera);
  const { width, height } = useThree(state => state.size);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const views = useRef<Partial<Record<AquariumMode, View>>>({});

  const frame = interiorFrame(mode, width / height);
  const { fov, centerY, distance } = frame;

  // OrbitControls updates at -1. Limit panning before reflections and labels
  // render, so even a fast drag cannot expose the outside of the tank.
  useFrame(() => {
    const orbit = controls.current;
    if (fullScreen && orbit) constrainPan(camera.position, orbit.target, frame);
  }, -0.5);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit || !("fov" in camera)) return;

    if (fullScreen) {
      // An independent view leaves the saved orbit untouched on entry and resize.
      camera.fov = fov;
      camera.updateProjectionMatrix();
      orbit.target.set(0, centerY, 0);
      camera.position.set(0, centerY, distance);
      orbit.update();
      return;
    }

    const reef = mode === "realistic";
    camera.fov = reef ? 35 : 75;
    camera.updateProjectionMatrix();

    // Fit the front pane (z=10) inside the viewport, allowing for the toolbar.
    const topInset = width < 640 ? 120 : 76;
    const availableHeight = Math.max(height * 0.5, height - topInset - 24);
    const halfHeight = Math.max(16.3 * height / width, 12.3, 10.7 * height / availableHeight);
    const slope = Math.tan(camera.fov * Math.PI / 360);
    const fit = reef ? 10 + halfHeight / slope : 1;
    const saved = views.current[mode];
    if (saved) {
      orbit.target.copy(saved.target);
      camera.position.copy(saved.position).sub(saved.target)
        .multiplyScalar(fit / saved.fit).add(saved.target);
    } else if (reef) {
      const offset = Math.min(2.9, halfHeight * (topInset - 24) / height) - 1.15;
      orbit.target.set(0, offset, 0);
      camera.position.set(0, offset + fit * 0.085, fit);
    } else {
      orbit.target.set(0, 0, 0);
      camera.position.copy(CLASSIC_POSITION);
    }
    orbit.update();
    return () => {
      views.current[mode] = {
        position: camera.position.clone(), target: orbit.target.clone(), fit,
      };
    };
  }, [mode, fullScreen, camera, width, height, fov, centerY, distance]);

  return (
    <OrbitControls
      key={fullScreen ? "interior" : "orbit"}
      ref={controls}
      enableRotate={!fullScreen}
      minDistance={fullScreen ? 14 : 0}
      maxDistance={fullScreen ? distance : Infinity}
      touches={{ ONE: fullScreen ? TOUCH.PAN : TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      rotateSpeed={0.5}
      zoomSpeed={0.5}
      mouseButtons={{ LEFT: fullScreen ? MOUSE.PAN : MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
    />
  );
}
