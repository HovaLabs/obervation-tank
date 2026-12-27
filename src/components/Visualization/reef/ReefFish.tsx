import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Group, Scene } from "three";
import type { RGBTuple } from "../../../utils/colorUtils";
import { FishLabel } from "../FishLabel";
import { fishReaction, type FishInteraction } from "../fishInteraction";
import type { Species } from "../fishSpecies";
import { buildFishGeometry } from "./fishGeometry";
import { createFishMaterials } from "./fishMaterial";
import { advanceSwimmer, createSwimmer, type Swimmer } from "./fishMotion";

interface ReefFishProps {
  id: string;
  fishType: Species;
  index: number;
  color: RGBTuple;
  hasError: boolean;
  preview?: boolean;
  lowDetail?: boolean;
  densityScale?: number;
  swimWidth?: number;
  interaction?: FishInteraction;
  endpointName?: string;
  endpointUrl?: string;
  onInteract?: () => void;
}

// All fish of the same species and detail level share vertex buffers.
const meshes = new Map<string, ReturnType<typeof buildFishGeometry> & { users: number }>();

const schools = new WeakMap<Scene, Set<Swimmer>>();

export function ReefFish({
  id, fishType: name, index, color, hasError, preview = false, lowDetail = false,
  densityScale = 1, swimWidth = 1, interaction, endpointName, endpointUrl, onInteract,
}: ReefFishProps) {
  const position = useRef<Group>(null);
  const pose = useRef<Group>(null);
  const swimmer = useMemo(() => createSwimmer(id, index, name), [id, index, name]);
  const scale = preview ? 1 : swimmer.size * densityScale;
  const inflation = useRef([0]);
  const reach = useRef(1.3 * scale);
  const scene = useThree(state => state.scene);
  const [distant, setDistant] = useState(false);
  const simplified = lowDetail || distant;
  useEffect(() => {
    if (preview) return;
    const school = schools.get(scene) ?? new Set<Swimmer>();
    schools.set(scene, school);
    school.add(swimmer);
    return () => { school.delete(swimmer); };
  }, [scene, swimmer, preview]);

  const mesh = useMemo(() => {
    const key = name + (simplified ? "-low" : "-high");
    if (!meshes.has(key)) meshes.set(key, { ...buildFishGeometry(name, simplified), users: 0 });
    return meshes.get(key)!;
  }, [name, simplified]);
  const materials = useMemo(() => createFishMaterials(name), [name]);
  useEffect(() => {
    mesh.users++;
    return () => {
      if (--mesh.users === 0) {
        mesh.body.dispose();
        mesh.fins.dispose();
      }
    };
  }, [mesh]);
  useEffect(() => () => {
    materials.body.dispose();
    materials.fins.dispose();
  }, [materials]);

  useFrame(({ clock, camera, size }, delta) => {
    if (!position.current || !pose.current) return;
    const { puff, burst, shimmy } = fishReaction(name, interaction, performance.now() / 1000);
    inflation.current[0] = puff;
    reach.current = (1.3 + 1.25 * puff) * scale;
    advanceSwimmer(swimmer, delta, hasError, preview, schools.get(scene), burst);
    if (!lowDetail && !preview) {
      const distance = camera.position.distanceTo(swimmer.position);
      const pixels = (1.8 + puff) * scale * size.height * camera.projectionMatrix.elements[5] / distance;
      // Hysteresis avoids swapping geometry back and forth at the boundary.
      if (!distant && pixels < 76) setDistant(true);
      else if (distant && pixels > 94) setDistant(false);
    }
    position.current.position.copy(swimmer.position);
    if (hasError) position.current.position.x += (swimmer.position.x > 0 ? -1 : 1) * burst;
    position.current.position.x *= swimWidth;
    pose.current.rotation.set(swimmer.roll, swimmer.yaw + shimmy, swimmer.pitch, "YZX");
    const { uniforms } = materials;
    uniforms.fishTime.value = clock.elapsedTime;
    uniforms.beat.value = swimmer.beat;
    uniforms.stroke.value = swimmer.stroke;
    uniforms.effort.value = swimmer.effort;
    uniforms.accent.value.setRGB(...color).convertSRGBToLinear();
  });

  return (
    <group ref={position} dispose={null}>
      <group
        ref={pose}
        scale={scale}
        onClick={preview ? undefined : event => {
          if (event.delta > 5) return;
          event.stopPropagation();
          onInteract?.();
        }}
      >
        <mesh
          args={[mesh.body, materials.body]}
          morphTargetInfluences={name === "pufferfish" ? inflation.current : undefined}
          castShadow={!preview && !simplified}
        />
        <mesh
          args={[mesh.fins, materials.fins]}
          morphTargetInfluences={name === "pufferfish" ? inflation.current : undefined}
        />
      </group>
      {!preview && (
        <FishLabel
          name={endpointName}
          url={interaction?.showLabel && endpointUrl !== endpointName ? endpointUrl : undefined}
          reach={reach}
        />
      )}
    </group>
  );
}
