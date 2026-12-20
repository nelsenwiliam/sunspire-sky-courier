// Deterministic screenshot scenes (?shot=cover|bank|cockpit|landing):
// real renders of the game's own code, posed at its most complete moments.
export function applyShot(game, cam, shot, startMission) {
  const pose = (mission, patch) => {
    startMission(mission);
    Object.assign(game, patch);
    cam.x = game.x - Math.sin(game.heading) * (game.cockpit ? 2 : 34);
    cam.z = game.z - Math.cos(game.heading) * (game.cockpit ? 2 : 34);
    cam.y = game.y + (game.cockpit ? 2.2 : 10.5);
    cam.heading = game.heading; cam.pitch = game.pitch * 0.82 - 0.045;
    cam.roll = game.roll * (game.cockpit ? 1 : 0.55);
  };
  if (shot === "cover") {
    // Dawn, banking toward the next ring with the runway and town in frame.
    pose(0, { x: -180, y: 222, z: -520, heading: -0.16, pitch: 0.03, roll: 0.30,
              speed: 56, throttle: 0.72, score: 1840, combo: 2, timeLeft: 196,
              message: "RING 2 / 8 CLEAR", messageT: 2.4 });
    game.rings[0].done = true; game.nextRing = 1;
    game.popups.push({ text: "+812", color: "#ffb340", t: 1.4, x: 30 });
  } else if (shot === "bank") {
    // Hard bank over the town on the courier route, vapour off the wingtips.
    pose(1, { x: 760, y: 215, z: -1520, heading: -2.22, pitch: -0.04, roll: -0.66,
              speed: 63, throttle: 0.84, score: 3260, combo: 3, timeLeft: 171,
              fuel: 64, message: "COMBO ×3", messageT: 2.2 });
    game.rings[0].done = game.rings[1].done = game.rings[2].done = true;
    game.nextRing = 3;
  } else if (shot === "cockpit") {
    // Lit instruments, rain on the canopy, runway lights ahead at dusk.
    pose(2, { x: 60, y: 150, z: -1080, heading: -0.05, pitch: -0.05, roll: 0.14,
              speed: 44, throttle: 0.48, cockpit: true, gear: 1, gearTarget: 1,
              flaps: true, fuel: 31, score: 4120, timeLeft: 96, phase: "land",
              message: "ALL RINGS CLEAR — LAND AT SUNSPIRE", messageT: 2.4 });
    game.rings.forEach((r) => { r.done = true; });
    game.nextRing = game.rings.length;
  } else if (shot === "landing") {
    // Final approach: gear down, flaps out, threshold stripes filling the view.
    pose(0, { x: 14, y: 74, z: -790, heading: -0.02, pitch: -0.045, roll: 0.05,
              speed: 38, throttle: 0.34, gear: 1, gearTarget: 1, flaps: true,
              fuel: 47, score: 5380, timeLeft: 74, phase: "land",
              message: "FINAL — GEAR DOWN, FLAPS OUT", messageT: 2.4 });
    game.rings.forEach((r) => { r.done = true; });
    game.nextRing = game.rings.length;
  } else if (shot === "menu") {
    game.screen = "menu"; game.x = -500; game.z = -900; game.y = 235; game.heading = 0.5;
    cam.x = game.x - 20; cam.z = game.z - 28; cam.y = 246; cam.heading = 0.5;
  }
}
