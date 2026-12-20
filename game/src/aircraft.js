// The courier plane, drawn as a built machine: riveted fuselage, striped
// wings with deflecting ailerons, glass canopy, spinning prop, lit nav lamps.
import { clamp } from "./config.js";

export function drawAircraft(ctx, cx, cy, scale, state, t) {
  const roll = state.roll, pitch = state.pitch;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 2.1) * 2 * scale);
  ctx.rotate(roll * 0.92);
  const s = scale, squash = 1 - clamp(Math.abs(pitch), 0, 0.6) * 0.35;
  ctx.scale(s, s * squash);
  const aileron = clamp(state.rollInput || 0, -1, 1) * 10;
  const elevator = clamp(state.pitchInput || 0, -1, 1) * 8;

  // Tailplane + fin (behind fuselage)
  poly(ctx, [[-58, 26], [58, 26], [44, 40], [-44, 40]], "#c63f2e");
  poly(ctx, [[-44, 40], [44, 40], [38, 46 + elevator * 0.4], [-38, 46 - elevator * 0.4]], "#e8e2d4");
  poly(ctx, [[-7, 18], [7, 18], [5, -34], [-5, -34]], "#c63f2e");
  poly(ctx, [[-5, -34], [5, -34], [4, -22], [-4, -22]], "#ffb340");

  // Main wings with sunburst stripes and ailerons
  wing(ctx, -1, aileron); wing(ctx, 1, -aileron);

  // Fuselage: tapered body with shading and cheatline
  const body = ctx.createLinearGradient(-26, 0, 26, 0);
  body.addColorStop(0, "#8e2f22"); body.addColorStop(0.32, "#e4573d");
  body.addColorStop(0.55, "#ff8a5c"); body.addColorStop(1, "#9c3524");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.bezierCurveTo(20, -70, 27, -30, 25, 8);
  ctx.bezierCurveTo(23, 38, 13, 58, 0, 62);
  ctx.bezierCurveTo(-13, 58, -23, 38, -25, 8);
  ctx.bezierCurveTo(-27, -30, -20, -70, 0, -86);
  ctx.fill();
  ctx.fillStyle = "#fff3da";
  ctx.beginPath();
  ctx.moveTo(-25, -6); ctx.quadraticCurveTo(0, 4, 25, -6);
  ctx.lineTo(24, 8); ctx.quadraticCurveTo(0, 18, -24, 8); ctx.closePath(); ctx.fill();
  // Rivet lines
  ctx.fillStyle = "rgba(60,20,12,.45)";
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.arc(-19 + (i % 2) * 38, -46 + i * 11, 1.4, 0, 7); ctx.fill();
  }
  // Canopy glass with sky reflection and pilot silhouette
  const glass = ctx.createLinearGradient(-14, -58, 14, -8);
  glass.addColorStop(0, "#bfeaff"); glass.addColorStop(0.5, "#3d7ea6"); glass.addColorStop(1, "#173d57");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.bezierCurveTo(15, -52, 17, -26, 12, -8);
  ctx.quadraticCurveTo(0, -2, -12, -8);
  ctx.bezierCurveTo(-17, -26, -15, -52, 0, -60);
  ctx.fill();
  ctx.fillStyle = "rgba(16,34,46,.85)";
  ctx.beginPath(); ctx.arc(0, -30, 7.5, 0, 7); ctx.fill();          // helmet
  ctx.fillRect(-8, -24, 16, 13);                                     // shoulders
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-9, -52); ctx.quadraticCurveTo(-13, -34, -9, -16); ctx.stroke();
  ctx.strokeStyle = "#5e1f14"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(0, -4); ctx.stroke();

  // Nose, spinner and blurred propeller disc
  ctx.fillStyle = "#f4ead2";
  ctx.beginPath(); ctx.ellipse(0, -80, 13, 15, 0, 0, 7); ctx.fill();
  const blur = 0.16 + state.throttle * 0.22;
  ctx.fillStyle = `rgba(30,34,40,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, -88, 66, 9, 0, 0, 7); ctx.fill();
  const pa = t * (14 + state.throttle * 46);
  ctx.strokeStyle = "rgba(24,28,34,.8)"; ctx.lineWidth = 5; ctx.lineCap = "round";
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa + off) * 8, -88 + Math.sin(pa + off) * 2);
    ctx.lineTo(Math.cos(pa + off) * 62, -88 + Math.sin(pa + off) * 8);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffb340";
  ctx.beginPath(); ctx.arc(0, -88, 6, 0, 7); ctx.fill();

  // Landing gear
  if (state.gear > 0.05) {
    ctx.strokeStyle = "#2c343c"; ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 16, 26);
      ctx.lineTo(side * 30, 26 + 30 * state.gear); ctx.stroke();
      ctx.fillStyle = "#1c2228";
      ctx.beginPath(); ctx.ellipse(side * 31, 30 + 30 * state.gear, 6, 9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#cfd6da";
      ctx.beginPath(); ctx.arc(side * 31, 30 + 30 * state.gear, 2.6, 0, 7); ctx.fill();
    }
  }
  // Nav lamps: red left, green right, white tail — blinking strobe
  lamp(ctx, -148, 6, "#ff4040", 1);
  lamp(ctx, 148, 6, "#35e065", 1);
  lamp(ctx, 0, 60, "#ffffff", (t % 1) < 0.12 ? 1 : 0.25);
  ctx.restore();
}
function wing(ctx, side, aileron) {
  const g = ctx.createLinearGradient(side * 20, 0, side * 150, 0);
  g.addColorStop(0, "#d94f35"); g.addColorStop(0.7, "#f0704a"); g.addColorStop(1, "#b83a28");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(side * 18, -22);
  ctx.lineTo(side * 146, 2); ctx.quadraticCurveTo(side * 152, 8, side * 146, 14);
  ctx.lineTo(side * 20, 26); ctx.closePath(); ctx.fill();
  // Cream sunburst stripes
  ctx.fillStyle = "#fff3da";
  for (const [x0, x1] of [[52, 66], [88, 102], [122, 134]]) {
    ctx.beginPath();
    ctx.moveTo(side * x0, -16 + x0 * 0.13); ctx.lineTo(side * x1, -16 + x1 * 0.13);
    ctx.lineTo(side * x1, 24 - x1 * 0.05); ctx.lineTo(side * x0, 24 - x0 * 0.05);
    ctx.closePath(); ctx.fill();
  }
  // Aileron
  ctx.fillStyle = "#8e2f22";
  ctx.beginPath();
  ctx.moveTo(side * 92, 20); ctx.lineTo(side * 144, 13);
  ctx.lineTo(side * 144, 13 + 7 + aileron); ctx.lineTo(side * 92, 20 + 7 + aileron * 0.4);
  ctx.closePath(); ctx.fill();
  // Roundel
  ctx.fillStyle = "#fff3da"; ctx.beginPath(); ctx.arc(side * 112, 2, 11, 0, 7); ctx.fill();
  ctx.fillStyle = "#19c2b8"; ctx.beginPath(); ctx.arc(side * 112, 2, 7, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffb340"; ctx.beginPath(); ctx.arc(side * 112, 2, 3.2, 0, 7); ctx.fill();
}
function poly(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function lamp(ctx, x, y, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 13);
  g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = a; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
}

// Cockpit view: glareshield, lit gauges, gunsight ring, nose and prop arc.
export function drawCockpit(ctx, w, h, state, t) {
  const horizonY = h * 0.52;
  // Nose + prop
  ctx.fillStyle = "#c63f2e";
  ctx.beginPath();
  ctx.moveTo(w * 0.445, h); ctx.quadraticCurveTo(w * 0.48, horizonY + 30, w * 0.5, horizonY + 18);
  ctx.quadraticCurveTo(w * 0.52, horizonY + 30, w * 0.555, h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(30,34,40,${0.10 + state.throttle * 0.14})`;
  ctx.beginPath(); ctx.ellipse(w / 2, horizonY + 16, w * 0.21, 12, 0, 0, 7); ctx.fill();
  // Canopy frame
  ctx.strokeStyle = "rgba(20,32,42,.9)"; ctx.lineWidth = Math.max(10, w * 0.014);
  ctx.beginPath(); ctx.moveTo(w * 0.06, h); ctx.quadraticCurveTo(w * 0.10, h * 0.18, w * 0.34, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.94, h); ctx.quadraticCurveTo(w * 0.90, h * 0.18, w * 0.66, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.5, h * 0.16); ctx.stroke();
  // Panel
  const py = h * 0.74;
  const panel = ctx.createLinearGradient(0, py, 0, h);
  panel.addColorStop(0, "#2a3a46"); panel.addColorStop(1, "#101c26");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, py + 40);
  ctx.quadraticCurveTo(w * 0.5, py - 46, w, py + 40);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,179,64,.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, py + 40);
  ctx.quadraticCurveTo(w * 0.5, py - 46, w, py + 40); ctx.stroke();
  const gy = py + (h - py) * 0.52, gr = Math.min(w, h) * 0.062;
  gauge(ctx, w * 0.30, gy, gr, state.speed / 95, "SPEED", Math.round(state.speed * 1.94) + "");
  gauge(ctx, w * 0.42, gy - gr * 0.25, gr * 1.12, null, "HORIZON", "", state);
  gauge(ctx, w * 0.54, gy, gr, clamp(state.y / 700, 0, 1), "ALT", Math.round(state.y * 3.28) + "");
  gauge(ctx, w * 0.66, gy, gr, state.throttle, "THR", Math.round(state.throttle * 100) + "%");
  gauge(ctx, w * 0.76, gy, gr * 0.82, state.fuel / 100, "FUEL", Math.round(state.fuel) + "");
  // Warning lamps
  lampRow(ctx, w * 0.5, py + 16, state);
}
function gauge(ctx, x, y, r, frac, label, value, state) {
  ctx.fillStyle = "#0a141c"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = "#ffb340"; ctx.lineWidth = 2.5; ctx.stroke();
  if (state) { // artificial horizon ball
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, 7); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-state.roll);
    ctx.fillStyle = "#4aa3d8"; ctx.fillRect(-r, -r + state.pitch * r * 1.6, r * 2, r * 2);
    ctx.fillStyle = "#8a5a34"; ctx.fillRect(-r, state.pitch * r * 1.6, r * 2, r * 2);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r, state.pitch * r * 1.6); ctx.lineTo(r, state.pitch * r * 1.6); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#ffb340"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - r * 0.5, y); ctx.lineTo(x - r * 0.12, y);
    ctx.moveTo(x + r * 0.12, y); ctx.lineTo(x + r * 0.5, y); ctx.stroke();
  } else {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
      ctx.strokeStyle = i > 8 ? "#ff6b4a" : "#cfe8ef"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
      ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); ctx.stroke();
    }
    const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = "#ffb340"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
  }
  ctx.fillStyle = "#ffe9c4"; ctx.textAlign = "center";
  ctx.font = `700 ${Math.max(9, r * 0.3)}px system-ui, sans-serif`;
  ctx.fillText(value, x, y + r * 0.62);
  ctx.font = `600 ${Math.max(8, r * 0.24)}px system-ui, sans-serif`;
  ctx.fillStyle = "#9fd8d2"; ctx.fillText(label, x, y + r * 1.28);
}
function lampRow(ctx, cx, y, state) {
  const lamps = [
    ["GEAR", state.gear > 0.9 ? "#35e065" : state.gear > 0.1 ? "#ffb340" : "#3a4a54"],
    ["FLAP", state.flaps ? "#ffb340" : "#3a4a54"],
    ["STALL", state.stalling ? "#ff4040" : "#3a4a54"],
    ["FUEL", state.fuel < 18 ? "#ff4040" : "#3a4a54"],
  ];
  ctx.font = "700 10px system-ui, sans-serif"; ctx.textAlign = "center";
  lamps.forEach(([label, color], i) => {
    const x = cx + (i - 1.5) * 64;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#cfe8ef"; ctx.fillText(label, x, y + 20);
  });
}
