// All sound is synthesized with WebAudio: engine, wind, rain, chimes, thuds.
export class FlightAudio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = "square";
    this.engineFilter = ctx.createBiquadFilter(); this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Wind + rain: filtered noise, gain follows airspeed and weather.
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource(); this.noise.buffer = buf; this.noise.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.noise.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master); this.noise.start();
  }
  update(throttle, speed, rain, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, m = this.muted ? 0 : 1;
    const rpm = flying ? 55 + throttle * 95 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 2.02, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(m * (flying ? 0.05 + throttle * 0.075 : 0), t, 0.1);
    this.windFilter.frequency.setTargetAtTime(420 + speed * 9 + rain * 900, t, 0.15);
    this.windGain.gain.setTargetAtTime(m * (flying ? Math.min(0.16, speed / 700) + rain * 0.07 : 0), t, 0.15);
  }
  tone(freq, dur, type = "sine", gain = 0.16, when = 0, slide = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  ring(combo) { this.tone(880 + combo * 60, 0.35, "sine", 0.18); this.tone(1320 + combo * 60, 0.5, "sine", 0.12, 0.07); }
  click() { this.tone(620, 0.06, "triangle", 0.08); }
  warning() { this.tone(980, 0.14, "square", 0.05); }
  thud(hard) { this.tone(hard ? 70 : 110, 0.35, "sine", 0.3, 0, -40); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, "triangle", 0.15, i * 0.13)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
