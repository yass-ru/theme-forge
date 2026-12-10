// Plays sounds the same way ThemeEngine does inside Discord: a few voices at most,
// a little pitch wobble so repeats don't sound robotic, and a limiter so it never clips.

import type { SoundKind } from "../theme/generate";
import type { Pack } from "./synth";

const MAX_VOICES = 6;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const voices: AudioBufferSourceNode[] = [];
let pack: Pack = {};
const lastIndex = new Map<SoundKind, number>();

function audio() {
    if (!ctx) {
        ctx = new AudioContext({ latencyHint: "interactive" });
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;
        master = ctx.createGain();
        master.gain.value = 0.8;
        master.connect(limiter).connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
}

export function setPack(next: Pack) {
    pack = next;
}

export const hasSound = (kind: SoundKind) => !!pack[kind]?.length;

/** volume 0-1 */
export function play(kind: SoundKind, volume: number, pitchJitter = 0.05) {
    const list = pack[kind];
    if (!list?.length || volume <= 0) return;
    const c = audio();
    // never the same recording twice in a row, if there is a choice
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === lastIndex.get(kind)) i = (i + 1) % list.length;
    lastIndex.set(kind, i);

    const src = c.createBufferSource();
    src.buffer = list[i];
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
    const gain = c.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(master!);
    src.onended = () => {
        const at = voices.indexOf(src);
        if (at >= 0) voices.splice(at, 1);
    };
    voices.push(src);
    while (voices.length > MAX_VOICES) {
        const old = voices.shift()!;
        try {
            old.stop();
        } catch { /* already finished */ }
    }
    src.start();
}

/** Plays one sound right away, for the "listen" buttons. */
export function playBuffer(buffer: AudioBuffer, volume: number, delay = 0) {
    const c = audio();
    const src = c.createBufferSource();
    src.buffer = buffer;
    const gain = c.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(master!);
    src.start(c.currentTime + delay);
}

/** Turns an uploaded file into something playable. */
export async function decode(blob: Blob) {
    const data = await blob.arrayBuffer();
    return audio().decodeAudioData(data);
}
