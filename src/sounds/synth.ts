// The built-in sound packs are made right here in the browser, from noise and tones,
// so they need no downloads and belong to nobody. Each one is rendered once and cached.

import type { SoundKind } from "../theme/generate";
import type { AlertPack, TypingPack } from "../theme/settings";

export type Pack = Partial<Record<SoundKind, AudioBuffer[]>>;

const RATE = 44100;

type Draw = (ctx: OfflineAudioContext, out: AudioNode) => void;

/** Renders a sound, then evens out its loudness: every built-in sound peaks at the same level, well below clipping. */
async function render(seconds: number, draw: Draw, gain = 1) {
    const ctx = new OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE);
    draw(ctx, ctx.destination);
    const buffer = await ctx.startRendering();
    const data = buffer.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0) {
        const scale = (0.6 * gain) / peak;
        for (let i = 0; i < data.length; i++) data[i] *= scale;
    }
    return buffer;
}

/** a random-number generator with a seed, so every visit makes the same sounds */
function seeded(seed: number) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number, rand: () => number) {
    const buf = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;
    return buf;
}

/** a burst of filtered noise: the body of every click and clack */
function noiseHit(ctx: OfflineAudioContext, out: AudioNode, rand: () => number, at: number, opts: { type: BiquadFilterType; freq: number; q: number; level: number; decay: number }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, opts.decay * 6 + 0.01, rand);
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type;
    filter.frequency.value = opts.freq;
    filter.Q.value = opts.q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(opts.level, at + 0.0015);
    env.gain.exponentialRampToValueAtTime(0.0001, at + opts.decay * 6);
    src.connect(filter).connect(env).connect(out);
    src.start(at);
}

/** a short tone that falls in pitch: thumps, thocks and pops */
function tone(ctx: OfflineAudioContext, out: AudioNode, at: number, opts: { type?: OscillatorType; from: number; to: number; level: number; decay: number; sweep?: number }) {
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.from, at);
    osc.frequency.exponentialRampToValueAtTime(opts.to, at + (opts.sweep ?? opts.decay));
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(opts.level, at + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, at + opts.decay * 5);
    osc.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + opts.decay * 5 + 0.02);
}

/** a bell-like note: a tone plus a few quieter overtones */
function bell(ctx: OfflineAudioContext, out: AudioNode, at: number, freq: number, level: number, decay: number) {
    const partials: [number, number][] = [[1, 1], [2.01, 0.35], [3.02, 0.14], [4.2, 0.06]];
    for (const [mul, amp] of partials) {
        tone(ctx, out, at, { from: freq * mul, to: freq * mul * 0.999, level: level * amp, decay: decay / mul });
    }
}

type TypingKind = "key" | "space" | "backspace";

const TYPING: Record<Exclude<TypingPack, "none" | "custom">, (kind: TypingKind, i: number) => Promise<AudioBuffer>> = {
    typewriter: (kind, i) => {
        const rand = seeded(100 + i + (kind === "space" ? 50 : kind === "backspace" ? 80 : 0));
        return render(0.35, (ctx, out) => {
            const pitch = 0.85 + rand() * 0.3;
            if (kind === "key") {
                noiseHit(ctx, out, rand, 0, { type: "bandpass", freq: 3200 * pitch, q: 1.4, level: 0.9, decay: 0.008 });
                noiseHit(ctx, out, rand, 0.004, { type: "highpass", freq: 6000, q: 0.7, level: 0.35, decay: 0.003 });
                tone(ctx, out, 0, { from: 180 * pitch, to: 90, level: 0.45, decay: 0.012 });
                noiseHit(ctx, out, rand, 0.045 + rand() * 0.01, { type: "bandpass", freq: 1800 * pitch, q: 2, level: 0.25, decay: 0.006 });
            } else if (kind === "space") {
                noiseHit(ctx, out, rand, 0, { type: "bandpass", freq: 1500, q: 1, level: 0.8, decay: 0.012 });
                tone(ctx, out, 0, { from: 130, to: 70, level: 0.6, decay: 0.02 });
                noiseHit(ctx, out, rand, 0.06, { type: "bandpass", freq: 1100, q: 1.5, level: 0.3, decay: 0.01 });
            } else {
                noiseHit(ctx, out, rand, 0, { type: "bandpass", freq: 2600, q: 1.6, level: 0.7, decay: 0.006 });
                noiseHit(ctx, out, rand, 0.05, { type: "bandpass", freq: 2200, q: 1.6, level: 0.55, decay: 0.006 });
            }
        });
    },
    soft: (kind, i) => {
        const rand = seeded(200 + i + (kind === "space" ? 50 : kind === "backspace" ? 80 : 0));
        return render(0.2, (ctx, out) => {
            const pitch = 0.9 + rand() * 0.2;
            const f = kind === "space" ? 700 : kind === "backspace" ? 1300 : 1100 * pitch;
            noiseHit(ctx, out, rand, 0, { type: "lowpass", freq: f, q: 0.8, level: 0.8, decay: kind === "space" ? 0.012 : 0.007 });
            tone(ctx, out, 0, { from: kind === "space" ? 150 : 240 * pitch, to: 110, level: 0.25, decay: 0.01 });
        }, 0.9);
    },
    mechanical: (kind, i) => {
        const rand = seeded(300 + i + (kind === "space" ? 50 : kind === "backspace" ? 80 : 0));
        return render(0.25, (ctx, out) => {
            const pitch = 0.9 + rand() * 0.25;
            // the switch clicks, then the keycap bottoms out a moment later
            noiseHit(ctx, out, rand, 0, { type: "highpass", freq: 4500 * pitch, q: 0.9, level: 0.75, decay: 0.0035 });
            noiseHit(ctx, out, rand, 0.012, { type: "bandpass", freq: (kind === "space" ? 900 : 1600) * pitch, q: 1.2, level: 0.8, decay: 0.009 });
            tone(ctx, out, 0.012, { from: (kind === "space" ? 160 : 260) * pitch, to: 120, level: 0.5, decay: 0.014 });
            if (kind === "space") noiseHit(ctx, out, rand, 0.03, { type: "lowpass", freq: 600, q: 1, level: 0.4, decay: 0.01 });
        });
    },
    bubble: (kind, i) => {
        const rand = seeded(400 + i + (kind === "space" ? 50 : kind === "backspace" ? 80 : 0));
        return render(0.2, (ctx, out) => {
            const base = kind === "space" ? 320 : kind === "backspace" ? 900 : 500 + rand() * 250;
            const up = kind !== "backspace";
            tone(ctx, out, 0, { from: base, to: up ? base * 2.1 : base * 0.5, level: 0.5, decay: 0.018, sweep: 0.05 });
        });
    }
};

