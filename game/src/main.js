// Sunspire Sky Courier — game state, flight model, missions, screens.
// Fly the ring course, manage throttle/fuel/hull, then land back at the field.
import { WORLD, clamp, lerp, wrapAngle, formatTime } from "./config.js";
import { terrainHeight } from "./terrain.js";
import { MISSIONS, makeRings, gradeFor } from "./missions.js";
import { Camera, drawSky, drawWorld, drawPlaneShadow } from "./render.js";
import { drawAircraft, drawCockpit } from "./aircraft.js";
import { drawHud, panel } from "./hud.js";
import { FlightInput, HELP_LINES } from "./input.js";
import { FlightAudio } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = new FlightInput(canvas);
const audio = new FlightAudio();
const cam = new Camera();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const game = {
  screen: "menu", missionIndex: 0, mission: MISSIONS[0], rings: [],
  phase: "rings", nextRing: 0, score: 0, combo: 0, comboT: 0,
  timeLeft: 0, elapsed: 0, message: "", messageT: 0, popups: [],
  x: 0, y: 150, z: -1150, heading: 0, pitch: 0, roll: 0,
  speed: 52, vy: 0, throttle: 0.62, fuel: 100, hull: 100,
  gear: 0, gearTarget: 0, flaps: false, cockpit: false,
  stalling: false, onGround: false, rollInput: 0, pitchInput: 0,
  result: null, shake: 0, warnT: 0, best: Number(localStorage.getItem("sunspire-best") || 0),
};
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
}
addEventListener("resize", resize); resize();

export function startMission(index) {
  const m = MISSIONS[index];
  Object.assign(game, {
    screen: "play", missionIndex: index, mission: m, rings: makeRings(m),
    phase: "rings", nextRing: 0, score: 0, combo: 0, comboT: 0,
    timeLeft: m.time, elapsed: 0, message: m.short.toUpperCase() + " — GO!",
    messageT: 2.6, popups: [], heading: m.start.heading, pitch: 0, roll: 0,
    x: m.start.x, y: m.start.y, z: m.start.z, speed: m.start.speed, vy: 0,
    throttle: 0.62, fuel: m.fuel, hull: 100, gear: 0, gearTarget: 0,
    flaps: false, stalling: false, onGround: false, result: null, shake: 0,
  });
  cam.x = game.x; cam.y = game.y + 11; cam.z = game.z - 34;
  cam.heading = game.heading; cam.pitch = 0; cam.roll = 0;
  audio.ensure(); audio.click();
}
function endMission(won, title, detail) {
  const landingQuality = won ? clamp(game.result?.quality ?? 0.6, 0, 1) : 0;
  const bonus = won ? Math.round(game.timeLeft) * 4 + Math.round(game.fuel) * 8 : 0;
  game.score += bonus;
  game.result = { won, title, detail, bonus, grade: won ? gradeFor(game.score, game.hull, game.fuel, landingQuality) : "—" };
  game.screen = "end";
  if (won) { audio.fanfare(); if (game.score > game.best) { game.best = game.score; localStorage.setItem("sunspire-best", String(game.best)); } }
  else audio.thud(true);
}
function popup(text, color = "#ffb340") {
  game.popups.push({ text, color, t: 1.6, x: (Math.random() - 0.5) * 90 });
}
function say(text) { game.message = text; game.messageT = 2.6; }

