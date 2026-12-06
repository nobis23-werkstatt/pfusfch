/**
 * Klang-Architektur ohne externe Dateien: ein warmer Drone aus reinen Intervallen,
 * ein generierter Hallraum und leise Glockenimpulse. Entsteht erst beim ersten
 * Einschalten (Browser verlangen dafür eine Nutzer-Geste) und bleibt sonst stumm.
 */

const ROOT = 110; // A2
/** Sieben Stufen = sieben Töne einer rein gestimmten Dur-Leiter, die letzte ist die Oktave. */
export const STAGE_RATIOS = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 2];
/** Zehn Skalen-Ebenen, pentatonisch: große Holons klingen tiefer. */
const SCALE_SEMITONES = [14, 12, 9, 7, 4, 2, 0, -3, -5, -8];
const PARTIALS = [
  { ratio: 0.5, gain: 0.3, type: "sine" },
  { ratio: 1, gain: 0.34, type: "triangle" },
  { ratio: 1.5, gain: 0.2, type: "sine" },
  { ratio: 2, gain: 0.13, type: "sine" },
  { ratio: 3, gain: 0.05, type: "sine" },
] as const;
const LEVEL = 0.5;

export interface Tone {
  stage: number;
  scale: number;
  dichte: number;
  org: number;
  impuls: number;
  noise: number;
  refHeld: boolean;
  finale: boolean;
}

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  bus: GainNode;
  send: GainNode;
  filter: BiquadFilterNode;
  oscs: OscillatorNode[];
  gains: GainNode[];
  hiss: GainNode;
  tremolo: GainNode;
}

export class Sound {
  on = false;
  private g: Graph | null = null;
  private root = ROOT;
  private sleep = 0;

  /** Schaltet um und liefert den neuen Zustand. Muss aus einem Klick/Tastendruck kommen. */
  async toggle(tone: Tone): Promise<boolean> {
    if (this.on) {
      this.on = false;
      const g = this.g;
      if (g) {
        g.master.gain.setTargetAtTime(0, g.ctx.currentTime, 0.12);
        this.sleep = window.setTimeout(() => void g.ctx.suspend(), 700);
      }
      return false;
    }
    try {
      window.clearTimeout(this.sleep);
      this.g ??= this.build();
      await this.g.ctx.resume();
      this.on = true;
      this.apply(tone, 0.05);
      this.g.master.gain.setTargetAtTime(LEVEL, this.g.ctx.currentTime, 0.6);
      this.pluck(1, 0.5);
    } catch {
      this.on = false; // kein Audio verfügbar: die Reise bleibt vollständig ohne Ton
    }
    return this.on;
  }

  /** Tab im Hintergrund: Klang ruht. */
  background(hidden: boolean): void {
    if (!this.on || !this.g) return;
    if (hidden) void this.g.ctx.suspend();
    else void this.g.ctx.resume();
  }

  /** Überträgt den Zustand der Reise auf den Drone. Alle Wechsel gleiten. */
  apply(tone: Tone, glide = 0.35): void {
    const g = this.g;
    if (!g || !this.on) return;
    const now = g.ctx.currentTime;
    const st = tone.stage;

    let ratio = STAGE_RATIOS[st];
    if (st === 1) ratio *= Math.pow(2, SCALE_SEMITONES[tone.scale] / 12);
    this.root = ROOT * ratio;

    // Helligkeit 0..1 öffnet den Filter und die Obertöne
    const bright = [0.3, 0.42, tone.dichte, 0.25 + tone.org * 0.5, 0.3 + tone.impuls * 0.45, 0.5, tone.finale ? 0.85 : 0.5][st];
    // Verstimmung in Cent: nur in der Kohärenz-Stufe hörbar als Schwebung
    const rough = st === 5 && !tone.refHeld ? tone.noise : 0;
    // 32. Impuls pulsiert (laufende Welle), 33. steht still
    const pulse = st === 4 ? (1 - tone.impuls) * 0.3 : 0;
    const air = st === 5 ? rough * 0.03 : st === 2 ? tone.dichte * 0.012 : 0;

    g.oscs.forEach((osc, i) => {
      osc.frequency.setTargetAtTime(this.root * PARTIALS[i].ratio, now, glide);
      osc.detune.setTargetAtTime((i - 2) * 19 * rough, now, 0.25);
      const upper = i >= 2 ? 0.55 + bright * 0.9 : 1;
      g.gains[i].gain.setTargetAtTime(PARTIALS[i].gain * upper, now, 0.4);
    });
    g.filter.frequency.setTargetAtTime(380 + bright * bright * 2600, now, 0.3);
    g.tremolo.gain.setTargetAtTime(pulse, now, 0.3);
    g.hiss.gain.setTargetAtTime(air, now, 0.2);
  }