const ALERTS: Record<Exclude<AlertPack, "none" | "custom">, (kind: "mention" | "message") => Promise<AudioBuffer>> = {
    chime: kind => render(1.6, (ctx, out) => {
        if (kind === "mention") {
            bell(ctx, out, 0, 1318.5, 0.35, 0.22);
            bell(ctx, out, 0.11, 1975.5, 0.3, 0.26);
        } else {
            bell(ctx, out, 0, 1568, 0.25, 0.18);
        }
    }),
    soft: kind => render(1.2, (ctx, out) => {
        const notes = kind === "mention" ? [523.25, 659.25, 783.99] : [659.25];
        notes.forEach((f, i) => {
            tone(ctx, out, i * 0.09, { from: f, to: f, level: 0.32, decay: 0.08 });
            tone(ctx, out, i * 0.09, { from: f * 4, to: f * 4, level: 0.05, decay: 0.015 });
        });
    })
};

const cache = new Map<string, Promise<AudioBuffer[]>>();

function cached(key: string, make: () => Promise<AudioBuffer[]>) {
    let p = cache.get(key);
    if (!p) {
        p = make();
        cache.set(key, p);
    }
    return p;
}

export async function builtInTyping(pack: Exclude<TypingPack, "none" | "custom">): Promise<Pack> {
    const make = TYPING[pack];
    const [key, space, backspace] = await Promise.all([
        cached(`${pack}:key`, () => Promise.all([0, 1, 2, 3].map(i => make("key", i)))),
        cached(`${pack}:space`, () => Promise.all([make("space", 0)])),
        cached(`${pack}:backspace`, () => Promise.all([make("backspace", 0)]))
    ]);
    return { key, space, backspace };
}

export async function builtInAlerts(pack: Exclude<AlertPack, "none" | "custom">): Promise<Pack> {
    const make = ALERTS[pack];
    const [mention, message] = await Promise.all([
        cached(`${pack}:mention`, () => Promise.all([make("mention")])),
        cached(`${pack}:message`, () => Promise.all([make("message")]))
    ]);
    return { mention, message };
}

export const TYPING_PACKS: { id: TypingPack; name: string; hint: string }[] = [
    { id: "none", name: "Off", hint: "No typing sounds" },
    { id: "typewriter", name: "Typewriter", hint: "Crisp clacks with a little ring" },
    { id: "mechanical", name: "Mechanical", hint: "Clicky switches, deep thock" },
    { id: "soft", name: "Soft", hint: "Quiet, muffled taps" },
    { id: "bubble", name: "Bubble", hint: "Playful little pops" },
    { id: "custom", name: "Your own", hint: "Upload your recordings" }
];

export const ALERT_PACKS: { id: AlertPack; name: string; hint: string }[] = [
    { id: "none", name: "Off", hint: "Discord's own sounds" },
    { id: "chime", name: "Chime", hint: "Two clear bell notes" },
    { id: "soft", name: "Soft", hint: "A gentle marimba" },
    { id: "custom", name: "Your own", hint: "Upload your sounds" }
];
