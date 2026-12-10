/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { THEMES_DIR } from "@main/utils/constants";
import { ensureSafePath } from "@main/utils/ensureSafePath";
import { IpcMainInvokeEvent } from "electron";
import { readFile, stat, writeFile } from "fs/promises";
import { extname } from "path";

const SOUND_EXTENSIONS = new Set([".ogg", ".mp3", ".wav", ".flac", ".m4a", ".opus", ".webm"]);
const MAX_BYTES = 8 * 1024 * 1024;

// The page cannot fetch vencord:// and playing it through <audio> crashes the renderer,
// so sound files are read here, in the main process, and handed over as bytes.
export async function readThemeSound(_: IpcMainInvokeEvent, path: string) {
    const file = ensureSafePath(THEMES_DIR, path);
    if (!file || !SOUND_EXTENSIONS.has(extname(file).toLowerCase())) return null;
    try {
        if ((await stat(file)).size > MAX_BYTES) return null;
        return new Uint8Array(await readFile(file));
    } catch {
        return null;
    }
}

// Alt+Shift+D in Discord: a list of the elements under the cursor and what paints them,
// written to themes\te-debug.txt, for finding which part of Discord to style.
export async function writeDebug(_: IpcMainInvokeEvent, text: string) {
    const file = ensureSafePath(THEMES_DIR, "te-debug.txt");
    if (!file || typeof text !== "string") return false;
    await writeFile(file, text.slice(0, 200_000), "utf-8");
    return true;
}
