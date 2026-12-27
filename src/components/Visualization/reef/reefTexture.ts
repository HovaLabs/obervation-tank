import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";
import { randomSequence } from "./reefGeometry";

/**
 * One tileable texture carries every surface detail in the reef.
 * R: light focused by surface ripples, G: sand grain,
 * B: fractal noise, A: distance to the nearest pit or polyp.
 */
export function createReefTexture() {
  const size = 512, tau = 2 * Math.PI;
  const random = randomSequence(262);
  const lattice = Array.from({ length: 4096 }, random);
  const points = Array.from({ length: 4096 }, () => [random(), random()]);

  function fractal(u: number, v: number) {
    let sum = 0, weight = .5;
    for (let cells = 4; cells <= 64; cells *= 2) {
      const x = u * cells, y = v * cells;
      const i = Math.floor(x), j = Math.floor(y);
      const fx = x - i, fy = y - j;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (a: number, b: number) => lattice[((b % cells) * 67 + (a % cells) + cells * 13) % 4096];
      sum += weight * ((at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy)
        + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy);
      weight *= .5;
    }
    return sum;
  }

  // The two smallest squared distances to a periodic, jittered point grid.
  function cellular(x: number, y: number, cells: number) {
    let first = 8, second = 8;
    const wrap = (n: number) => ((n % cells) + cells) % cells;
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
        const [dx, dy] = points[wrap(j) * cells + wrap(k)];
        const d = (k + dx - x) ** 2 + (j + dy - y) ** 2;
        second = Math.min(second, Math.max(d, first));
        first = Math.min(first, d);
      }
    }
    return [first, second];
  }

  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size, v = Math.floor(i / size) / size;
    const [a, b] = cellular(
      u * 8 + .28 * Math.cos(tau * (2 * u + 3 * v)) + .09 * Math.sin(tau * 7 * v),
      v * 8 + .32 * Math.sin(tau * (4 * u - v)) + .08 * Math.cos(tau * 9 * u), 8);
    data[i * 4] = 255 * Math.exp(-11 * (b - a));
    data[i * 4 + 1] = random() * 255;
    data[i * 4 + 2] = 255 * fractal(u, v);
    data[i * 4 + 3] = 255 * Math.min(1, Math.sqrt(cellular(u * 40, v * 40, 40)[0]));
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
