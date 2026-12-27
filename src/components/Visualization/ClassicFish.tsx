import { useAnimations, useGLTF } from "@react-three/drei";
import { ThreeEvent, useFrame, useGraph, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { BufferGeometry, Group, SkinnedMesh } from "three";
import { Color, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { buildClassicGeometry } from "./classicGeometry";
import patterns from "./classicFish.svg";
import { FishLabel } from "./FishLabel";
import { fishReaction, type FishInteraction } from "./fishInteraction";
import type { Species } from "./fishSpecies";
import { RGBTuple } from "../../utils/colorUtils";

interface ClassicFishProps {
  fishType: Species;
  color: RGBTuple;
  hasError?: boolean;
  index?: number;
  isPreview?: boolean;
  endpointName?: string;
  endpointUrl?: string;
  scale?: number;
  swimWidth?: number;
  interaction?: FishInteraction;
  onInteract?: () => void;
}

// The GLB is cached by Drei. Dispose only the derived meshes after their
// last swimmer or card has unmounted.
const variants = new Map<Species, { geometry: BufferGeometry; users: number }>();

function useClassicGeometry(source: BufferGeometry, kind: Species) {
  const variant = useMemo(() => {
    if (kind === "clownfish") return;
    const cached = variants.get(kind);
    if (cached) return cached;
    const entry = { geometry: buildClassicGeometry(source, kind), users: 0 };
    variants.set(kind, entry);
    return entry;
  }, [source, kind]);

  useEffect(() => {
    if (!variant) return;
    variant.users++;
    return () => {
      if (--variant.users === 0) {
        variant.geometry.dispose();
        variants.delete(kind);
      }
    };
  }, [variant, kind]);

  return variant?.geometry ?? source;
}

const MODEL_PATH = import.meta.env.BASE_URL + "assets/clownFish.glb";
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI / 2;
const PREVIEW_YAW = HALF_PI - 0.25;
const LERP_SPEED = 0.02;
const ROT_LERP_SPEED = 0.03;
// Half the length of a fish at scale 1.
const FISH_REACH = 10;

export function ClassicFish(props: ClassicFishProps) {
  // Props
  const {
    fishType: kind,
    color,
    hasError = false,
    index = 0,
    isPreview = false,
    endpointName,
    endpointUrl,
    interaction,
    onInteract,
    scale = 1,
    swimWidth = 1,
  } = props;

  // Refs
  const group = useRef<Group>(null);
  const inflation = useRef([0]);
  const reach = useRef(FISH_REACH * scale);
  const motion = useRef({
    pos: new Vector3(0, 0, 0),
    rotY: isPreview ? PREVIEW_YAW : 0,
    rotZ: isPreview && hasError ? Math.PI : 0,
    targetY: (index % 10) * 1.5 - 5,
    targetRotZ: isPreview && hasError ? Math.PI : 0,
    baseY: (index % 10) * 1.5 - 5,
    radiusFac: 0.01,
    dirSwitch: false,
    isRecovering: false,
    prevHasError: hasError,
  });

  // Hooks & derived values
  const { scene, materials, animations } = useGLTF(MODEL_PATH);
  const atlas = useLoader(TextureLoader, patterns);
  const clonedScene = useMemo(() => clone(scene), [scene]);
  const { nodes } = useGraph(clonedScene);
  const fish = nodes.Object_7 as SkinnedMesh;
  const { actions, names } = useAnimations(animations, group);
  const geometry = useClassicGeometry(fish.geometry, kind);
  const customMaterial = useMemo(() => {
    const base = materials.fishclown as MeshStandardMaterial;
    const tinted = base.clone();
    tinted.color = new Color(...color);
    if (kind === "clownfish") return tinted;

    const body = base.clone();
    atlas.colorSpace = SRGBColorSpace;
    body.map = atlas;
    if (kind === "lionfish") body.alphaTest = 0.5;
    tinted.map = null;
    tinted.color.convertSRGBToLinear();
    return [body, tinted];
  }, [kind, color[0], color[1], color[2], materials, atlas]);

  useEffect(() => () => {
    if (Array.isArray(customMaterial)) customMaterial.forEach(mat => mat.dispose());
    else customMaterial.dispose();
  }, [customMaterial]);
  useEffect(() => () => fish.skeleton.dispose(), [fish]);

  // Initialize position on mount
  useEffect(() => {
    const m = motion.current;
    if (isPreview) return;
    m.radiusFac = Math.random() * 0.005 + 0.005;
    m.pos.set(20 * (Math.random() - 0.5), m.baseY, 10 * (Math.random() - 0.5));
    m.targetY = m.baseY;
    m.rotY = Math.random() * TWO_PI;
  }, [isPreview]);

  // Handle error state changes
  useEffect(() => {
    const m = motion.current;
    if (isPreview) {
      m.rotZ = hasError ? Math.PI : 0;
      m.targetRotZ = hasError ? Math.PI : 0;
      return;
    }

    const wasError = m.prevHasError;
    m.prevHasError = hasError;

    if (hasError) {
      m.targetY = 8;
      m.targetRotZ = Math.PI;
      m.isRecovering = false;
    } else if (wasError) {
      m.isRecovering = true;
      m.targetRotZ = 0;
    } else {
      m.targetY = m.baseY;
      m.targetRotZ = 0;
    }
  }, [hasError, isPreview]);

  // Control animation based on error state
  useEffect(() => {
    const action = actions[names[0]];
    if (!action) return;

    if (hasError && !motion.current.isRecovering) {
      action.fadeOut(0.5);
    } else {
      action.reset().fadeIn(0.5).play();
    }
    return () => {
      action?.fadeOut(0.5);
    };
  }, [actions, names, hasError]);

  useFrame((_, delta) => {
    const m = motion.current;
    const g = group.current;
    if (!g) return;

    // Interpolate rotation
    m.rotZ += (m.targetRotZ - m.rotZ) * ROT_LERP_SPEED;
    g.rotation.y = m.rotY;
    g.rotation.z = m.rotZ;

    if (isPreview) return;
    const { puff, burst, shimmy } = fishReaction(kind, interaction, performance.now() / 1000);
    inflation.current[0] = puff;
    reach.current = (FISH_REACH + 4 * puff) * scale;
    g.rotation.y += shimmy;
    const action = actions[names[0]];
    if (action) action.timeScale = 1 + 2 * burst;

    // Handle recovery: wait until upright before swimming down
    if (m.isRecovering && Math.abs(m.rotZ) < 0.1) {
      m.targetY = m.baseY;
      m.isRecovering = false;
    }

    // Interpolate Y position
    m.pos.y += (m.targetY - m.pos.y) * LERP_SPEED;

    // Only swim when healthy and not recovering
    if (!hasError && !m.isRecovering) {
      if (Math.abs(m.rotY) >= TWO_PI) {
        m.dirSwitch = !m.dirSwitch;
        m.rotY = 0;
      }
      // Integrate the arc exactly, including the faster kick, so repeated
      // clicks don't make the center of the swimming loop drift.
      const radius = (m.dirSwitch ? 1 : -1) * 0.01 / m.radiusFac;
      const distance = (0.6 + 3.9 * burst) * Math.min(delta, 0.1);
      const next = Math.max(-TWO_PI, Math.min(TWO_PI, m.rotY + distance / radius));
      m.pos.x += radius * (Math.cos(m.rotY) - Math.cos(next));
      m.pos.z += radius * (Math.sin(next) - Math.sin(m.rotY));
      m.rotY = next;
    }

    g.position.copy(m.pos);
    if (hasError) g.position.x += (m.pos.x > 0 ? -1 : 1) * burst;
    g.position.x *= swimWidth;
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isPreview || e.delta > 5) return;
    e.stopPropagation();
    onInteract?.();
  };

  return (
    <group ref={group} scale={scale} dispose={null} onClick={handleClick}>
      {!isPreview && (
        <FishLabel
          name={endpointName}
          url={interaction?.showLabel && endpointUrl !== endpointName ? endpointUrl : undefined}
          reach={reach}
        />
      )}
      <group name={kind}>
        <group name="modelOrientation" rotation={[-HALF_PI, 0, 0]}>
          <group name="fbxRoot" rotation={[HALF_PI, 0, 0]}>
            <group name="armatureContainer">
              <group name="skeletonRoot">
                <group name="meshGroup">
                  <primitive object={nodes._rootJoint} />
                  <group
                    name="meshOffset"
                    position={[0, 0.14, -2.21]}
                    rotation={[-HALF_PI, 0, 0]}
                  />
                  <group
                    name="fishBody"
                    position={[0, 0.14, -2.21]}
                    rotation={[-HALF_PI, 0, 0]}
                  />
                  <skinnedMesh
                    name="classicFishMesh"
                    args={[geometry, customMaterial]}
                    boundingSphere={kind === "pufferfish" ? geometry.boundingSphere! : undefined}
                    morphTargetInfluences={kind === "pufferfish" ? inflation.current : undefined}
                    skeleton={fish.skeleton}
                  />
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

useGLTF.preload(MODEL_PATH);
