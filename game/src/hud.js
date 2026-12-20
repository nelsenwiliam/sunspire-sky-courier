// Flight HUD: compass ribbon, speed/altitude tapes, artificial horizon,
// mission panel, minimap with rings, warnings and score popups.
import { PALETTE, clamp, headingDeg, formatTime, wrapAngle } from "./config.js";
import { terrainHeight } from "./terrain.js";

const FONT = "system-ui, 'Segoe UI', sans-serif";
export function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudLine; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
export function drawHud(ctx, w, h, state, t) {
  compass(ctx, w, state);
  tape(ctx, 18, h * 0.30, 74, h * 0.42, state.speed * 1.94, 10, "KT", "#19c2b8");
  tape(ctx, w - 92, h * 0.30, 74, h * 0.42, state.y * 3.28, 100, "FT", "#ffb340");
  if (!state.cockpit) horizon(ctx, w / 2, h * 0.855, Math.min(w, h) * 0.068, state);
  missionPanel(ctx, w, state);
  minimap(ctx, w, h, state, t);
  gaugesBar(ctx, w, h, state);
  targetArrow(ctx, w, h, state, t);
  warnings(ctx, w, h, state, t);
  popups(ctx, w, h, state);
  if (state.message && state.messageT > 0) {
    ctx.globalAlpha = clamp(state.messageT, 0, 1);
    ctx.fillStyle = "#fff3da"; ctx.textAlign = "center";
    ctx.font = `800 ${Math.round(h * 0.034)}px ${FONT}`;
    ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 8;
    ctx.fillText(state.message, w / 2, h * 0.262);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
}
function compass(ctx, w, state) {
  const cw = Math.min(520, w * 0.5), x = w / 2 - cw / 2, y = 14;
  panel(ctx, x, y, cw, 44, 10);
  const hdg = headingDeg(state.heading);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 4, cw - 8, 36, 8); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((hdg + d) / 5) * 5;
    const px = w / 2 + (deg - hdg) * (cw / 130);
    const norm = ((deg % 360) + 360) % 360;
    ctx.strokeStyle = "rgba(207,232,239,.7)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(px, y + 30); ctx.lineTo(px, y + (norm % 30 === 0 ? 20 : 25)); ctx.stroke();
    if (norm % 30 === 0) {
      const label = { 0: "N", 90: "E", 180: "S", 270: "W" }[norm] ?? String(norm / 10).padStart(2, "0");
      ctx.fillStyle = norm % 90 === 0 ? "#ffb340" : "#eaf6f8";
      ctx.font = `800 15px ${FONT}`; ctx.fillText(label, px, y + 18);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ff6b4a";
  ctx.beginPath(); ctx.moveTo(w / 2 - 7, y + 44); ctx.lineTo(w / 2 + 7, y + 44); ctx.lineTo(w / 2, y + 34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3da"; ctx.font = `800 13px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText(String(Math.round(hdg)).padStart(3, "0") + "°", w / 2, y + 58);
}
function tape(ctx, x, y, w, h, value, step, unit, color) {
  panel(ctx, x, y, w, h, 10);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8); ctx.clip();
  const mid = y + h / 2, pxPer = h / (step * 7);
  ctx.textAlign = "center";
  const first = Math.floor((value - step * 3.5) / step) * step;
  for (let v = first; v < value + step * 4; v += step) {
    if (v < 0) continue;
    const py = mid - (v - value) * pxPer;
    ctx.strokeStyle = "rgba(207,232,239,.65)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + w - 16, py); ctx.lineTo(x + w - 6, py); ctx.stroke();
    ctx.fillStyle = "#eaf6f8"; ctx.font = `700 13px ${FONT}`;
    ctx.fillText(String(Math.round(v)), x + w / 2 - 6, py + 4);
  }
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 6, mid - 15, w - 12, 30, 7); ctx.fill();
  ctx.fillStyle = "#10222e"; ctx.font = `900 17px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText(String(Math.round(value)), x + w / 2, mid + 6);
  ctx.fillStyle = "#9fd8d2"; ctx.font = `700 11px ${FONT}`;
  ctx.fillText(unit, x + w / 2, y + 18);
}
function horizon(ctx, x, y, r, state) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-state.roll);
  const off = clamp(state.pitch, -0.7, 0.7) * r * 1.5;
  ctx.fillStyle = "#3f8fc4"; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a5a34"; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, off); ctx.lineTo(r * 1.6, off); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.6;
  for (const d of [-0.35, -0.18, 0.18, 0.35]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.32, off + d * r * 1.5);
    ctx.lineTo(r * 0.32, off + d * r * 1.5); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.hudLine; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = "#ffb340"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x - r * 0.10, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.10, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = "#ffb340"; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
}
function missionPanel(ctx, w, state) {
  const x = 16, y = 14, pw = 248;
  panel(ctx, x, y, pw, 104, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffb340"; ctx.font = `900 15px ${FONT}`;
  ctx.fillText(state.mission.short.toUpperCase(), x + 14, y + 24);
  ctx.fillStyle = "#fff3da"; ctx.font = `800 21px ${FONT}`;
  const done = state.rings.filter((r) => r.done).length;
  ctx.fillText(state.phase === "land" ? "LAND AT SUNSPIRE" : `RING ${Math.min(done + 1, state.rings.length)} / ${state.rings.length}`, x + 14, y + 50);
  ctx.font = `700 14px ${FONT}`; ctx.fillStyle = "#cfe8ef";
  ctx.fillText("SCORE " + state.score.toLocaleString("en-US"), x + 14, y + 74);
  ctx.fillStyle = state.timeLeft < 30 ? "#ff6b4a" : "#9fd8d2";
  ctx.fillText("TIME " + formatTime(state.timeLeft), x + 140, y + 74);
  // Ring pips
  state.rings.forEach((r, i) => {
    ctx.fillStyle = r.done ? "#35e065" : i === state.nextRing ? "#ffb340" : "rgba(207,232,239,.35)";
    ctx.beginPath(); ctx.arc(x + 18 + i * 21, y + 92, 6.5, 0, 7); ctx.fill();
  });
  if (state.combo > 1) {
    ctx.fillStyle = "#ff6b4a"; ctx.font = `900 15px ${FONT}`;
    ctx.fillText("COMBO ×" + state.combo, x + 150, y + 50);
  }
}
function minimap(ctx, w, h, state, t) {
  const size = Math.min(168, h * 0.24), x = w - size - 16, y = 14;
  panel(ctx, x, y, size, size, 12);
  const scale = size / 5600, cx = x + size / 2, cy = y + size / 2;
  const px = (wx) => cx + (wx - state.x) * scale;
  const py = (wz) => cy - (wz - state.z) * scale;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 10); ctx.clip();
  ctx.fillStyle = "rgba(46,94,64,.55)"; ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "rgba(70,150,200,.8)";
  ctx.beginPath(); ctx.ellipse(px(-2100), py(1500), 850 * scale, 850 * scale, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(120,190,230,.8)"; ctx.lineWidth = 3; ctx.beginPath();
  for (let z = -2800; z <= 2800; z += 200) {
    const rx = -900 + Math.sin(z / 650) * 420;
    z === -2800 ? ctx.moveTo(px(rx), py(z)) : ctx.lineTo(px(rx), py(z));
  }
  ctx.stroke();
  ctx.fillStyle = "#e8dcc0";
  ctx.fillRect(px(1500) - 9, py(-900) - 9, 18, 18);
  // Runway
  ctx.save(); ctx.translate(px(0), py(0));
  ctx.fillStyle = "#fff3da"; ctx.fillRect(-2.5, -450 * scale, 5, 900 * scale);
  ctx.restore();
  state.rings.forEach((r, i) => {
    if (r.done) return;
    ctx.strokeStyle = i === state.nextRing ? "#ffb340" : "#19c2b8";
    ctx.lineWidth = i === state.nextRing ? 3 : 2;
    ctx.beginPath(); ctx.arc(px(r.x), py(r.z), i === state.nextRing ? 7 + Math.sin(t * 5) * 1.6 : 5, 0, 7); ctx.stroke();
  });
  // Plane arrow
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.heading);
  ctx.fillStyle = "#ff6b4a";
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6.5, 8); ctx.lineTo(0, 4); ctx.lineTo(-6.5, 8);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#fff3da"; ctx.font = `800 11px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("N", cx, y + 15);
  ctx.restore();
}
function gaugesBar(ctx, w, h, state) {
  const bw = Math.min(340, w * 0.34), x = 16, y = h - 86;
  panel(ctx, x, y, bw, 70, 12);
  bar(ctx, x + 14, y + 12, bw - 28, "THROTTLE", state.throttle, "#ffb340");
  bar(ctx, x + 14, y + 34, bw - 28, "FUEL", state.fuel / 100, state.fuel < 18 ? "#ff4040" : "#19c2b8");
  bar(ctx, x + 14, y + 56, bw - 28, "HULL", state.hull / 100, state.hull < 35 ? "#ff4040" : "#35e065");
  ctx.fillStyle = "rgba(8,28,38,.72)"; ctx.beginPath(); ctx.roundRect(x, y - 24, 310, 20, 6); ctx.fill();
  ctx.fillStyle = "#cfe8ef"; ctx.font = `700 12px ${FONT}`; ctx.textAlign = "left";
  const vs = Math.round(state.vy * 196.85);
  ctx.fillText(`  V/S ${vs >= 0 ? "+" : ""}${vs} fpm   ${state.gear > 0.9 ? "GEAR ▼" : state.gear > 0.1 ? "GEAR …" : "GEAR ▲"}   ${state.flaps ? "FLAPS" : ""}`, x + 4, y - 8);
}
function bar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = "#9fd8d2"; ctx.font = `700 10px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = "rgba(255,255,255,.16)";
  ctx.beginPath(); ctx.roundRect(x + 62, y - 5, w - 62, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 62, y - 5, Math.max(0, (w - 62) * clamp(frac, 0, 1)), 11, 5); ctx.fill();
}
function targetArrow(ctx, w, h, state, t) {
  const target = state.phase === "land" ? { x: 0, y: 30, z: -250 } : state.rings[state.nextRing];
  if (!target) return;
  const bearing = Math.atan2(target.x - state.x, target.z - state.z);
  const rel = wrapAngle(bearing - state.heading);
  const dist = Math.round(Math.hypot(target.x - state.x, target.z - state.z));
  const cx = w / 2, cy = h * 0.145;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rel);
  ctx.fillStyle = "#ffb340";
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(10, 8); ctx.lineTo(0, 3); ctx.lineTo(-10, 8);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#fff3da"; ctx.font = `800 14px ${FONT}`; ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 5;
  ctx.fillText((state.phase === "land" ? "RUNWAY " : "NEXT RING ") + dist + " m", cx, cy + 34);
  ctx.shadowBlur = 0;
}
function warnings(ctx, w, h, state, t) {
  const msgs = [];
  if (state.stalling) msgs.push(["STALL — NOSE DOWN, ADD POWER", "#ff4040"]);
  else if (state.speed < 30) msgs.push(["LOW SPEED", "#ffb340"]);
  const agl = state.y - terrainHeight(state.x, state.z);
  if (agl < 55 && state.vy < -7 && !state.onGround) msgs.push(["SINK RATE — PULL UP", "#ff4040"]);
  else if (agl < 40 && !state.onGround && state.phase === "rings") msgs.push(["TERRAIN", "#ffb340"]);
  if (state.fuel <= 0) msgs.push(["FUEL EMPTY — GLIDE TO THE FIELD", "#ff4040"]);
  else if (state.fuel < 15) msgs.push(["LOW FUEL", "#ffb340"]);
  if (state.phase === "land" && state.gear < 0.9 && agl < 160) msgs.push(["GEAR UP — PRESS G", "#ffb340"]);
  msgs.slice(0, 2).forEach(([msg, color], i) => {
    if ((t * 2 + i) % 1 > 0.82) return;
    ctx.fillStyle = color; ctx.font = `900 ${Math.round(h * 0.026)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = 7;
    ctx.fillText("⚠ " + msg, w / 2, h * 0.64 + i * h * 0.04);
    ctx.shadowBlur = 0;
  });
}
function popups(ctx, w, h, state) {
  ctx.textAlign = "center";
  for (const p of state.popups) {
    ctx.globalAlpha = clamp(p.t, 0, 1);
    ctx.fillStyle = p.color; ctx.font = `900 ${Math.round(h * 0.032)}px ${FONT}`;
    ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 6;
    ctx.fillText(p.text, w / 2 + p.x, h * 0.42 - (1.6 - p.t) * 46);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}
