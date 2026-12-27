import { interiorFrame } from "./interiorFrame";
import { TankCamera } from "./TankCamera";
import { useAquariumMode } from "../../context/AquariumModeContext";
import { isFishDown } from "../../utils/fishStatus";
import { Canvas, useThree } from "@react-three/fiber";
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DoubleSide } from "three";
import type { Mesh } from "three";
import { buildClassicCoral } from "./classicCoral";
import { ClassicFish } from "./ClassicFish";
import { clickFish, type FishInteraction } from "./fishInteraction";
import { speciesFor } from "./fishSpecies";
import { useEndpoints } from "../../context/EndpointContext";

interface BoxProps {
  position: [number, number, number];
  scale: [number, number, number];
  color: [number, number, number];
  opacity?: number;
}

function Box(props: BoxProps): React.ReactElement {
  const boxRef = useRef<Mesh>(null);

  return (
    <mesh ref={boxRef} position={props.position} scale={props.scale}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color={props.color}
        opacity={props.opacity || 1}
        transparent={props.opacity ? true : false}
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

interface PlaneProps {
  position: [number, number, number];
  scale?: [number, number, number];
  size: [number, number];
  color: [number, number, number];
  opacity?: number;
}

function Plane(props: PlaneProps): React.ReactElement {
  const planeRef = useRef<Mesh>(null);

  return (
    <mesh
      ref={planeRef}
      position={props.position}
      scale={props.scale}
      rotation={[Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={props.size} />
      <meshStandardMaterial
        color={props.color}
        opacity={props.opacity || 1}
        transparent={props.opacity ? true : false}
        metalness={1}
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

const ReefTank = lazy(() => import("./reef/ReefTank"));

export interface TankProps {
  fullScreen: boolean;
  interactions: ReadonlyMap<string, FishInteraction>;
  interact: (id: string) => void;
  showNames: boolean;
}

const DOUBLE_TAP_MS = 400;

interface AquariumProps {
  fullScreen?: boolean;
  /** Called after two quick clicks or taps that don't land on a fish. */
  onDoubleTapWater?: () => void;
}

export function Aquarium({ fullScreen = false, onDoubleTapWater }: AquariumProps): React.ReactElement {
  const { mode, showNames } = useAquariumMode();
  const [lowDetail, setLowDetail] = useState(false);
  const [interactions, setInteractions] = useState(new Map<string, FishInteraction>());
  const lastWaterTap = useRef(-Infinity);

  function tapWater(event: MouseEvent) {
    // Right clicks and native double clicks are reported here too.
    if (event.type !== "click") return;
    const isDouble = event.timeStamp - lastWaterTap.current < DOUBLE_TAP_MS;
    lastWaterTap.current = isDouble ? -Infinity : event.timeStamp;
    if (isDouble) onDoubleTapWater?.();
  }

  function interact(id: string) {
    lastWaterTap.current = -Infinity;
    const now = performance.now() / 1000;
    setInteractions(previous => {
      const next = new Map(previous);
      next.set(id, clickFish(previous.get(id), now));
      return next;
    });
  }

  return (
    <Canvas
      onPointerMissed={tapWater}
      camera={{ position: [0, 17, 55], fov: 75 }}
      shadows={mode === "realistic" && "percentage"}
      dpr={mode === "classic" ? [1, 2] : lowDetail ? 1 : [1, 1.75]}
    >
      <TankCamera mode={mode} fullScreen={fullScreen} />
      <Suspense fallback={null}>
        {mode === "realistic"
          ? <ReefTank
              fullScreen={fullScreen}
              interactions={interactions}
              interact={interact}
              showNames={showNames}
              lowDetail={lowDetail}
              onDecline={() => setLowDetail(true)}
            />
          : <ClassicTank fullScreen={fullScreen} interactions={interactions} interact={interact} showNames={showNames} />}
      </Suspense>
    </Canvas>
  );
}

function ClassicTank({ interactions, interact, showNames, fullScreen }: TankProps) {
  const aspect = useThree(state => state.size.width / state.size.height);
  const frame = interiorFrame("classic", aspect);
  const width = fullScreen ? frame.sceneryWidth : 1;
  // The coral sits closer than the far wall. Keep its outer branches in view.
  const coralWidth = fullScreen ? Math.max(0.52, aspect / 1.4) : 1;
  const { endpoints, endpointStatuses, hslToRgb } = useEndpoints();
  const coral = useMemo(buildClassicCoral, []);
  useEffect(() => () => coral.dispose(), [coral]);

  return (
    <>
      <pointLight
        position={[30 / 2, 20 / 2, 20 / 2]}
        color={[1, 1, 1]}
        intensity={80}
      />
      <pointLight
        position={[-30 / 2, 20 / 2, 20 / 2]}
        color={[1, 1, 1]}
        intensity={80}
      />
      <pointLight
        position={[30 / 2, 20 / 2, -20 / 2]}
        color={[1, 1, 1]}
        intensity={80}
      />
      <pointLight
        position={[-30 / 2, 20 / 2, -20 / 2]}
        color={[1, 1, 1]}
        intensity={80}
      />
      <pointLight position={[0, 0, 0]} color={[1, 1, 1]} intensity={80} />
      <pointLight
        position={[50, 50, 30]}
        color={[1, 1, 1]}
        intensity={80}
      />

      <ambientLight color={[1, 1, 1]} intensity={1} />

      <Suspense>
        {endpoints.map((endpoint, ind) => {
          const status = endpointStatuses[endpoint.id];
          const hasError = isFishDown(status);
          const colorRgb = hslToRgb(endpoint.color);

          return (
            <ClassicFish
              fishType={speciesFor(endpoint.id, endpoint.fishType, endpoint.randomSpecies)}
              scale={0.1}
              swimWidth={fullScreen ? frame.swimWidth : 1}
              index={ind}
              key={endpoint.id}
              color={colorRgb}
              hasError={hasError}
              endpointName={showNames ? endpoint.description || endpoint.url : undefined}
              endpointUrl={endpoint.url}
              interaction={interactions.get(endpoint.id)}
              onInteract={() => interact(endpoint.id)}
            />
          );
        })}
      </Suspense>

      <Box
        scale={[30 * width, 20, 20]}
        position={[0, 0, 0]}
        color={[0, 0.25, 0.5]}
        opacity={0.3}
      />

      <mesh position={[0, -10, 0]} geometry={coral} scale-x={coralWidth}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>

      <Plane
        color={[0, 0.2, 0.3]}
        size={[30 * width, 20]}
        position={[0, -10, 0]}
        opacity={0.8}
      />
    </>
  );
}
