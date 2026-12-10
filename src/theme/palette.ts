// "Pick from my picture": finds the main colours in a picture (k-means) and turns them
// into a few accent + panel colour pairs that read well on Discord.

import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl, type RGB } from "./color";

export interface Palette {
    accent: string;
    tint: string;
    /** the colours it came from, for the little swatch strip */
    swatches: string[];
}

async function samplePixels(src: string, size = 96): Promise<RGB[]> {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    await img.decode();
    const scale = size / Math.max(img.naturalWidth, img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const out: RGB[] = [];
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        out.push([data[i], data[i + 1], data[i + 2]]);
    }
    return out;
}

function kmeans(pixels: RGB[], k: number) {
    // start from pixels spread across the picture, so the result is the same every time
    let centers: RGB[] = Array.from({ length: k }, (_, i) => [...pixels[Math.floor((i + 0.5) * pixels.length / k)]] as RGB);
    const counts = new Array(k).fill(0);
    for (let round = 0; round < 12; round++) {
        const sums = Array.from({ length: k }, () => [0, 0, 0]);
        counts.fill(0);
        for (const p of pixels) {
            let best = 0;
            let bestD = Infinity;
            for (let c = 0; c < k; c++) {
                const d = (p[0] - centers[c][0]) ** 2 + (p[1] - centers[c][1]) ** 2 + (p[2] - centers[c][2]) ** 2;
                if (d < bestD) {
                    bestD = d;
                    best = c;
                }
            }
            sums[best][0] += p[0];
            sums[best][1] += p[1];
            sums[best][2] += p[2];
            counts[best]++;
        }
        centers = centers.map((c, i) => counts[i] ? [sums[i][0] / counts[i], sums[i][1] / counts[i], sums[i][2] / counts[i]] as RGB : c);
    }
    return centers.map((c, i) => ({ color: rgbToHex(c), share: counts[i] / pixels.length }));
}

const hueDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

/** Bright and colourful enough to be an accent, with the lightness fixed so text on it reads well. */
function asAccent(hex: string) {
    const [h, s] = rgbToHsl(hexToRgb(hex));
    return rgbToHex(hslToRgb(h, Math.max(0.6, Math.min(1, s * 1.3)), 0.6));
}

function asTint(hex: string) {
    const [h, s] = rgbToHsl(hexToRgb(hex));
    return rgbToHex(hslToRgb(h, Math.min(0.45, s), 0.09));
}

export async function palettesFromImage(src: string): Promise<Palette[]> {
    const pixels = await samplePixels(src);
    if (!pixels.length) return [];
    const clusters = kmeans(pixels, 7).filter(c => c.share > 0.01);
    const info = clusters.map(c => {
        const [h, s, l] = rgbToHsl(hexToRgb(c.color));
        // how good an accent it would make: colourful, not too dark or washed out, and present
        const vivid = s * (1 - Math.abs(l - 0.55) * 1.4) * (0.5 + Math.sqrt(c.share));
        return { ...c, h, s, l, vivid };
    });
    const byShare = [...info].sort((a, b) => b.share - a.share);
    const swatches = byShare.map(c => c.color);
    const dominant = byShare[0];
    const darkest = [...info].sort((a, b) => a.l - b.l)[0];

    // pick accents with clearly different hues
    const accents: typeof info = [];
    for (const c of [...info].sort((a, b) => b.vivid - a.vivid)) {
        if (accents.every(a => hueDistance(a.h, c.h) > 0.06)) accents.push(c);
        if (accents.length === 4) break;
    }

    const palettes: Palette[] = accents.map((a, i) => ({
        accent: asAccent(a.color),
        tint: asTint(i % 2 === 0 ? dominant.color : darkest.color),
        swatches
    }));
    // and one calm option: the picture's main colour as the accent, nearly black panels
    palettes.push({ accent: asAccent(dominant.color), tint: rgbToHex(hslToRgb(dominant.h, 0.12, 0.06)), swatches });

    const seen = new Set<string>();
    return palettes.filter(p => {
        const key = p.accent + p.tint;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    }).slice(0, 5);
}
