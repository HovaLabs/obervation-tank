export interface LabelBox {
  x: number;
  /** Vertical center. */
  y: number;
  width: number;
  height: number;
}

const SPACING = 3;
const GAP = 8;

/** On narrow screens a long URL may not fit on either side of an inflated fish. */
export function placeLabel(box: LabelBox, x: number, y: number, reach: number, viewportWidth: number) {
  const offset = reach + GAP;
  box.y = y;
  if (x + offset + box.width <= viewportWidth - GAP) {
    box.x = x + offset;
  } else if (x - offset - box.width >= GAP) {
    box.x = x - offset - box.width;
  } else {
    box.x = Math.max(GAP, Math.min(x - box.width / 2, viewportWidth - GAP - box.width));
    const above = y - offset - box.height / 2;
    box.y = above >= GAP + box.height / 2 ? above : y + offset + box.height / 2;
  }
}

/** Closest vertical center to `box.y` where the box clears every placed label. */
export function clearY(box: LabelBox, placed: LabelBox[]): number {
  const neighbors = placed.filter(other =>
    box.x < other.x + other.width + SPACING && other.x < box.x + box.width + SPACING);
  const separation = (other: LabelBox) => (box.height + other.height) / 2 + SPACING;
  return [box.y, ...neighbors.flatMap(other => [
    other.y - separation(other), other.y + separation(other),
  ])]
    .filter(y => neighbors.every(other => Math.abs(y - other.y) >= separation(other) - 0.01))
    .sort((a, b) => Math.abs(a - box.y) - Math.abs(b - box.y))[0];
}
