import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { MathUtils, Vector3, type Camera, type Object3D, type Scene } from "three";
import { clearY, placeLabel, type LabelBox } from "./labelLayout";

interface FishLabelProps {
  name?: string;
  url?: string;
  /** Distance from the fish's center to its nose or tail, in world units. */
  reach: RefObject<number>;
}

// Keep labels below the page controls, which start at z-index 50.
const Z_RANGE = [40, 0];
const center = new Vector3();
const edge = new Vector3();
// Visible labels in each scene. Each one avoids those before it.
const scenes = new WeakMap<Scene, Set<LabelBox>>();

export function FishLabel({ name, url, reach }: FishLabelProps) {
  const label = useRef<HTMLDivElement>(null);
  const box = useRef<LabelBox>({ x: 0, y: 0, width: 0, height: 0 });
  const nudge = useRef(0);
  const scene = useThree(state => state.scene);
  const visible = Boolean(name || url);

  useEffect(() => {
    if (!visible) return;
    const labels = scenes.get(scene) ?? new Set<LabelBox>();
    scenes.set(scene, labels);
    const own = box.current;
    labels.add(own);
    return () => { labels.delete(own); };
  }, [scene, visible]);

  // Offset along the camera's right axis, so the label stays beside the fish
  // from any angle and as it turns or floats belly-up.
  const beside = useCallback((
    anchor: Object3D, camera: Camera, size: { width: number; height: number }
  ) => {
    center.setFromMatrixPosition(anchor.matrixWorld);
    edge.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(reach.current).add(center);
    center.project(camera);
    edge.project(camera);
    const x = (center.x + 1) * size.width / 2;
    const fishReach = (edge.x - center.x) * size.width / 2;
    const own = box.current;
    if (label.current) {
      // Small fish get smaller names, within a readable range.
      label.current.style.fontSize = `${MathUtils.clamp(9 + fishReach / 8, 11, 14).toFixed(1)}px`;
      own.width = label.current.offsetWidth;
      own.height = label.current.offsetHeight;
    }
    placeLabel(own, x, (1 - center.y) * size.height / 2, fishReach, size.width);
    const placed: LabelBox[] = [];
    for (const other of scenes.get(scene) ?? []) {
      if (other === own) break;
      placed.push(other);
    }
    // Ease into the free spot so names glide past each other.
    nudge.current += (clearY(own, placed) - own.y - nudge.current) * 0.15;
    own.y += nudge.current;
    return [own.x, own.y];
  }, [reach, scene]);

  if (!visible) return null;

  return (
    <Html
      ref={label}
      calculatePosition={beside}
      zIndexRange={Z_RANGE}
      style={{ transform: "translateY(-50%)", pointerEvents: "none" }}
      className="w-max max-w-[min(18rem,60vw)] rounded-md bg-black/80 px-2 py-1 font-sans leading-snug text-white"
    >
      {name && <div className="truncate font-semibold">{name}</div>}
      {url && <div className="break-all">{url}</div>}
    </Html>
  );
}
