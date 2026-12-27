import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { constrainPan, interiorFrame } from "./interiorFrame";

describe.each(["classic", "realistic"] as const)("%s interior", mode => {
  it.each([390 / 844, 4 / 3, 16 / 9, 32 / 9])("keeps every corner underwater at aspect %f", aspect => {
    const frame = interiorFrame(mode, aspect);
    const camera = new PerspectiveCamera(frame.fov, aspect);
    for (const z of [frame.distance, frame.distance * 0.75, 14]) {
      for (const sign of [-1, 1]) {
        const target = new Vector3(sign * 100, sign * 100, 0);
        camera.position.set(target.x, target.y, z);
        constrainPan(camera.position, target, frame);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        // Project the screen corners back onto the front and rear panes.
        const corner = new Vector3(sign, sign, 0).unproject(camera);
        const ray = corner.sub(camera.position);
        const at = (depth: number) => camera.position.clone().addScaledVector(ray, (depth - z) / ray.z);
        const front = at(9.95);
        expect(front.y).toBeLessThan(mode === "realistic" ? 9.25 : 10);
        expect(front.y).toBeGreaterThan(mode === "realistic" ? -7.9 : -10);
        expect(Math.abs(at(-10).x)).toBeLessThan(14.95 * frame.sceneryWidth);
      }
    }
  });

  it("keeps the outer swimming lanes visible at the initial zoom", () => {
    for (const aspect of [0.4, 1, 16 / 9, 32 / 9]) {
      const frame = interiorFrame(mode, aspect);
      const camera = new PerspectiveCamera(frame.fov, aspect);
      camera.position.set(0, frame.centerY, frame.distance);
      camera.updateMatrixWorld();
      const edge = new Vector3(13 * frame.swimWidth + 1.3 * frame.fishScale, 8.8, 8).project(camera);
      expect(edge.x).toBeLessThan(1);
      expect(edge.y).toBeLessThan(1);
    }
  });
});
