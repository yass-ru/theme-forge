// Small colour helpers. Colours travel as "#rrggbb" strings everywhere in the app.

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
    let h = hex.trim().replace(/^#/, "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    const n = parseInt(h.slice(0, 6), 16);
    if (Number.isNaN(n)) return [124, 92, 255];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB) {
    const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
    return `#${c(r)}${c(g)}${c(b)}`;
}

/** "255 42 69", for rgb(var(--x) / 0.5) */
export const rgbTriplet = (hex: string) => hexToRgb(hex).join(" ");

export function mix(a: string, b: string, t: number) {
    const x = hexToRgb(a);
    const y = hexToRgb(b);
    return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
    return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
    if (s === 0) return [l * 255, l * 255, l * 255];
    const hue = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}

/** The same hue, with lightness and saturation set (0-1). */
export function withHsl(hex: string, sat: number | null, light: number) {
    const [h, s] = rgbToHsl(hexToRgb(hex));
    return rgbToHex(hslToRgb(h, sat ?? s, light));
}

/** How bright a colour looks, 0-1. */
export function luminance(hex: string) {
    const [r, g, b] = hexToRgb(hex).map(v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** An accent colour that reads well on a dark panel: bright enough, never grey. */
export function vividAccent(hex: string) {
    const [h, s, l] = rgbToHsl(hexToRgb(hex));
    // white, grey and silver stay neutral, just bright enough to see
    if (s < 0.1) return rgbToHex(hslToRgb(h, s, Math.max(l, 0.72)));
    return rgbToHex(hslToRgb(h, Math.max(s, 0.55), Math.min(Math.max(l, 0.52), 0.68)));
}

/** A very dark version of a colour, for the panels. */
export function deepTint(hex: string) {
    const [h, s, l] = rgbToHsl(hexToRgb(hex));
    return rgbToHex(hslToRgb(h, Math.min(s, 0.45), Math.min(0.05, l * 0.55)));
}
