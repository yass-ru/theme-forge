// The download: a zip you unpack straight into Vencord's themes folder.
//   <name>.theme.css
//   assets/<name>/background.webp
//   assets/<name>/sounds/key-1.wav ...
//   HOW TO INSTALL.txt

import JSZip from "jszip";
import { builtInAlerts, builtInTyping, type Pack } from "../sounds/synth";
import { toWav, trimTail } from "../sounds/wav";
import { loadAsset, type Asset } from "../storage/db";
import { generateTheme, slugify, type SoundKind } from "../theme/generate";
import type { ThemeSettings } from "../theme/settings";

const EXT: Record<string, string> = {
    "image/webp": "webp",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/avif": "avif",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
    "audio/flac": "flac",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/webm": "webm",
    "audio/opus": "opus"
};

function extOf(asset: Asset) {
    return EXT[asset.type] ?? asset.name.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() ?? "bin";
}

const README = (file: string) => `HOW TO INSTALL YOUR THEME
=========================

1. Open Discord. Go to User Settings > Vencord > Themes.
2. Click "Open Themes Folder".
3. Unzip everything in this zip into that folder, keeping the "assets" folder as it is.
   (You should end up with ${file} and an "assets" folder side by side.)
4. Back in Discord, turn on the theme in the Themes list.

The moving background, cursor trail, 3D panels and sounds need the ThemeEngine plugin
(it comes with the Theme Forge installer). Without it, the theme still works and looks
the same, just without those extras.

Made with Theme Forge.
`;

async function soundFiles(s: ThemeSettings): Promise<{ files: Map<string, Blob>; paths: Partial<Record<SoundKind, string[]>> }> {
    const files = new Map<string, Blob>();
    const paths: Partial<Record<SoundKind, string[]>> = {};
    const addBuffer = (kind: SoundKind, name: string, buffer: AudioBuffer) => {
        files.set(name, toWav(trimTail(buffer)));
        (paths[kind] ??= []).push(name);
    };
    const addAsset = async (kind: SoundKind, name: string, id: string | null) => {
        if (!id) return;
        const asset = await loadAsset(id);
        if (!asset) return;
        const file = `${name}.${extOf(asset)}`;
        files.set(file, asset.blob);
        (paths[kind] ??= []).push(file);
    };
    const addPack = (pack: Pack) => {
        for (const [kind, list] of Object.entries(pack) as [SoundKind, AudioBuffer[]][]) {
            list.forEach((b, i) => addBuffer(kind, list.length > 1 ? `${kind}-${i + 1}.wav` : `${kind}.wav`, b));
        }
    };

    if (s.sounds.typing === "custom") {
        for (let i = 0; i < s.sounds.keys.length; i++) await addAsset("key", `key-${i + 1}`, s.sounds.keys[i]);
        await addAsset("space", "space", s.sounds.space);
        await addAsset("backspace", "backspace", s.sounds.backspace);
    } else if (s.sounds.typing !== "none") {
        addPack(await builtInTyping(s.sounds.typing));
    }
    if (s.sounds.alerts === "custom") {
        await addAsset("mention", "mention", s.sounds.mention);
        await addAsset("message", "message", s.sounds.message);
    } else if (s.sounds.alerts !== "none") {
        addPack(await builtInAlerts(s.sounds.alerts));
    }
    return { files, paths };
}

export async function buildThemeZip(s: ThemeSettings): Promise<{ blob: Blob; fileName: string }> {
    const slug = slugify(s.meta.name);
    const zip = new JSZip();
    const folder = `assets/${slug}`;

    let backgroundPath: string | null = null;
    let backgroundAsset: Asset | null = null;
    if (s.background.kind !== "gradient" && s.background.asset) {
        backgroundAsset = await loadAsset(s.background.asset);
        if (backgroundAsset) {
            backgroundPath = `${folder}/background.${extOf(backgroundAsset)}`;
            zip.file(backgroundPath, backgroundAsset.blob);
        }
    }

    const { files, paths } = await soundFiles(s);
    const soundPaths: Partial<Record<SoundKind, string[]>> = {};
    for (const [name, blob] of files) zip.file(`${folder}/sounds/${name}`, blob);
    for (const [kind, list] of Object.entries(paths) as [SoundKind, string[]][]) {
        soundPaths[kind] = list.map(name => `${folder}/sounds/${name}`);
    }

    // "?v=" makes Discord load the new picture after an update instead of an old cached one.
    // Vencord only strips "?v=" followed by digits, so it must be a plain number.
    const stamp = String(Date.now());
    const css = generateTheme(s, {
        assetUrl: () => (backgroundPath ? `vencord:///themes/${backgroundPath}?v=${stamp}` : null),
        sounds: soundPaths
    });
    const cssName = `${slug}.theme.css`;
    zip.file(cssName, css);
    zip.file("HOW TO INSTALL.txt", README(cssName));

    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
    return { blob, fileName: `${slug}.zip` };
}

/** Just the CSS, with the picture written into it, for pasting or for themes without sounds. */
export async function buildSingleCss(s: ThemeSettings): Promise<{ blob: Blob; fileName: string }> {
    let dataUrl: string | null = null;
    if (s.background.kind !== "gradient" && s.background.asset) {
        const asset = await loadAsset(s.background.asset);
        if (asset) {
            dataUrl = await new Promise<string>((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(r.result as string);
                r.onerror = () => reject(r.error);
                r.readAsDataURL(asset.blob);
            });
        }
    }
    const css = generateTheme(s, { assetUrl: () => dataUrl });
    return { blob: new Blob([css], { type: "text/css" }), fileName: `${slugify(s.meta.name)}.theme.css` };
}

export function saveBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
