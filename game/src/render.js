// Software 3D renderer on Canvas2D: perspective-projected terrain mesh,
// runway, town, pines, clouds and glowing rings, painter-sorted far to near.
import { WORLD, clamp, lerp, hash2 } from "./config.js";
import { terrainHeight, groundColor, rgb, cellScenery, townBuildings } from "./terrain.js";

const BUILDINGS = townBuildings();
export class Camera {
  constructor() { this.x = 0; this.y = 160; this.z = -1200; this.heading = 0; this.pitch = 0; this.roll = 0; }
  follow(plane, dt, cockpit) {
    const back = cockpit ? 2 : 34, up = cockpit ? 2.2 : 10.5;
    const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
    const tx = plane.x - fx * back, tz = plane.z - fz * back;
    const ty = plane.y + up - Math.sin(plane.pitch) * back * 0.55;
    const k = cockpit ? 1 : 1 - Math.exp(-dt * 4.2);
    this.x = lerp(this.x, tx, k); this.y = lerp(this.y, ty, k); this.z = lerp(this.z, tz, k);
    this.heading = plane.heading;
    this.pitch = lerp(this.pitch, plane.pitch * 0.82 - 0.045, cockpit ? 1 : 1 - Math.exp(-dt * 5));
    this.roll = lerp(this.roll, plane.roll * (cockpit ? 1 : 0.55), cockpit ? 1 : 1 - Math.exp(-dt * 5));
    const ground = terrainHeight(this.x, this.z) + 3;
    if (this.y < ground) this.y = ground;
  }
  basis() {
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fwd = [sh * cp, sp, ch * cp];
    let right = [ch, 0, -sh];
    let up = [-sh * sp, cp, -ch * sp];
    const cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    const r2 = right.map((v, i) => v * cr + up[i] * sr);
    const u2 = up.map((v, i) => v * cr - right[i] * sr);
    return { fwd, right: r2, up: u2 };
  }
}
export function makeProjector(cam, w, h) {
  const { fwd, right, up } = cam.basis();
  const f = h * 0.92;
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
    if (cz < 2) return null;
    const cx = dx * right[0] + dy * right[1] + dz * right[2];
    const cy = dx * up[0] + dy * up[1] + dz * up[2];
    return { x: w / 2 + cx / cz * f, y: h / 2 - cy / cz * f, z: cz, s: f / cz };
  };
}
export function drawSky(ctx, w, h, mission, cam, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, mission.sky[0]); g.addColorStop(0.52, mission.sky[1]);
  g.addColorStop(0.78, mission.sky[2]); g.addColorStop(1, mission.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Sun low over the ridge, positioned by heading so it parallaxes.
  const sunAz = 2.45, rel = Math.atan2(Math.sin(sunAz - cam.heading), Math.cos(sunAz - cam.heading));
  if (Math.abs(rel) < 1.2) {
    const sx = w / 2 + rel * w * 0.62, sy = h * (0.30 - mission.sun * 0.10) + cam.pitch * h * 0.5;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.42);
    glow.addColorStop(0, "rgba(255,236,190,.95)");
    glow.addColorStop(0.12, "rgba(255,196,110,.55)");
    glow.addColorStop(1, "rgba(255,180,90,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff6dc"; ctx.beginPath(); ctx.arc(sx, sy, h * 0.035, 0, 7); ctx.fill();
  }
  // Distant peak silhouettes on the horizon.
  ctx.fillStyle = "rgba(70,96,128,.45)";
  ctx.beginPath(); ctx.moveTo(0, h * 0.62);
  for (let i = 0; i <= 24; i++) {
    const px = i / 24 * w;
    const ph = 0.52 + hash2(i + Math.floor(cam.heading * 4), 7) * 0.10;
    ctx.lineTo(px, h * ph + cam.pitch * h * 0.4);
  }
  ctx.lineTo(w, h * 0.66); ctx.lineTo(0, h * 0.66); ctx.closePath(); ctx.fill();
}
export function drawWorld(ctx, w, h, cam, state, t) {
  const project = makeProjector(cam, w, h);
  const mission = state.mission;
  // Ground haze fills where near terrain falls behind the camera plane.
  const haze = ctx.createLinearGradient(0, h * 0.5, 0, h);
  haze.addColorStop(0, mission.fog + "0)"); haze.addColorStop(1, mission.fog + "0.92)");
  ctx.fillStyle = haze; ctx.fillRect(0, h * 0.5, w, h * 0.5);
  const cell = WORLD.cell, R = WORLD.viewCells;
  const ccx = Math.round(cam.x / cell), ccz = Math.round(cam.z / cell);
  const quads = [];
  for (let gz = ccz - R; gz < ccz + R; gz++) {
    for (let gx = ccx - R; gx < ccx + R; gx++) {
      const x0 = gx * cell, z0 = gz * cell;
      const corners = [[x0, z0], [x0 + cell, z0], [x0 + cell, z0 + cell], [x0, z0 + cell]]
        .map(([x, z]) => [x, terrainHeight(x, z), z]);
      const mx = x0 + cell / 2, mz = z0 + cell / 2;
      const dist = Math.hypot(mx - cam.x, mz - cam.z);
      if (dist > R * cell) continue;
      const pts = corners.map(([x, y, z]) => project(x, y, z));
      if (pts.some((p) => !p)) continue;
      if (pts.every((p) => p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80)) continue;
      const mh = corners.reduce((a, c) => a + c[1], 0) / 4;
      const slope = Math.max(...corners.map((c) => c[1])) - Math.min(...corners.map((c) => c[1]));
      quads.push({ pts, dist, color: groundColor(mx, mz, mh, slope / cell, mission.sun) });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    const fogT = clamp((q.dist - 900) / 2600, 0, 0.82);
    ctx.fillStyle = rgb(q.color);
    ctx.beginPath();
    ctx.moveTo(q.pts[0].x, q.pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(q.pts[i].x, q.pts[i].y);
    ctx.closePath(); ctx.fill();
    if (fogT > 0.02) { ctx.fillStyle = mission.fog + fogT + ")"; ctx.fill(); }
  }
  drawRunway(ctx, project, state, t);
  drawTown(ctx, project, cam);
  drawScenery(ctx, project, cam, ccx, ccz);
  drawRings(ctx, project, state, t);
  drawClouds(ctx, project, cam, state, t);
  if (mission.rain) drawRain(ctx, w, h, state, t);
  return project;
}
function quad(ctx, project, pts, fill) {
  const p = pts.map(([x, y, z]) => project(x, y, z));
  if (p.some((v) => !v)) return null;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath(); ctx.fill();
  return p;
}
function drawRunway(ctx, project, state, t) {
  const { length: L, width: W } = WORLD.runway, y = 14.4;
  quad(ctx, project, [[-W / 2 - 26, y - 0.2, -L / 2 - 60], [W / 2 + 26, y - 0.2, -L / 2 - 60],
                      [W / 2 + 26, y - 0.2, L / 2 + 60], [-W / 2 - 26, y - 0.2, L / 2 + 60]], "#7d8a72");
  quad(ctx, project, [[-W / 2, y, -L / 2], [W / 2, y, -L / 2], [W / 2, y, L / 2], [-W / 2, y, L / 2]], "#333c44");
  // Threshold stripes, centreline dashes, numbers end
  for (let i = 0; i < 6; i++) {
    const x = -W / 2 + 5 + i * (W - 10) / 6;
    quad(ctx, project, [[x, y + 0.15, -L / 2 + 8], [x + 4.4, y + 0.15, -L / 2 + 8],
                        [x + 4.4, y + 0.15, -L / 2 + 52], [x, y + 0.15, -L / 2 + 52]], "#f2f4f2");
    quad(ctx, project, [[x, y + 0.15, L / 2 - 52], [x + 4.4, y + 0.15, L / 2 - 52],
                        [x + 4.4, y + 0.15, L / 2 - 8], [x, y + 0.15, L / 2 - 8]], "#f2f4f2");
  }
  for (let z = -L / 2 + 90; z < L / 2 - 80; z += 90) {
    quad(ctx, project, [[-1.6, y + 0.15, z], [1.6, y + 0.15, z], [1.6, y + 0.15, z + 42], [-1.6, y + 0.15, z + 42]], "#ffd76a");
  }
  // Edge + approach lights, brighter at dusk / in rain
  const glow = state.mission.rain || state.mission.sun > 0.7 ? 1 : 0.55;
  for (let z = -L / 2; z <= L / 2; z += 75) {
    for (const side of [-1, 1]) {
      const p = project(side * (W / 2 + 3), y + 1.2, z);
      if (!p) continue;
      const r = clamp(p.s * 1.5, 1, 7);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
      g.addColorStop(0, `rgba(255,230,160,${glow})`); g.addColorStop(1, "rgba(255,230,160,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, 7); ctx.fill();
    }
  }
  // Hangar, tower and windsock beside the apron
  building(ctx, project, 175, 14, -160, 90, 46, 26, "#a8542f", "#6e3520");
  building(ctx, project, 165, 14, 60, 26, 26, 60, "#e8e0cc", "#8a4a30");
  const towerTop = project(165, 76, 60);
  if (towerTop) {
    ctx.fillStyle = "rgba(150,225,255,.9)";
    ctx.fillRect(towerTop.x - towerTop.s * 15, towerTop.y - towerTop.s * 10, towerTop.s * 30, towerTop.s * 11);
  }
  const sockBase = project(-80, 14, -260), sockTop = project(-80, 34, -260);
  if (sockBase && sockTop) {
    ctx.strokeStyle = "#e8e8e8"; ctx.lineWidth = Math.max(1, sockBase.s);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(t * 6) * 3;
    ctx.fillStyle = "#ff7a30";
    ctx.beginPath(); ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + sockTop.s * 20, sockTop.y + flap);
    ctx.lineTo(sockTop.x, sockTop.y + sockTop.s * 5); ctx.closePath(); ctx.fill();
  }
}
function building(ctx, project, x, y, z, w, d, hgt, wall, roof) {
  const c = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = c[i], [x2, z2] = c[(i + 1) % 4];
    quad(ctx, project, [[x1, y, z1], [x2, y, z2], [x2, y + hgt, z2], [x1, y + hgt, z1]],
         i % 2 ? shade(wall, 0.78) : wall);
  }
  quad(ctx, project, c.map(([bx, bz]) => [bx, y + hgt, bz]), roof);
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) * f | 0},${(n >> 8 & 255) * f | 0},${(n & 255) * f | 0})`;
}
function drawTown(ctx, project, cam) {
  const sorted = BUILDINGS
    .map((b) => ({ b, d: Math.hypot(b.x - cam.x, b.z - cam.z) }))
    .filter((v) => v.d < 3400).sort((a, b2) => b2.d - a.d);
  const walls = ["#e6d3ae", "#d9a06b", "#c97b5a", "#e8e0cc", "#b8c4c9", "#e0b48a"];
  for (const { b } of sorted) {
    const y = terrainHeight(b.x, b.z);
    building(ctx, project, b.x, y - 4, b.z, b.w, b.d, b.h,
             walls[Math.floor(b.hue * walls.length)], "#7a4630");
    // Lit windows on the tall ones
    if (b.h > 70) {
      for (let i = 0; i < 8; i++) {
        const p = project(b.x - b.w / 2 + (i % 4) * b.w / 3.4, y + b.h * (0.35 + Math.floor(i / 4) * 0.4), b.z - b.d / 2 - 0.5);
        if (p) { ctx.fillStyle = "rgba(255,220,140,.95)"; ctx.fillRect(p.x, p.y, Math.max(1.5, p.s * 3), Math.max(1.5, p.s * 4)); }
      }
    }
  }
}
function drawScenery(ctx, project, cam, ccx, ccz) {
  const items = [];
  for (let gz = ccz - 13; gz <= ccz + 13; gz++)
    for (let gx = ccx - 13; gx <= ccx + 13; gx++)
      for (const it of cellScenery(gx, gz)) {
        const d = Math.hypot(it.x - cam.x, it.z - cam.z);
        if (d < 2100) items.push({ ...it, d });
      }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    const y = terrainHeight(it.x, it.z);
    if (it.kind === "barn") { building(ctx, project, it.x, y - 4, it.z, 42, 30, 20, "#b0402c", "#6e3520"); continue; }
    const base = project(it.x, y, it.z);
    if (!base) continue;
    const hgt = (it.kind === "pine" ? 34 : 24) * it.s;
    const top = project(it.x, y + hgt, it.z);
    if (!top) continue;
    const wdt = Math.max(1.2, base.s * 9 * it.s);
    ctx.strokeStyle = "#5a3d24"; ctx.lineWidth = Math.max(1, base.s * 1.6);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, lerp(base.y, top.y, 0.35)); ctx.stroke();
    if (it.kind === "pine") {
      for (let i = 0; i < 3; i++) {
        const fy = lerp(base.y, top.y, 0.28 + i * 0.26), fw = wdt * (1 - i * 0.28);
        ctx.fillStyle = ["#2c5c36", "#35703f", "#3f8349"][i];
        ctx.beginPath(); ctx.moveTo(base.x - fw, fy); ctx.lineTo(base.x + fw, fy);
        ctx.lineTo(base.x, fy - (base.y - top.y) * 0.34); ctx.closePath(); ctx.fill();
      }
    } else {
      ctx.fillStyle = "#4d8a3e";
      ctx.beginPath(); ctx.arc(base.x, lerp(base.y, top.y, 0.72), wdt * 1.15, 0, 7); ctx.fill();
      ctx.fillStyle = "#63a34c";
      ctx.beginPath(); ctx.arc(base.x - wdt * 0.4, lerp(base.y, top.y, 0.85), wdt * 0.7, 0, 7); ctx.fill();
    }
  }
}
function drawRings(ctx, project, state, t) {
  const rings = state.rings.map((r) => ({ r, d: Math.hypot(r.x - state.x, r.z - state.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { r } of rings) {
    if (r.done) continue;
    const isNext = r.index === state.nextRing;
    const pulse = isNext ? 1 + Math.sin(t * 4) * 0.05 : 1;
    const R = r.r * pulse;
    const right = [Math.cos(r.heading), 0, -Math.sin(r.heading)];
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * Math.PI * 2;
      pts.push(project(r.x + right[0] * Math.cos(a) * R, r.y + Math.sin(a) * R, r.z + right[2] * Math.cos(a) * R));
    }
    if (pts.some((p) => !p)) continue;
    const depth = pts[0].z;
    const lineW = clamp(pts[0].s * 3.4, 1.5, 15);
    // Glow pass, body, inner highlight, rotating chevrons on the next ring
    for (const [color, wdt] of [[isNext ? "rgba(255,170,40,.35)" : "rgba(25,194,184,.25)", lineW * 3],
                                [isNext ? "#ffb340" : "#19c2b8", lineW],
                                ["rgba(255,255,255,.85)", lineW * 0.36]]) {
      ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke();
    }
    if (isNext && depth < 2600) {
      ctx.fillStyle = "#fff3da";
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + i * Math.PI / 2;
        const p = project(r.x + right[0] * Math.cos(a) * R, r.y + Math.sin(a) * R, r.z + right[2] * Math.cos(a) * R);
        if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.s * 3, 2, 9), 0, 7); ctx.fill(); }
      }
      // Beacon column so the target reads from far away
      const top = project(r.x, r.y + 260, r.z), bot = project(r.x, terrainHeight(r.x, r.z), r.z);
      if (top && bot) {
        const g = ctx.createLinearGradient(0, top.y, 0, bot.y);
        g.addColorStop(0, "rgba(255,179,64,0)"); g.addColorStop(1, "rgba(255,179,64,.15)");
        ctx.fillStyle = g;
        const bw = clamp(top.s * 13, 2, 30);
        ctx.fillRect(top.x - bw / 2, top.y, bw, bot.y - top.y);
      }
    }
  }
}
function drawClouds(ctx, project, cam, state, t) {
  const dark = state.mission.rain ? 0.55 : 0;
  for (let i = 0; i < 42; i++) {
    const gx = Math.floor(cam.x / 900) + (i % 7) - 3;
    const gz = Math.floor(cam.z / 900) + Math.floor(i / 7) - 3;
    const x = gx * 900 + hash2(gx, gz) * 700 + t * (2 + state.mission.wind);
    const z = gz * 900 + hash2(gz, gx) * 700;
    const y = 430 + hash2(gx * 3, gz) * 190;
    const p = project(((x - cam.x) % 6300 + 6300) % 6300 - 3150 + cam.x, y, z);
    if (!p || p.z > 4200) continue;
    const s = clamp(p.s * 120, 8, 260);
    for (let j = 0; j < 5; j++) {
      const ox = (j - 2) * s * 0.42, oy = Math.sin(j * 2.4 + i) * s * 0.10;
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy - s * 0.08, 0, p.x + ox, p.y + oy, s * 0.5);
      g.addColorStop(0, `rgba(${255 - dark * 90},${252 - dark * 80},${248 - dark * 60},.88)`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, s * 0.52, s * 0.30, 0, 0, 7); ctx.fill();
    }
  }
}
function drawRain(ctx, w, h, state, t) {
  ctx.strokeStyle = "rgba(200,225,245,.5)"; ctx.lineWidth = 1.4; ctx.beginPath();
  const slant = -14 - state.roll * 30;
  for (let i = 0; i < 150; i++) {
    const x = (hash2(i, 11) * w + t * 60) % w;
    const y = (hash2(i, 23) * h + t * 950) % h;
    ctx.moveTo(x, y); ctx.lineTo(x + slant * 0.4, y + 17);
  }
  ctx.stroke();
}
export function drawPlaneShadow(ctx, project, state) {
  const gy = terrainHeight(state.x, state.z);
  const p = project(state.x, gy + 0.6, state.z);
  if (!p) return;
  const alt = clamp(state.y - gy, 0, 420);
  const a = clamp(0.42 - alt / 900, 0, 0.42);
  if (a <= 0.01) return;
  ctx.fillStyle = `rgba(10,26,20,${a})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, clamp(p.s * 17, 3, 90), clamp(p.s * 5, 1.5, 26), -state.roll * 0.4, 0, 7);
  ctx.fill();
}
