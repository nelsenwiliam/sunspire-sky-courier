// Procedural valley: rolling fields, a lake, a river bend, pine ridges and
// snow-capped peaks, flattened around Sunspire Field so landings are fair.
import { WORLD, clamp, smoothNoise, hash2 } from "./config.js";

export function terrainHeight(x, z) {
  const dRunway = Math.hypot(x - WORLD.runway.x, z - WORLD.runway.z);
  const dLake = Math.hypot(x - WORLD.lake.x, z - WORLD.lake.z);
  let h = 26 + smoothNoise(x / 900, z / 900) * 90
        + smoothNoise(x / 340, z / 340) * 34
        + smoothNoise(x / 120, z / 120) * 7;
  // Mountain walls rise with distance from the valley floor.
  const rim = clamp((Math.hypot(x, z) - 2600) / 2600, 0, 1);
  h += rim * rim * (420 + smoothNoise(x / 700 + 9, z / 700) * 380);
  // A ridge the courier route threads between.
  const ridge = Math.exp(-Math.pow((z - 1900 - Math.sin(x / 800) * 260) / 520, 2));
  h += ridge * 150;
  // Lake basin and river channel sit below the fields.
  h = Math.min(h, 8 + clamp((dLake - WORLD.lake.radius) / 500, 0, 1) * 70);
  const riverX = -900 + Math.sin(z / 650) * 420;
  const dRiver = Math.abs(x - riverX);
  if (dRiver < 150) h = Math.min(h, 10 + dRiver / 150 * 26);
  // Airport plateau: perfectly flat where the runway and apron live.
  const flat = clamp((dRunway - 620) / 700, 0, 1);
  return 14 * (1 - flat) + h * flat;
}
export function isWater(x, z) {
  const dLake = Math.hypot(x - WORLD.lake.x, z - WORLD.lake.z);
  const riverX = -900 + Math.sin(z / 650) * 420;
  return (dLake < WORLD.lake.radius && terrainHeight(x, z) < 16) ||
         (Math.abs(x - riverX) < 62 && terrainHeight(x, z) < 20);
}
export function groundColor(x, z, h, slope, sunWarmth) {
  if (isWater(x, z)) return mix([38, 118, 168], [92, 196, 220], hash2(x >> 4, z >> 4));
  const patch = hash2(Math.floor(x / 260), Math.floor(z / 260));
  let c;
  if (h > 520) c = mix([150, 158, 170], [245, 248, 252], clamp((h - 520) / 220, 0, 1));
  else if (h > 300 || slope > 0.55) c = mix([104, 96, 88], [150, 138, 120], patch);
  else if (h > 170) c = mix([52, 96, 58], [86, 128, 66], patch);          // pine slopes
  else if (patch < 0.22) c = mix([196, 164, 82], [222, 190, 104], patch * 4); // wheat
  else if (patch < 0.42) c = mix([112, 168, 74], [146, 196, 92], patch * 2); // meadow
  else if (patch < 0.58) c = mix([74, 140, 70], [104, 172, 86], patch);       // pasture
  else if (patch < 0.72) c = mix([168, 116, 72], [196, 142, 92], patch);      // ploughed
  else c = mix([88, 152, 78], [126, 188, 96], patch);
  const shade = clamp(1 - slope * 0.35, 0.62, 1.05);
  return [c[0] * shade * (1 + sunWarmth * 0.10),
          c[1] * shade,
          c[2] * shade * (1 - sunWarmth * 0.12)];
}
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// Deterministic scenery anchors inside one terrain cell.
export function cellScenery(cx, cz) {
  const x = cx * WORLD.cell, z = cz * WORLD.cell;
  const items = [];
  const nearField = Math.hypot(x, z) < 780;
  const n = hash2(cx * 3 + 1, cz * 7 + 2);
  if (!nearField && !isWater(x, z)) {
    const h = terrainHeight(x, z);
    if (h > 60 && h < 330 && n > 0.35) {
      const count = 2 + Math.floor(n * 4);
      for (let i = 0; i < count; i++) {
        const tx = x + hash2(cx * 13 + i, cz) * WORLD.cell;
        const tz = z + hash2(cx, cz * 17 + i) * WORLD.cell;
        items.push({ kind: "pine", x: tx, z: tz, s: 0.8 + hash2(i, cx + cz) * 0.9 });
      }
    } else if (h <= 60 && n > 0.82) {
      items.push({ kind: "oak", x: x + 40, z: z + 60, s: 1 + n * 0.5 });
    } else if (h < 90 && n < 0.06) {
      items.push({ kind: "barn", x: x + 50, z: z + 50, s: 1, rot: hash2(cx, cz) * 3 });
    }
  }
  return items;
}
export function townBuildings() {
  const out = [];
  for (let i = 0; i < 46; i++) {
    const gx = (i % 8) - 3.5, gz = Math.floor(i / 8) - 2.5;
    const x = WORLD.town.x + gx * 95 + hash2(i, 3) * 36;
    const z = WORLD.town.z + gz * 95 + hash2(i, 8) * 36;
    out.push({ x, z, w: 34 + hash2(i, 1) * 30, d: 34 + hash2(i, 2) * 30,
               h: 26 + hash2(i, 4) * (i % 9 === 0 ? 95 : 42),
               hue: hash2(i, 5) });
  }
  return out;
}
