import React, { lazy, Suspense } from "react";
import { View } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import type { Species } from "./fishSpecies";
import { ClassicFish } from "./ClassicFish";
import { RGBTuple } from "../../utils/colorUtils";
import { useAquariumMode } from "../../context/AquariumModeContext";

const ReefFish = lazy(() => import("./reef/ReefFish").then(m => ({ default: m.ReefFish })));

interface FishPreviewProps {
  id: string;
  fishType: Species;
  color: RGBTuple;
  hasError?: boolean;
  scale?: number;
}

// Share a single WebGL context across the visible cards, even for large imports.
export function FishPreviewCanvas() {
  const { mode } = useAquariumMode();
  return (
    <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
      <Canvas
        style={{ pointerEvents: "none" }}
        camera={mode === "realistic"
          ? { position: [0, 0, 5], fov: 40 }
          : { position: [0, 0, 8], fov: 50 }}
        dpr={[1, 1.5]}
      >
        <View.Port />
      </Canvas>
    </div>
  );
}

export function FishPreview({
  id, fishType, color, hasError = false, scale = 0.35,
}: FishPreviewProps): React.ReactElement {
  const { mode } = useAquariumMode();
  return (
    <View className="h-full w-full">
      <Suspense fallback={null}>
        {mode === "realistic" ? (
          <>
            <hemisphereLight args={["#efffff", "#8abac4", 1.4]} />
            <directionalLight position={[-4, 7, 4]} intensity={2.5} />
            <directionalLight position={[3, 0, 4]} intensity={1} />
            <ReefFish id={id} fishType={fishType} index={0} color={color} hasError={hasError} preview lowDetail />
          </>
        ) : (
          <>
            <ambientLight intensity={1.6} />
            <pointLight position={[5, 5, 5]} intensity={40} />
            <ClassicFish fishType={fishType} scale={scale} color={color} hasError={hasError} isPreview />
          </>
        )}
      </Suspense>
    </View>
  );
}
