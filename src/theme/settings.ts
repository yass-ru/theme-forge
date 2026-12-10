// Everything a Theme Forge theme is made of. The editor changes these; generate.ts turns them into CSS.

export type BackgroundKind = "gradient" | "image" | "video";
export type PanelStyle = "floating" | "glass" | "solid";
export type Weather = "none" | "snow" | "rain" | "petals" | "embers" | "stars";
export type CursorKind = "default" | "crosshair" | "dot" | "ring" | "custom";
export type TypingPack = "none" | "typewriter" | "soft" | "mechanical" | "bubble" | "custom";
export type AlertPack = "none" | "chime" | "soft" | "custom";

export interface ThemeSettings {
    meta: {
        name: string;
        author: string;
        description: string;
    };
    background: {
        kind: BackgroundKind;
        /** id of a built-in gradient (see gradients.ts) */
        gradient: string;
        /** uploaded picture or converted video, an asset id */
        asset: string | null;
        /** the point of the picture that stays in view, in percent */
        focusX: number;
        focusY: number;
        /** 0 = full brightness, 0.8 = very dark */
        darkness: number;
        /** px */
        blur: number;
        zoom: number;
        vignette: boolean;
        /** how far the picture follows the mouse, in percent (needs ThemeEngine) */
        follow: number;
    };
    colors: {
        accent: string;
        /** the colour mixed into the panels */
        tint: string;
    };
    panels: {
        style: PanelStyle;
        round: number;
        gap: number;
        /** how dark the panels are: 0 = fully see-through, 0.9 = nearly solid */
        opacity: number;
        clear: {
            chat: boolean;
            channels: boolean;
            members: boolean;
            voice: boolean;
        };
    };
    effects: {
        weather: Weather;
        /** 1 = a few, 3 = lots */
        amount: number;
        /** 0.5 = slow, 2 = fast */
        speed: number;
        grain: boolean;
    };
    cursor: {
        kind: CursorKind;
        color: string;
        /** an uploaded cursor picture, already shrunk to 32px, as a data: URL */
        image: string | null;
        /** particle trail behind the cursor (needs ThemeEngine) */
        trail: boolean;
    };
    motion: {
        hoverLift: boolean;
        imageTilt: boolean;
        serverFlip: boolean;
        /** panels turn towards the cursor and the item under it pops out (needs ThemeEngine) */
        depth: boolean;
        /** how far panels turn, degrees */
        depthTilt: number;
        /** soft light that follows the cursor, 0 = off (needs ThemeEngine) */
        spotlight: number;
    };
    sounds: {
        typing: TypingPack;
        /** asset ids for a custom typing pack */
        keys: string[];
        space: string | null;
        backspace: string | null;
        alerts: AlertPack;
        mention: string | null;
        message: string | null;
    };
    advanced: {
        css: string;
    };
}

export const DEFAULT_SETTINGS: ThemeSettings = {
    meta: { name: "My Theme", author: "", description: "" },
    background: {
        kind: "gradient",
        gradient: "midnight",
        asset: null,
        focusX: 50,
        focusY: 35,
        darkness: 0.2,
        blur: 0,
        zoom: 1,
        vignette: true,
        follow: 2
    },
    colors: { accent: "#7c5cff", tint: "#16131f" },
    panels: {
        style: "floating",
        round: 16,
        gap: 6,
        opacity: 0.45,
        clear: { chat: false, channels: false, members: false, voice: true }
    },
    effects: { weather: "none", amount: 2, speed: 1, grain: false },
    cursor: { kind: "default", color: "#ffffff", image: null, trail: false },
    motion: { hoverLift: true, imageTilt: true, serverFlip: false, depth: false, depthTilt: 4, spotlight: 0 },
    sounds: { typing: "none", keys: [], space: null, backspace: null, alerts: "none", mention: null, message: null },
    advanced: { css: "" }
};

/** A deep copy that also fills in anything missing, so older drafts keep working. */
export function normalizeSettings(input: unknown): ThemeSettings {
    const base = structuredClone(DEFAULT_SETTINGS);
    if (!input || typeof input !== "object") return base;
    const src = input as Record<string, Record<string, unknown>>;
    for (const group of Object.keys(base) as (keyof ThemeSettings)[]) {
        const from = src[group];
        if (!from || typeof from !== "object") continue;
        const target = base[group] as unknown as Record<string, unknown>;
        for (const key of Object.keys(target)) {
            if (!(key in from)) continue;
            const value = from[key];
            const current = target[key];
            if (current && typeof current === "object" && !Array.isArray(current) && value && typeof value === "object") {
                Object.assign(current, value);
            } else if (typeof value === typeof current || current === null || Array.isArray(current)) {
                target[key] = value;
            }
        }
    }
    return base;
}
