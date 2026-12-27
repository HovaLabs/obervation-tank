import { Environment, PerformanceMonitor } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { DataTexture, EquirectangularReflectionMapping, Fog, type Group } from "three";
import { useEndpoints } from "../../../context/EndpointContext";
import { isFishDown } from "../../../utils/fishStatus";
import { interiorFrame } from "../interiorFrame";
import { speciesFor } from "../fishSpecies";
import type { TankProps } from "../Aquarium";
import { ReefDecor } from "./ReefDecor";
import { ReefFish } from "./ReefFish";
import { useMirrors } from "./mirrors";
import { BackWalls, SecondBounce, TankShell } from "./TankShell";
import { WaterColumn, WaterSurface } from "./Water";

// An equirectangular light rig gives the glass and scales soft overhead and
// side reflections. Disposing the source also releases Three's filtered map.
function studioMap(height: number) {
  const width = height * 2;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const overhead = Math.pow(y / height, 6);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const panel = (Math.abs(u - .46) < .02 || Math.abs(u - .94) < .035)
        && y > height * .4 && y < height * .73;
      const light = panel ? .8 : overhead;
      const index = (y * width + x) * 4;
      pixels[index] = 175 * light;
      pixels[index + 1] = 219 * light + 5;
      pixels[index + 2] = 244 * light + 10;
      pixels[index + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, width, height);
  texture.mapping = EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}

function ReefLighting({ lowDetail }: { lowDetail: boolean }) {
  const fog = useRef<Fog>(null);
  const map = useMemo(() => studioMap(lowDetail ? 128 : 512), [lowDetail]);
  useEffect(() => () => map.dispose(), [map]);

  useFrame(({ camera }) => {
    if (!fog.current) return;
    // Absorption starts at the near wall, independent of the camera's zoom.
    const distance = camera.position.length();
    fog.current.near = Math.max(0, distance - 9);
    fog.current.far = fog.current.near + 62;
  });

  const shadowSize = lowDetail ? 512 : 2048;
  return (
    <>
      <fog ref={fog} attach="fog" args={["#04486e", 40, 102]} />
      <hemisphereLight args={["#cfeaff", "#4f6660", .8]} />
      <directionalLight
        key={shadowSize}
        castShadow
        color="#eef7ff"
        position={[-7, 25, 6]}
        intensity={3.6}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-19}
        shadow-camera-right={19}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-intensity={0.85}
        shadow-radius={3}
        shadow-normalBias={0.035}
        shadow-bias={-0.0002}
      />
      <directionalLight position={[3, 4, 14]} color="#cfe6ff" intensity={0.55} />
      <Environment map={map} environmentIntensity={0.55} />
    </>
  );
}

interface ReefTankProps extends TankProps {
  lowDetail: boolean;
  onDecline: () => void;
}

export default function ReefTank({ fullScreen, interactions, interact, showNames, lowDetail, onDecline }: ReefTankProps) {
  const { endpoints, endpointStatuses, hslToRgb } = useEndpoints();
  const aspect = useThree(state => state.size.width / state.size.height);
  const frame = interiorFrame("realistic", aspect);
  const standIn = useRef<Group>(null);
  const exterior = useRef<Group>(null);
  const mirrors = useMirrors(exterior, standIn, !lowDetail, fullScreen);
  // Keep projected fish area roughly constant as a large school grows.
  const densityScale = Math.max(0.42, Math.sqrt(12 / Math.max(12, endpoints.length)));

  return (
    <>
      {/* Only step down after sustained slow frames. Avoid oscillating on marginal devices. */}
      {!lowDetail && (
        <PerformanceMonitor bounds={() => [32, 60]} onDecline={onDecline} />
      )}
      <ReefLighting lowDetail={lowDetail} />
      <group scale-x={fullScreen ? frame.sceneryWidth : 1}>
        <BackWalls />
        <WaterColumn lowDetail={lowDetail} />
        <group ref={standIn} visible={false}><SecondBounce /></group>
        <group ref={exterior}>
          <group visible={!fullScreen}><TankShell mirrors={mirrors} /></group>
          <WaterSurface mirror={mirrors.surface} />
        </group>
        <ReefDecor lowDetail={lowDetail} />
      </group>
      {endpoints.map(({ id, url, description, color, fishType, randomSpecies }, index) => (
        <ReefFish
          key={id}
          id={id}
          fishType={speciesFor(id, fishType, randomSpecies)}
          index={index}
          densityScale={fullScreen ? densityScale * frame.fishScale : densityScale}
          swimWidth={fullScreen ? frame.swimWidth : 1}
          color={hslToRgb(color)}
          hasError={isFishDown(endpointStatuses[id])}
          endpointName={showNames ? description || url : undefined}
          endpointUrl={url}
          interaction={interactions.get(id)}
          onInteract={() => interact(id)}
          lowDetail={lowDetail}
        />
      ))}
    </>
  );
}