  /** Leiser Glockenimpuls über dem aktuellen Grundton. */
  pluck(ratio = 1, velocity = 0.5, delay = 0, decay = 1.7): void {
    const g = this.g;
    if (!g || !this.on) return;
    const t = g.ctx.currentTime + delay;
    const f = this.root * 2 * ratio;
    const env = g.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.11 * velocity, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    env.connect(g.master);
    env.connect(g.send);
    [1, 2.01, 3].forEach((h, i) => {
      const o = g.ctx.createOscillator();
      const og = g.ctx.createGain();
      o.type = "sine";
      o.frequency.value = f * h;
      og.gain.value = [1, 0.28, 0.1][i];
      o.connect(og).connect(env);
      o.start(t);
      o.stop(t + decay + 0.1);
    });
  }

  stageChime(): void {
    this.pluck(1, 0.5, 0.08);
    this.pluck(1.5, 0.3, 0.24);
  }

  answer(correct: boolean): void {
    if (correct) {
      this.pluck(1.5, 0.45);
      this.pluck(2, 0.35, 0.13);
    } else {
      this.pluck(0.5, 0.3, 0, 1.1);
    }
  }

  /** Synthese: alle sieben Stufen klingen nacheinander auf und bleiben als Akkord stehen. */
  finale(): void {
    STAGE_RATIOS.forEach((r, i) => this.pluck(r / 2, 0.42, i * 0.16, 5.5));
    this.pluck(2, 0.3, 7 * 0.16, 6);
  }

  private build(): Graph {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(ctx.destination);

    // Hallraum: abklingendes, nach hinten dunkler werdendes Rauschen als Impulsantwort
    const seconds = 3.2;
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        const p = i / data.length;
        low += (Math.random() * 2 - 1 - low) * (0.5 - p * 0.42);
        data[i] = low * Math.pow(1 - p, 2.6);
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    const send = ctx.createGain();
    send.gain.value = 0.7;
    send.connect(reverb).connect(wet).connect(master);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 600;
    filter.Q.value = 0.4;
    const bus = ctx.createGain();
    bus.gain.value = 0.8;
    filter.connect(bus);
    bus.connect(master);
    bus.connect(send);

    // Tremolo: ein LFO atmet auf dem Bus-Pegel
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 2.2;
    const tremolo = ctx.createGain();
    tremolo.gain.value = 0;
    lfo.connect(tremolo).connect(bus.gain);
    lfo.start();

    const oscs: OscillatorNode[] = [];
    const gains: GainNode[] = [];
    PARTIALS.forEach((p, i) => {
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.value = ROOT * p.ratio;
      const gain = ctx.createGain();
      gain.gain.value = p.gain;
      // kaum hörbare, langsame Drift hält den Drone lebendig
      const drift = ctx.createOscillator();
      drift.frequency.value = 0.05 + i * 0.017;
      const depth = ctx.createGain();
      depth.gain.value = 3.5;
      drift.connect(depth).connect(osc.detune);
      drift.start();
      osc.connect(gain).connect(filter);
      osc.start();
      oscs.push(osc);
      gains.push(gain);
    });

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1400;
    band.Q.value = 0.6;
    const hiss = ctx.createGain();
    hiss.gain.value = 0;
    src.connect(band).connect(hiss).connect(master);
    src.start();

    return { ctx, master, bus, send, filter, oscs, gains, hiss, tremolo };
  }
}
