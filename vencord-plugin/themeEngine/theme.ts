/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { SOUND_KINDS, SoundPack } from "./sounds";

// Everything a theme can hand to the engine, read from CSS variables on :root
export interface ThemeConfig {
    sounds: SoundPack;
    colors: string[] | null;
    video: string | null;
    /** a theme can switch the cursor trail and 3D on or off itself; null leaves it to the plugin settings */
    trail: boolean | null;
    depth: boolean | null;
    depthTilt: number | null;
}

/** "on" / "off" (also yes/no, true/false, 1/0); anything else means the theme doesn't say */
function parseSwitch(raw: string) {
    const v = raw.replace(/["']/g, "").trim().toLowerCase();
    if (["on", "yes", "true", "1"].includes(v)) return true;
    if (["off", "no", "false", "0", "none"].includes(v)) return false;
    return null;
}

/** Turns `"a.ogg", "b.ogg"` into full URLs. Paths without a scheme are relative to the themes folder. */
function parseList(raw: string) {
    return raw
        .split(",")
        .map(s => s.trim().replace(/^url\(|\)$/g, "").replace(/^["']|["']$/g, "").trim())
        .filter(Boolean);
}

function toUrl(path: string) {
    return /^[a-z]+:/i.test(path) ? path : `vencord:///themes/${path.replace(/^\/+/, "")}`;
}

export function readThemeConfig(): ThemeConfig {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => style.getPropertyValue(name).trim();

    const sounds: SoundPack = {};
    for (const kind of SOUND_KINDS) {
        // sounds stay as paths inside the themes folder (or web links); sounds.ts reads them
        const list = parseList(read(`--te-sound-${kind}`)).map(s => s.replace(/^vencord:\/\/\/themes\//i, ""));
        if (list.length) sounds[kind] = list;
    }

    const colors = parseList(read("--te-particle-colors"));
    const video = parseList(read("--te-video"))[0];

    const tilt = parseFloat(read("--te-depth-tilt"));

    return {
        sounds,
        colors: colors.length ? colors : null,
        video: video ? toUrl(video) : null,
        trail: parseSwitch(read("--te-trail")),
        depth: parseSwitch(read("--te-depth")),
        depthTilt: Number.isFinite(tilt) ? Math.min(Math.max(tilt, 0), 12) : null
    };
}

// Layers the engine adds to the page for themes to style:
// #te-layers (behind Discord) holds #te-video and #te-bg; #te-spot sits above Discord.
// All three get live mouse variables: --te-x/--te-y (pixels) and --te-cx/--te-cy (-1 to 1, smoothed).
export const BASE_CSS = `
/* the 3D light variables change every frame on panels and items. Registered as non-inherited,
   they don't reach anything inside, so Discord never restyles a whole panel when the cursor moves. */
@property --te-px { syntax: "<percentage>"; inherits: false; initial-value: 50%; }
@property --te-py { syntax: "<percentage>"; inherits: false; initial-value: 50%; }
@property --te-sx { syntax: "<number>"; inherits: false; initial-value: 0; }
@property --te-sy { syntax: "<number>"; inherits: false; initial-value: 0; }
@property --te-near { syntax: "<number>"; inherits: false; initial-value: 0; }
:where([data-te-panel], [data-te-depth])::before,
:where([data-te-panel], [data-te-depth])::after {
  --te-px: inherit; --te-py: inherit; --te-sx: inherit; --te-sy: inherit; --te-near: inherit;
}
:where(#te-layers) { position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
:where(#te-bg) { position: absolute; inset: 0; }
:where(#te-video) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: none; }
:where(#te-video.te-has-video) { display: block; }
:where(#te-spot) { position: fixed; inset: 0; z-index: 9998; pointer-events: none; display: none; }
:where(.te-magnet) { transition: translate 0.18s ease-out; }
html.te-shake #app-mount { animation: te-shake 0.45s cubic-bezier(.36,.07,.19,.97); }
@keyframes te-shake {
  10%, 90% { translate: -1px 0; }
  20%, 80% { translate: 3px 1px; }
  30%, 50%, 70% { translate: -5px -1px; }
  40%, 60% { translate: 5px 1px; }
}
@media (prefers-reduced-motion: reduce) { html.te-shake #app-mount { animation: none; } }
`;