function stepFlight(dt, t) {
  const ax = input.axes(dt);
  game.rollInput = ax.roll; game.pitchInput = ax.pitch;
  const authority = clamp(game.speed / 46, 0.35, 1.15);
  // Roll banks the plane; bank is what turns it. Pitch trades speed for height.
  const targetRoll = clamp(ax.roll, -1, 1) * 1.05;
  game.roll = lerp(game.roll, targetRoll, 1 - Math.exp(-dt * 3.4));
  game.heading += Math.sin(game.roll) * 0.62 * authority * dt + ax.yaw * 0.16 * dt;
  const targetPitch = clamp(ax.pitch, -1, 1) * 0.52;
  game.pitch = lerp(game.pitch, targetPitch, 1 - Math.exp(-dt * 2.6));
  game.throttle = clamp(game.throttle + ax.throttle, 0, 1);
  if (game.fuel <= 0) game.throttle = 0;
  game.gear = clamp(game.gear + clamp(game.gearTarget - game.gear, -dt * 0.7, dt * 0.7), 0, 1);

  const stallSpeed = game.flaps ? 24 : 29;
  game.stalling = game.speed < stallSpeed && !game.onGround;
  const thrust = game.throttle * 15.5;
  const drag = 0.0038 * game.speed * game.speed * (1 + game.gear * 0.35 + (game.flaps ? 0.3 : 0) + (ax.brake ? 1.5 : 0));
  game.speed = clamp(game.speed + (thrust - drag - Math.sin(game.pitch) * 9.2) * dt, 8, 98);
  const lift = clamp((game.speed - stallSpeed * 0.72) / 26, 0, 1.15) * (game.flaps ? 1.14 : 1);
  const targetVy = Math.sin(game.pitch) * game.speed * lift - (1 - lift) * 11 - (game.stalling ? 6 : 0);
  game.vy = lerp(game.vy, targetVy, 1 - Math.exp(-dt * 2.2));
  // Wind + gusts push the airframe sideways.
  const m = game.mission;
  const gust = Math.sin(t * 0.9 + game.x / 300) * m.gust + Math.sin(t * 2.7) * m.gust * 0.4;
  const windX = m.wind + gust;
  game.x += (Math.sin(game.heading) * game.speed * Math.cos(game.pitch) + windX * 0.55) * dt;
  game.z += Math.cos(game.heading) * game.speed * Math.cos(game.pitch) * dt;
  game.y += game.vy * dt;
  game.roll += Math.sin(t * 3.1) * m.gust * 0.004;
  game.fuel = Math.max(0, game.fuel - dt * (0.22 + game.throttle * 0.85));
  game.timeLeft -= dt; game.elapsed += dt;
  if (game.comboT > 0) { game.comboT -= dt; if (game.comboT <= 0) game.combo = 0; }
  if (game.timeLeft <= 0) return endMission(false, "OUT OF TIME", "The valley lights came on without you. Fly it faster, courier.");

  checkRing();
  checkGround(dt);
  if (game.stalling && t - game.warnT > 0.9) { game.warnT = t; audio.warning(); }
}
function checkRing() {
  if (game.phase !== "rings") return;
  const r = game.rings[game.nextRing];
  if (!r) return;
  const d = Math.hypot(game.x - r.x, game.y - r.y, game.z - r.z);
  if (d < r.r) {
    r.done = true;
    const centre = clamp(1 - d / r.r, 0, 1);
    game.combo = game.comboT > 0 ? game.combo + 1 : 1;
    game.comboT = 16;
    const pts = Math.round((420 + centre * 380) * (1 + (game.combo - 1) * 0.25));
    game.score += pts;
    popup(`+${pts}${centre > 0.72 ? "  DEAD CENTRE!" : ""}`, centre > 0.72 ? "#35e065" : "#ffb340");
    audio.ring(game.combo);
    game.nextRing++;
    if (game.nextRing >= game.rings.length) {
      game.phase = "land";
      say("ALL RINGS CLEAR — LAND AT SUNSPIRE (G FOR GEAR)");
    } else say(`RING ${game.nextRing} / ${game.rings.length} CLEAR`);
  }
}
function checkGround(dt) {
  const ground = terrainHeight(game.x, game.z);
  const onRunway = Math.abs(game.x) < WORLD.runway.width / 2 + 4 &&
                   Math.abs(game.z) < WORLD.runway.length / 2;
  const floor = onRunway ? 15.2 : ground + 2.2;
  game.onGround = false;
  if (game.y > floor) return;
  const headingErr = Math.min(Math.abs(wrapAngle(game.heading)), Math.abs(wrapAngle(game.heading - Math.PI)));
  const gentle = game.vy > -4.2 && Math.abs(game.roll) < 0.32;
  if (onRunway && game.phase === "land" && game.gear > 0.9 && gentle && headingErr < 0.42 && game.speed < 46) {
    const quality = clamp(1 - Math.abs(game.vy) / 5 - headingErr * 0.5 - Math.max(0, game.speed - 30) / 60, 0.15, 1);
    game.result = { quality };
    const label = quality > 0.82 ? "A greaser. The tower applauds." :
                  quality > 0.55 ? "Firm, straight, home." : "You arrived. The plane mostly agrees.";
    game.y = floor;
    return endMission(true, "DELIVERY COMPLETE", label);
  }
  if (onRunway && game.gear > 0.9 && gentle && game.speed < 40) {
    // Rolling on the field mid-course: taxi bounce, small hull cost, take off again.
    game.y = floor; game.vy = Math.abs(game.vy) * 0.25; game.onGround = true;
    game.speed = Math.max(18, game.speed - dt * 6);
    if (game.phase === "land") say("TOO FAST / CROOKED — GO AROUND!");
    return;
  }
  const hard = game.vy < -9 || game.speed > 58 || Math.abs(game.roll) > 0.6;
  game.hull -= hard ? 65 : 34;
  game.shake = hard ? 14 : 8;
  audio.thud(hard);
  if (game.hull <= 0 || hard) {
    game.y = floor;
    return endMission(false, onRunway ? "RUNWAY EXCURSION" : "DOWN IN THE VALLEY",
      game.gear < 0.9 && onRunway ? "Belly landing. The gear lever (G) sends its regards." :
      "The mail survives. The paintwork does not.");
  }
  game.y = floor + 6; game.vy = 7; game.pitch = Math.max(game.pitch, 0.12);
  say("HARD CONTACT — HULL " + Math.round(game.hull) + "%");
}
function handleActions() {
  for (const k of input.drainActions()) {
    if (game.screen === "menu") {
      if (k === "1" || k === "2" || k === "3") startMission(Number(k) - 1);
      else if (k === "enter" || k === " ") startMission(game.missionIndex);
      else if (k === "arrowdown" || k === "s") game.missionIndex = (game.missionIndex + 1) % 3;
      else if (k === "arrowup" || k === "w") game.missionIndex = (game.missionIndex + 2) % 3;
      game.mission = MISSIONS[game.missionIndex];
    } else if (game.screen === "play") {
      if (k === "f") { game.flaps = !game.flaps; say(game.flaps ? "FLAPS DOWN" : "FLAPS UP"); audio.click(); }
      else if (k === "g") { game.gearTarget = game.gearTarget ? 0 : 1; say(game.gearTarget ? "GEAR DOWN" : "GEAR UP"); audio.click(); }
      else if (k === "c") { game.cockpit = !game.cockpit; audio.click(); }
      else if (k === "p" || k === "escape") game.screen = "pause";
      else if (k === "m") say(audio.toggleMute() ? "SOUND OFF" : "SOUND ON");
      else if (k === "r") startMission(game.missionIndex);
    } else if (game.screen === "pause") {
      if (k === "p" || k === "escape" || k === "enter") game.screen = "play";
      else if (k === "r") startMission(game.missionIndex);
      else if (k === "q") game.screen = "menu";
    } else if (game.screen === "end") {
      if (k === "r" || k === "enter") startMission(game.missionIndex);
      else if (k === "n" && game.result?.won) startMission((game.missionIndex + 1) % 3);
      else if (k === "q" || k === "escape") game.screen = "menu";
    }
  }
}
canvas.addEventListener("pointerdown", () => {
  audio.ensure();
  if (game.screen === "menu") startMission(game.missionIndex);
  else if (game.screen === "end") startMission(game.missionIndex);
});

