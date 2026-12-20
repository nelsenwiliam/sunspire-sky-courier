// Three sorties over the same valley: a dawn ring run, a windy courier
// route through the ridge gap, and a dusk storm landing on low fuel.
export const MISSIONS = [
  {
    id: "ring-run", name: "1 · SUNSPIRE RING RUN", short: "Ring Run",
    brief: "Thread 8 dawn rings over the lake and fields, then land at Sunspire Field.",
    time: 240, fuel: 100, wind: 1.5, gust: 0.4, rain: 0,
    sky: ["#2b6cb8", "#7ec8e8", "#ffe3b3"], sun: 0.85, fog: "rgba(255,227,179,",
    start: { x: 0, y: 150, z: -1150, heading: 0, speed: 52 },
    rings: [
      [0, 190, -350], [-420, 230, 250], [-1050, 260, 800], [-1750, 240, 1350],
      [-1150, 300, 2050], [-250, 270, 2250], [650, 230, 1750], [620, 200, 800],
    ],
  },
  {
    id: "courier", name: "2 · CANYON COURIER", short: "Canyon Courier",
    brief: "Deliver the mail through 10 low rings: town, river bend and the ridge gap. Crosswind!",
    time: 270, fuel: 88, wind: 6.5, gust: 2.2, rain: 0,
    sky: ["#1f5fa8", "#63b6e6", "#d8f2ff"], sun: 0.35, fog: "rgba(205,235,250,",
    start: { x: 0, y: 140, z: -1150, heading: 0, speed: 54 },
    rings: [
      [350, 170, -300], [1050, 150, -650], [1550, 185, -1150], [900, 140, -1750],
      [80, 165, -2050], [-750, 145, -1600], [-1050, 180, -750], [-1250, 210, 150],
      [-650, 250, 1150], [150, 230, 1650],
    ],
  },
  {
    id: "storm", name: "3 · STORM LANDING", short: "Storm Landing",
    brief: "Six rings in driving rain at dusk, gusts on final, fuel already low. Grease it on.",
    time: 210, fuel: 58, wind: 10, gust: 5.5, rain: 1,
    sky: ["#27364f", "#5a6d8a", "#e8a06a"], sun: 1, fog: "rgba(120,130,150,",
    start: { x: 0, y: 190, z: -1450, heading: 0, speed: 55 },
    rings: [
      [0, 210, -500], [-650, 240, 100], [-1300, 260, 750],
      [-700, 300, 1500], [350, 260, 1650], [650, 215, 750],
    ],
  },
];
export function makeRings(mission) {
  return mission.rings.map(([x, y, z], i) => ({
    x, y, z, r: 34, index: i, done: false,
    heading: Math.atan2(
      (mission.rings[i + 1]?.[0] ?? 0) - x,
      (mission.rings[i + 1]?.[2] ?? 0) - z),
  }));
}
export function gradeFor(score, hull, fuel, landingQuality) {
  const total = score + hull * 6 + fuel * 8 + landingQuality * 900;
  if (total > 8200) return "S";
  if (total > 6800) return "A";
  if (total > 5200) return "B";
  if (total > 3600) return "C";
  return "D";
}
