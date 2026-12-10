/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { PluginNative } from "@utils/types";

export const SOUND_KINDS = ["key", "space", "backspace", "message", "mention", "click"] as const;
export type SoundKind = typeof SOUND_KINDS[number];
export type SoundPack = Partial<Record<SoundKind, string[]>>;

const Native = VencordNative.pluginHelpers.ThemeEngine as PluginNative<typeof import("./native")>;

let audio: AudioContext | null = null;
let output: AudioNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const voices: AudioBufferSourceNode[] = [];
let pack: SoundPack = {};

// Fast typing stacks many sounds on top of each other. Past this many, the oldest is cut,
// and everything goes through a limiter so the sum never clips into crackle.
const MAX_VOICES = 6;

function context() {
    if (!audio) {
        audio = new AudioContext({ latencyHint: "interactive" });
        const limiter = audio.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;
        const master = audio.createGain();
        master.gain.value = 0.8;
        master.connect(limiter).connect(audio.destination);
        output = master;
    }
    if (audio.state === "suspended") void audio.resume();
    return audio;
}

/** Theme files (a path inside the themes folder) come through the main process; web links are fetched. */
async function readBytes(source: string): Promise<ArrayBuffer | null> {
    if (/^https?:/i.test(source)) {
        const r = await fetch(source);
        return r.ok ? r.arrayBuffer() : null;
    }
    const bytes = await Native.readThemeSound(source);
    return bytes ? bytes.slice().buffer : null;
}

function load(source: string) {
    let buffer = buffers.get(source);
    if (!buffer) {
        buffer = readBytes(source)
            .then(data => data ? context().decodeAudioData(data) : null)
            .catch(() => null);
        buffers.set(source, buffer);
    }
    return buffer;
}

/** Loads every file of a pack. Resolves to how many files loaded and which failed. */
export async function setPack(next: SoundPack) {
    pack = next;
    const sources = Object.values(next).flat();
    const results = await Promise.all(sources.map(s => load(s)));
    return {
        loaded: results.filter(Boolean).length,
        failed: sources.filter((_, i) => !results[i])
    };
}

export function hasSound(kind: SoundKind) {
    return !!pack[kind]?.length;
}

/** Plays a random file of that kind. Pitch varies slightly so repeats don't sound robotic. */
export async function play(kind: SoundKind, volume: number, pitchJitter = 0.06) {
    const sources = pack[kind];
    if (!sources?.length || volume <= 0) return;
    const buffer = await load(sources[Math.floor(Math.random() * sources.length)]);
    if (!buffer) return;

    const ctx = context();
    while (voices.length >= MAX_VOICES) {
        const oldest = voices.shift();
        try { oldest?.stop(); } catch { }
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
    gain.gain.value = volume;
    source.connect(gain).connect(output!);
    voices.push(source);
    source.onended = () => {
        const i = voices.indexOf(source);
        if (i !== -1) voices.splice(i, 1);
        source.disconnect();
        gain.disconnect();
    };
    source.start();
}

export function stopSounds() {
    void audio?.close();
    audio = null;
    output = null;
    voices.length = 0;
    buffers.clear();
    pack = {};
}
