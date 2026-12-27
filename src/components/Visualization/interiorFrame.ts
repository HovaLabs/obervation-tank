import { MathUtils, type Vector3 } from "three";
import type { AquariumMode } from "../../context/AquariumModeContext";

// Look straight through the clear part of the front pane. Stay below the
// waterline and above the cross section of sand along the front of the reef.
export function interiorFrame(mode: AquariumMode, aspect: number) {
  const reef = mode === "realistic";
  const fov = reef ? 22 : 26;
  const centerY = reef ? 0.65 : 0.1;
  const halfHeight = reef ? 8.35 : 8.6;
  const slope = Math.tan(fov * Math.PI / 360);
  const distance = 10.2 + halfHeight / slope;
  // Continue the scenery past both screen edges, even at the far wall.
  // On phones, crop the outer shelves instead of squeezing them too thin.
  const sceneryWidth = Math.max(0.52, (distance + 10) * slope * aspect / 14.8);
  // Adjust the paths separately so the fish themselves keep their proportions.
  const fishScale = reef ? Math.min(1, Math.sqrt(aspect / 1.4)) : 1;
  const swimWidth = Math.max(0, (halfHeight * aspect - 1.3 * fishScale) / 13);
  return { fov, centerY, distance, slope, aspect, sceneryWidth, swimWidth, fishScale };
}

// Panning can reveal only as much as zooming in cropped from each edge.
// Move both points together so the view remains parallel to the front pane.
export function constrainPan(position: Vector3, target: Vector3, frame: ReturnType<typeof interiorFrame>) {
  const dy = Math.max(0, frame.distance - position.z) * frame.slope;
  const dx = dy * frame.aspect;
  target.x = MathUtils.clamp(target.x, -dx, dx);
  target.y = MathUtils.clamp(target.y, frame.centerY - dy, frame.centerY + dy);
  position.x = target.x;
  position.y = target.y;
}