function drawScene(w, h, t) {
  drawSky(ctx, w, h, game.mission, cam, t);
  const project = drawWorld(ctx, w, h, cam, game, t);
  if (!game.cockpit) {
    drawPlaneShadow(ctx, project, game);
    const p = project(game.x, game.y, game.z);
    const scale = clamp(h / 620, 0.62, 1.5) * (p ? clamp(p.s / 26, 0.8, 1.25) : 1);
    const shakeX = game.shake ? (Math.random() - 0.5) * game.shake : 0;
    const shakeY = game.shake ? (Math.random() - 0.5) * game.shake : 0;
    drawAircraft(ctx, w / 2 + shakeX, h * 0.565 + shakeY, scale, game, t);
    // Wingtip vapour in hard turns
    if (Math.abs(game.roll) > 0.55 && game.speed > 42) {
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + side * 148 * scale, h * 0.565);
        ctx.quadraticCurveTo(w / 2 + side * 190 * scale, h * 0.60, w / 2 + side * 205 * scale, h * 0.68);
        ctx.stroke();
      }
    }
  } else {
    drawCockpit(ctx, w, h, game, t);
  }
}
function titleText(w, h) {
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(6,24,36,.65)"; ctx.shadowBlur = 14;
  ctx.fillStyle = "#ffb340";
  ctx.font = `900 ${Math.round(h * 0.028)}px system-ui, sans-serif`;
  ctx.fillText("✦  S U N S P I R E   A I R   M A I L  ✦", w / 2, h * 0.115);
  ctx.fillStyle = "#fff7e8";
  ctx.font = `900 ${Math.round(h * 0.095)}px Georgia, 'Times New Roman', serif`;
  ctx.fillText("SKY COURIER", w / 2, h * 0.205);
  ctx.shadowBlur = 0;
}
function drawMenu(w, h, t) {
  drawScene(w, h, t);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(8,26,40,.42)"); g.addColorStop(0.45, "rgba(8,26,40,0)");
  g.addColorStop(1, "rgba(8,26,40,.55)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  titleText(w, h);
  const cw = Math.min(680, w * 0.86), x = w / 2 - cw / 2;
  let y = h * 0.27;
  MISSIONS.forEach((m, i) => {
    const sel = i === game.missionIndex;
    panel(ctx, x, y, cw, 74, 14);
    if (sel) { ctx.strokeStyle = "#ffb340"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(x, y, cw, 74, 14); ctx.stroke(); }
    ctx.textAlign = "left";
    ctx.fillStyle = sel ? "#ffb340" : "#fff3da";
    ctx.font = `900 20px system-ui, sans-serif`;
    ctx.fillText(m.name, x + 20, y + 30);
    ctx.fillStyle = "#cfe8ef"; ctx.font = `600 14.5px system-ui, sans-serif`;
    ctx.fillText(m.brief, x + 20, y + 54);
    ctx.textAlign = "right"; ctx.fillStyle = "#9fd8d2"; ctx.font = `800 14px system-ui, sans-serif`;
    ctx.fillText(formatTime(m.time) + " · " + m.rings.length + " rings", x + cw - 18, y + 30);
    y += 88;
  });
  ctx.textAlign = "center"; ctx.fillStyle = "#fff3da";
  ctx.font = `800 ${Math.round(h * 0.024)}px system-ui, sans-serif`;
  if ((t % 1.4) < 1.05) ctx.fillText("PRESS 1 · 2 · 3  OR  CLICK TO FLY", w / 2, y + 26);
  const hy = h - 118;
  panel(ctx, w / 2 - Math.min(760, w * 0.92) / 2, hy, Math.min(760, w * 0.92), 100, 14);
  ctx.font = `700 14px system-ui, sans-serif`;
  HELP_LINES.forEach(([key, what], i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const hx = w / 2 - Math.min(760, w * 0.92) / 2 + 26 + col * (Math.min(760, w * 0.92) / 4);
    ctx.textAlign = "left"; ctx.fillStyle = "#ffb340";
    ctx.fillText(key, hx, hy + 32 + row * 28);
    ctx.fillStyle = "#eaf6f8";
    ctx.fillText(what, hx + ctx.measureText(key).width + 10, hy + 32 + row * 28);
  });
  if (game.best > 0) {
    ctx.textAlign = "center"; ctx.fillStyle = "#ffe9c4"; ctx.font = `800 15px system-ui, sans-serif`;
    ctx.fillText("BEST DELIVERY  " + game.best.toLocaleString("en-US"), w / 2, hy - 14);
  }
}
function drawEnd(w, h, t) {
  drawScene(w, h, t);
  ctx.fillStyle = "rgba(8,26,40,.48)"; ctx.fillRect(0, 0, w, h);
  const r = game.result;
  const cw = Math.min(560, w * 0.88), ch = 380, x = w / 2 - cw / 2, y = h / 2 - ch / 2;
  panel(ctx, x, y, cw, ch, 20);
  ctx.textAlign = "center";
  ctx.fillStyle = r.won ? "#35e065" : "#ff6b4a";
  ctx.font = `900 ${Math.round(h * 0.045)}px Georgia, serif`;
  ctx.fillText(r.title, w / 2, y + 66);
  ctx.fillStyle = "#cfe8ef"; ctx.font = `600 17px system-ui, sans-serif`;
  ctx.fillText(r.detail, w / 2, y + 100);
  if (r.won) {
    ctx.fillStyle = "#ffb340"; ctx.font = `900 92px Georgia, serif`;
    ctx.fillText(r.grade, w / 2, y + 205);
    ctx.fillStyle = "#9fd8d2"; ctx.font = `800 13px system-ui, sans-serif`;
    ctx.fillText("PILOT GRADE", w / 2, y + 230);
  }
  const rows = [
    ["Rings", game.rings.filter((v) => v.done).length + " / " + game.rings.length],
    ["Time", formatTime(game.elapsed) + "  (left " + formatTime(game.timeLeft) + ")"],
    ["Fuel / Hull", Math.round(game.fuel) + "%  /  " + Math.round(game.hull) + "%"],
    ["Score", game.score.toLocaleString("en-US") + (r.bonus ? `  (incl. ${r.bonus} bonus)` : "")],
  ];
  ctx.font = `700 16px system-ui, sans-serif`;
  rows.forEach(([k, v], i) => {
    ctx.textAlign = "left"; ctx.fillStyle = "#9fd8d2"; ctx.fillText(k, x + 56, y + 262 + i * 27);
    ctx.textAlign = "right"; ctx.fillStyle = "#fff3da"; ctx.fillText(v, x + cw - 56, y + 262 + i * 27);
  });
  ctx.textAlign = "center"; ctx.fillStyle = "#ffb340"; ctx.font = `800 15px system-ui, sans-serif`;
  ctx.fillText(r.won ? "R  FLY AGAIN      N  NEXT SORTIE      Q  MENU" : "R  TRY AGAIN      Q  MENU", w / 2, y + ch - 22);
}
function drawPause(w, h, t) {
  drawScene(w, h, t); drawHud(ctx, w, h, game, t);
  ctx.fillStyle = "rgba(8,26,40,.55)"; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center"; ctx.fillStyle = "#fff7e8";
  ctx.font = `900 ${Math.round(h * 0.06)}px Georgia, serif`;
  ctx.fillText("PAUSED", w / 2, h * 0.42);
  ctx.font = `700 17px system-ui, sans-serif`; ctx.fillStyle = "#cfe8ef";
  ctx.fillText("P resume · R restart sortie · Q menu", w / 2, h * 0.42 + 42);
  ctx.font = `600 15px system-ui, sans-serif`;
  HELP_LINES.forEach(([key, what], i) => {
    ctx.fillText(key + " — " + what, w / 2, h * 0.42 + 86 + i * 24);
  });
}

// Menu backdrop: a gentle autopilot circuit so the title sits over live flight.
function menuFlight(dt, t) {
  game.heading += dt * 0.055;
  game.roll = lerp(game.roll, 0.34, dt);
  game.pitch = Math.sin(t * 0.4) * 0.05;
  game.speed = 54; game.throttle = 0.66;
  game.x += Math.sin(game.heading) * game.speed * dt;
  game.z += Math.cos(game.heading) * game.speed * dt;
  game.y = 235 + Math.sin(t * 0.35) * 26;
  const d = Math.hypot(game.x, game.z);
  if (d > 1500) { game.x *= 1400 / d; game.z *= 1400 / d; }
}
if (shotMode) applyShot(game, cam, shotMode, startMission);
else { game.rings = makeRings(game.mission); game.x = -500; game.z = -900; game.y = 235; }

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  const t = now / 1000;
  const w = canvas.width, h = canvas.height;
  if (!shotMode) {
    handleActions();
    if (game.screen === "play") stepFlight(dt, t);
    else if (game.screen === "menu") menuFlight(dt, t);
    game.messageT = Math.max(0, game.messageT - dt);
    game.popups = game.popups.filter((p) => (p.t -= dt) > 0);
    game.shake = Math.max(0, game.shake - dt * 26);
    cam.follow(game, dt, game.cockpit && game.screen === "play");
    audio.update(game.throttle, game.speed, game.mission.rain, game.screen === "play");
  }
  if (game.screen === "menu") drawMenu(w, h, t);
  else if (game.screen === "pause") drawPause(w, h, t);
  else if (game.screen === "end") drawEnd(w, h, t);
  else { drawScene(w, h, t); drawHud(ctx, w, h, game, t); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
