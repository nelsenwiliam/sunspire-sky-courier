// Sunspire Sky Courier — shared constants, palette and small math helpers.
export const WORLD = {
  runway: { x: 0, z: 0, length: 900, width: 46, heading: 0 },
  town: { x: 1500, z: -900 },
  lake: { x: -2100, z: 1500, radius: 850 },
  cell: 130,
  viewCells: 17,
};
export const PALETTE = {
  ink: "#10222e", paper: "#fff7e8", amber: "#ffb340", coral: "#ff6b4a",
  teal: "#19c2b8", skyTop: "#2b6cb8", skyMid: "#7ec8e8", skyLow: "#ffe3b3",
  hud: "rgba(8,28,38,.78)", hudLine: "rgba(140,240,225,.55)",
};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDeg = (a) => ((a * 180 / Math.PI) % 360 + 360) % 360;
export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
              lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
export function formatTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
}
