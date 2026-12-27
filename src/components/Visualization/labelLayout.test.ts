import { describe, expect, it } from "vitest";
import { clearY, placeLabel, type LabelBox } from "./labelLayout";

const box = (x: number, y: number): LabelBox => ({ x, y, width: 100, height: 20 });

it("keeps the URL clear as a pufferfish inflates on a phone", () => {
  const label = { ...box(0, 0), width: 180 };
  placeLabel(label, 150, 300, 30, 390);
  expect(label.x).toBeGreaterThan(180);
  placeLabel(label, 150, 300, 80, 390);
  expect(label.y + label.height / 2).toBeLessThan(220);
  placeLabel(label, 150, 90, 80, 390);
  expect(label.y - label.height / 2).toBeGreaterThan(170);
});

describe("clearY", () => {
  it("leaves a label alone when nothing is in the way", () => {
    expect(clearY(box(0, 50), [box(200, 50), box(0, 90)])).toBe(50);
  });

  it("moves to the nearest free side", () => {
    expect(clearY(box(0, 55), [box(20, 50)])).toBe(73);
    expect(clearY(box(0, 45), [box(20, 50)])).toBe(27);
  });

  it("separates a whole pile of labels", () => {
    const placed: LabelBox[] = [];
    for (let i = 0; i < 12; i++) {
      const next = box(i, 50);
      placed.push({ ...next, y: clearY(next, placed) });
    }
    const ys = placed.map(({ y }) => y).sort((a, b) => a - b);
    ys.slice(1).forEach((y, i) => expect(y - ys[i]).toBeGreaterThanOrEqual(22.9));
  });
});
