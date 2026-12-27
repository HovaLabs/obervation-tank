import { BufferGeometry, Color, Float32BufferAttribute } from "three";

type Ring = [x: number, y: number, z: number, radius: number, color: string];

// Build the entire bed as one flat-shaded mesh. Heights are relative to the
// floor, with the tallest branch below the lowest swimming lane at y = -5.
export function buildClassicCoral() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  // Join successive polygon rings. A zero-radius last ring closes a tip.
  function loft(rings: Ring[], sides: number, phase: number, ripple = 0) {
    for (const [level, [x, y, z, radius, color]] of rings.entries()) {
      const start = positions.length / 3;
      const tint = new Color(color);
      for (let i = 0; i < sides; i++) {
        const a = i * Math.PI * 2 / sides + phase;
        const r = radius * (1 + ripple * Math.cos(3 * a));
        const elevation = y === 0 ? 0 : y + ripple * radius * Math.sin(2 * a);
        positions.push(x + r * Math.cos(a), elevation, z + r * Math.sin(a));
        colors.push(tint.r, tint.g, tint.b);
        if (level === 0) continue;
        const v = start + i, next = start + (i + 1) % sides;
        indices.push(v - sides, v, next - sides);
        if (radius) indices.push(next - sides, v, next);
      }
    }
  }

  function base(x: number, z: number, size: number, lift = 0) {
    loft([
      [x, 0, z, size, "#213e57"],
      [x, size * 0.2 + lift * 0.65, z, size * 0.85, "#42647b"],
      [x + size * 0.08, size * 0.35 + lift, z, size * 0.55, "#618294"],
      [x, size * 0.41 + lift, z, 0, "#7099a3"],
    ], 8, x, 0.09);
  }

  function antlers(x: number, z: number, scale: number, [stem, tip]: [string, string], lift = 0) {
    base(x, z, 1.92 * scale, lift);
    // A central crown and six splayed limbs, each with short side shoots.
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI / 3 + x;
      const dx = Math.cos(a), dz = Math.sin(a);
      const reach = i === 6 ? 0.15 : 1.44 + 0.3 * Math.sin(i * 4);
      const height = i === 6 ? 3.82 : 2.68 + 0.63 * Math.cos(i * 5 + x);
      const point = (out: number, y: number, side: number, r: number, color = stem): Ring =>
        [x + scale * (out * dx - side * dz), lift + scale * y, z + scale * (out * dz + side * dx), r * scale, color];
      loft([
        point(0.12, 0.34, 0, 0.34, "#893760"),
        point(reach * 0.38, height * 0.46, 0, 0.26),
        point(reach, height * 0.75, 0, 0.19),
        point(reach + 0.06, height - 0.18, 0, 0.15),
        point(reach + 0.06, height, 0, 0.09, tip),
        point(reach + 0.06, height + 0.04, 0, 0, tip),
      ], 6, a);
      for (const side of [-1, 1]) {
        const y = height * (side === 1 ? 0.74 : 0.57);
        const out = reach * (side === 1 ? 0.98 : 0.61);
        loft([
          point(out, y, 0, 0.16),
          point(out + 0.13, y + 0.27, side * 0.45, 0.14),
          point(out + 0.16, y + 0.63, side * 0.51, 0.11),
          point(out + 0.16, y + 0.75, side * 0.51, 0.06, tip),
          point(out + 0.16, y + 0.78, side * 0.51, 0, tip),
        ], 5, a);
      }
    }
  }

  function plates(x: number, z: number, size: number, [shade, face, rim]: [string, string, string], lift = 0) {
    base(x, z, size * 1.14, lift);
    for (let i = 0; i < 4; i++) {
      const a = x + i * 2.4, r = size * (0.86 - i * 0.11);
      const cx = x + 0.42 * r * Math.cos(a), cz = z + 0.42 * r * Math.sin(a);
      const y = lift + size * (0.52 + 0.23 * i);
      loft([
        [x, y - 0.43 * size, z, 0.18 * size, shade],
        [cx, y, cz, r, face],
        [cx, y + 0.09 * r, cz, r, rim],
        [cx, y + 0.08 * r, cz, r * 0.86, face],
        [cx, y - 0.07 * r, cz, 0, shade],
      ], 12, a, 0.14);
    }
  }

  // Hollow, flared tubes form short colonies along the edges of the reef.
  function tubes(x: number, z: number, size: number, [body, lip]: [string, string]) {
    base(x, z, size);
    for (let i = 0; i < 7; i++) {
      const a = x + i * Math.PI / 3;
      const reach = i === 6 ? 0 : 0.64;
      const height = i === 6 ? 1.55 : 1.06 + 0.26 * Math.cos(a * 4);
      const ring = (spread: number, y: number, radius: number, tint: string): Ring => [
        x + size * spread * reach * Math.cos(a), size * y,
        z + size * spread * reach * Math.sin(a), size * radius, tint,
      ];
      loft([
        ring(0.5, 0.18, 0.2, "#353562"),
        ring(0.85, height * 0.8, 0.21, body),
        ring(1, height, 0.26, lip),
        ring(1, height, 0.18, lip),
        ring(0.95, height - 0.13, 0.16, body),
        ring(0.85, height - 0.32, 0, "#211e47"),
      ], 7, a);
    }
  }

  const rose: [string, string] = ["#ff5064", "#ffd59c"];
  const lilac: [string, string] = ["#ae69fa", "#f8bcff"];
  const gold: [string, string] = ["#fa852e", "#fff391"];
  const mint: [string, string] = ["#189d99", "#adffcc"];
  const turquoise: [string, string, string] = ["#255478", "#13c6bd", "#9bffe6"];
  const apricot: [string, string, string] = ["#803464", "#ff8662", "#ffe6a0"];
  const violet: [string, string, string] = ["#552972", "#a365ff", "#ffbfea"];

  // Overlapping outcrops step down from the back corners to the open channel.
  base(-10.8, -5.8, 3.15, 0.48);
  base(-7.1, -5.5, 2.56, 0.36);
  base(-11.4, -1.7, 2.94, 0.21);
  base(-9.4, 1.1, 2.27);
  base(-6.35, 1.6, 0.78);
  base(-11.14, 3.02, 1.12);
  base(-9.46, 3.64, 0.58);
  base(-7.9, 3.4, 0.42);
  antlers(-11.45, -6.35, 0.98, rose, 0.32);
  plates(-8.15, -6.55, 1.94, turquoise, 1.08);
  antlers(-4.85, -6.35, 0.74, lilac, 0.35);
  plates(-12.45, -3.15, 1.75, apricot, 0.8);
  tubes(-9.7, -3.3, 1.31, gold);
  plates(-6.55, -3.5, 1.31, turquoise, 0.39);
  antlers(-10.3, -0.95, 0.69, lilac, 0.34);
  tubes(-7.85, -0.65, 1.02, rose);
  plates(-12.3, 1.35, 1.54, turquoise, 0.24);
  plates(-8.7, 2.1, 1.21, apricot);
  tubes(-10.75, 3.85, 0.87, lilac);

  base(10.7, -5.9, 3.2, 0.65);
  base(7.2, -5.55, 2.68, 0.25);
  base(11.8, -2.2, 2.82, 0.25);
  base(9.85, 0.93, 2.46);
  base(7.1, 2.35, 0.71);
  base(10.54, 2.93, 1.31);
  base(11.34, 4.01, 0.57);
  base(9.09, 3.21, 0.48);
  antlers(4.66, -6.38, 0.64, rose, 0.26);
  antlers(7.64, -6.67, 0.89, gold, 0.45);
  plates(11.12, -6.25, 2.25, violet, 1.06);
  plates(6.35, -3.93, 1.25, turquoise, 0.32);
  tubes(9.22, -3.62, 1.54, rose);
  antlers(12.58, -2.66, 0.83, mint, 0.42);
  plates(8.26, -1.2, 1.54, apricot, 0.25);
  antlers(10.93, 0.54, 0.66, lilac, 0.31);
  tubes(7.94, 1.82, 1.01, mint);
  plates(12.37, 2.74, 1.32, turquoise);
  tubes(10.12, 3.59, 0.79, gold);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
