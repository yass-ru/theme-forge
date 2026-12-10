// Video backgrounds: Discord themes can't play video files, but they can show an animated
// WebP picture. ffmpeg (running inside this page) turns your clip into one:
// 1920x1080, 30 frames a second, quality 90, looping forever.

import type { FFmpeg } from "@ffmpeg/ffmpeg";

export const MAX_VIDEO_BYTES = 60 * 1024 * 1024;
/** longer loops make very big files, and Discord has to hold all of it in memory */
export const MAX_SECONDS = 20;

// ffmpeg's engine (about 32 MB) is fetched the first time someone converts a video, not before.
// It comes from this site's own ffmpeg/ folder (see vite.config.ts), never another website.
const CORE = new URL("ffmpeg", document.baseURI).href;

let ffmpeg: FFmpeg | null = null;
let loading: Promise<FFmpeg> | null = null;

async function getFFmpeg(onStatus: (text: string) => void) {
    if (ffmpeg) return ffmpeg;
    loading ??= (async () => {
        onStatus("Getting the video converter ready (first time only)…");
        const [{ FFmpeg }, { toBlobURL }] = await Promise.all([import("@ffmpeg/ffmpeg"), import("@ffmpeg/util")]);
        const instance = new FFmpeg();
        await instance.load({
            coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, "text/javascript"),
            wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, "application/wasm")
        });
        ffmpeg = instance;
        return instance;
    })();
    try {
        return await loading;
    } catch (e) {
        loading = null;
        throw e;
    }
}

export interface ConvertOptions {
    start: number;
    seconds: number;
    onStatus: (text: string) => void;
    /** 0-1 */
    onProgress: (value: number) => void;
}

/** How long a video is, read by the browser without converting anything. */
export function videoDuration(file: Blob): Promise<number> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => {
            URL.revokeObjectURL(url);
            resolve(Number.isFinite(v.duration) ? v.duration : 0);
        };
        v.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("This video can't be read. Try an MP4 or WebM file."));
        };
        v.src = url;
    });
}

export async function videoToWebp(file: File, { start, seconds, onStatus, onProgress }: ConvertOptions): Promise<Blob> {
    if (file.size > MAX_VIDEO_BYTES) throw new Error("Videos can be up to 60 MB.");
    const ff = await getFFmpeg(onStatus);
    const input = "input" + (file.name.match(/\.[a-z0-9]+$/i)?.[0] ?? ".mp4");
    const output = "background.webp";
    const length = Math.min(MAX_SECONDS, Math.max(1, seconds));

    // ffmpeg counts progress against the whole input, so measure the time done against the part being used
    const progress = ({ time }: { time: number }) => onProgress(Math.min(0.99, Math.max(0, time / 1e6 / length)));
    ff.on("progress", progress);
    try {
        onStatus("Reading your video…");
        await ff.writeFile(input, new Uint8Array(await file.arrayBuffer()));
        onStatus("Converting… this takes a while for long or detailed clips");
        const code = await ff.exec([
            "-ss", String(Math.max(0, start)),
            "-t", String(length),
            "-i", input,
            "-vf", "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30",
            "-an",
            "-c:v", "libwebp",
            "-quality", "90",
            "-compression_level", "4",
            "-loop", "0",
            "-y", output
        ]);
        if (code !== 0) throw new Error("The video couldn't be converted. Try another clip or a shorter part of it.");
        const data = await ff.readFile(output);
        if (typeof data === "string" || !data.length) throw new Error("The converter made an empty file.");
        onProgress(1);
        return new Blob([new Uint8Array(data)], { type: "image/webp" });
    } finally {
        ff.off("progress", progress);
        await ff.deleteFile(input).catch(() => { });
        await ff.deleteFile(output).catch(() => { });
    }
}
