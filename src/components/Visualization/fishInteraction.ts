import type { Species } from "./fishSpecies";

export interface FishInteraction {
  showLabel: boolean;
  clickedAt: number;
  initialPuff: number;
}

// Use seconds on the same monotonic clock in both tanks. Deflation continues
// across a mode change or a pause in rendering, independent of frame rate.
const INFLATE_SECONDS = 0.35;
const DEFLATE_SECONDS = 60;
const SHIMMY_SECONDS = 0.95;
const resting = { puff: 0, shimmy: 0, burst: 0 };

function inflation(interaction: FishInteraction, elapsed: number) {
  if (elapsed < INFLATE_SECONDS) {
    const remaining = 1 - elapsed / INFLATE_SECONDS;
    return 1 - (1 - interaction.initialPuff) * remaining ** 3;
  }
  return Math.max(0, 1 - (elapsed - INFLATE_SECONDS) / DEFLATE_SECONDS);
}

export function clickFish(previous: FishInteraction | undefined, now: number): FishInteraction {
  return {
    showLabel: !previous?.showLabel,
    clickedAt: now,
    initialPuff: previous ? inflation(previous, now - previous.clickedAt) : 0,
  };
}

export function fishReaction(kind: Species, interaction: FishInteraction | undefined, now: number) {
  if (!interaction) return resting;
  const elapsed = Math.max(0, now - interaction.clickedAt);
  if (kind === "pufferfish") {
    if (elapsed >= INFLATE_SECONDS + DEFLATE_SECONDS) return resting;
    return { ...resting, puff: inflation(interaction, elapsed) };
  }
  if (elapsed >= SHIMMY_SECONDS) return resting;
  // A quick tail kick followed by a glide. Accelerate along the existing
  // swim path so repeated clicks cannot push a fish through the tank wall.
  const t = elapsed / SHIMMY_SECONDS;
  const burst = 6.75 * t * (1 - t) ** 2;
  const shimmy = Math.sin(t * Math.PI * 7) * (1 - t) * 0.48;
  return { puff: 0, shimmy, burst };
}
