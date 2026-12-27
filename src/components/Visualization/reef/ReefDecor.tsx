import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Uniform } from "three";
import { makePebbles, makeReef, makeSand } from "./reefGeometry";
import { createReefMaterial } from "./reefMaterial";
import { createReefTexture } from "./reefTexture";

export function ReefDecor({ lowDetail }: { lowDetail: boolean }) {
  const bed = useMemo(() => {
    const time = new Uniform(0);
    const texture = createReefTexture();
    return {
      time, texture, sand: makeSand(), pebbles: makePebbles(),
      substrate: createReefMaterial("SAND", time, texture, lowDetail),
      limestone: createReefMaterial("ROCK", time, texture, lowDetail),
      polyps: createReefMaterial("CORAL", time, texture, lowDetail),
    };
  }, [lowDetail]);
  const reef = useMemo(() => makeReef(lowDetail), [lowDetail]);
  useFrame((_, delta) => { bed.time.value += delta; });

  useEffect(() => () => {
    bed.texture.dispose();
    bed.substrate.dispose();
    bed.limestone.dispose();
    bed.polyps.dispose();
    bed.sand.dispose();
    bed.pebbles.dispose();
    bed.pebbles.geometry.dispose();
    bed.pebbles.material.dispose();
  }, [bed]);

  useEffect(() => () => {
    reef.rocks.dispose();
    reef.coral.dispose();
  }, [reef]);

  return (
    <group dispose={null}>
      <mesh geometry={bed.sand} material={bed.substrate} receiveShadow />
      <primitive object={bed.pebbles} receiveShadow />
      <mesh geometry={reef.rocks} material={bed.limestone} castShadow receiveShadow />
      <mesh geometry={reef.coral} material={bed.polyps} castShadow={!lowDetail} receiveShadow />
    </group>
  );
}
