/**
 * Tilt a view-space normal by a procedural height. `slope` holds the change in
 * height across one pixel in x and y.
 */
export const bump = /* glsl */ `
  vec3 bumpNormal(vec3 n, vec3 p, vec2 slope, float direction) {
    vec3 sx = dFdx(p), sy = dFdy(p);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1) * direction;
    return normalize(abs(det) * n - sign(det) * (slope.x * r1 + slope.y * r2));
  }
`;
