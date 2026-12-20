// Keyboard + mouse + touch flight controls, edge-triggered actions queued.
export class FlightInput {
  constructor(canvas) {
    this.keys = new Set(); this.actions = [];
    this.mouseSteer = false; this.mouseX = 0; this.mouseY = 0;
    this.touch = { active: false, dx: 0, dy: 0, throttle: null };
    addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      if (!e.repeat) this.actions.push(k);
      this.keys.add(k);
    });
    addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener("pointerdown", (e) => {
      this.mouseSteer = true; this.setMouse(e, canvas);
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => { if (this.mouseSteer) this.setMouse(e, canvas); });
    const release = () => { this.mouseSteer = false; this.mouseX = 0; this.mouseY = 0; };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
  }
  setMouse(e, canvas) {
    const r = canvas.getBoundingClientRect();
    this.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
  }
  down(...ks) { return ks.some((k) => this.keys.has(k)); }
  drainActions() { const a = this.actions; this.actions = []; return a; }
  // Returns pitch/roll/yaw/throttle deltas for this frame.
  axes(dt) {
    let pitch = 0, roll = 0, yaw = 0, throttle = 0;
    if (this.down("arrowup")) pitch += 1;        // nose up
    if (this.down("arrowdown")) pitch -= 1;
    if (this.down("a", "arrowleft")) roll -= 1;  // bank left
    if (this.down("d", "arrowright")) roll += 1;
    if (this.down("q")) yaw -= 1;
    if (this.down("e")) yaw += 1;
    if (this.down("w", "shift")) throttle += 1;
    if (this.down("s", "control")) throttle -= 1;
    if (this.mouseSteer) {
      roll += Math.max(-1, Math.min(1, this.mouseX * 1.6));
      pitch += Math.max(-1, Math.min(1, -this.mouseY * 1.4));
    }
    return { pitch, roll, yaw, throttle: throttle * dt * 0.55, brake: this.down(" ") };
  }
}
export const HELP_LINES = [
  ["W / S", "throttle"], ["← → or A D", "bank / turn"], ["↑ ↓", "climb / dive"],
  ["Q / E", "rudder"], ["SPACE", "air brake"], ["F", "flaps"], ["G", "landing gear"],
  ["C", "chase / cockpit"], ["Mouse hold", "steer"], ["P", "pause"], ["M", "mute"],
];
