/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import definePlugin, { makeRange, OptionType, PluginNative } from "@utils/types";
import { SelectedChannelStore, showToast, UserStore } from "@webpack/common";

import { playEnter, releaseCurrentItem, setHoveredPanel, stopDepth, updateItem, updatePanels } from "./depth";
import { burst, ring, startParticles, stopParticles, trail } from "./particles";
import { hasSound, play, setPack, SoundKind, stopSounds } from "./sounds";
import { BASE_CSS, readThemeConfig, ThemeConfig } from "./theme";

const Native = VencordNative.pluginHelpers.ThemeEngine as PluginNative<typeof import("./native")>;

const settings = definePluginSettings({
    preview: {
        type: OptionType.COMPONENT,
        component: () => <PreviewButtons />
    },
    colors: {
        type: OptionType.STRING,
        description: "Particle colours for the trail and effects, separated by commas (a theme can override these)",
        default: "#5c000f, #7a0014, #94001b, #b3001f, #d0102a"
    },
    trail: {
        type: OptionType.BOOLEAN,
        description: "Particle trail behind the cursor",
        default: true
    },
    trailAmount: {
        type: OptionType.SLIDER,
        description: "Trail: how many particles",
        markers: makeRange(1, 10, 1),
        default: 4,
        stickToMarkers: false
    },
    particleSize: {
        type: OptionType.SLIDER,
        description: "Particle size",
        markers: makeRange(1, 8, 1),
        default: 3,
        stickToMarkers: false
    },
    lifetime: {
        type: OptionType.SLIDER,
        description: "How long particles last (seconds)",
        markers: [0.2, 0.4, 0.6, 0.8, 1, 1.5, 2],
        default: 0.8,
        stickToMarkers: false
    },
    gravity: {
        type: OptionType.SLIDER,
        description: "How much particles fall (0 = they just drift)",
        markers: makeRange(0, 10, 1),
        default: 3,
        stickToMarkers: false
    },
    glow: {
        type: OptionType.BOOLEAN,
        description: "Soft glow around particles",
        default: true
    },
    clickBurst: {
        type: OptionType.BOOLEAN,
        description: "Burst of particles and a ripple when you click",
        default: true
    },
    magnetic: {
        type: OptionType.BOOLEAN,
        description: "Buttons lean slightly towards your cursor",
        default: true
    },
    depthPanels: {
        type: OptionType.BOOLEAN,
        description: "3D panels: servers, channels, chat and members turn towards the cursor",
        default: true
    },
    panelTilt: {
        type: OptionType.SLIDER,
        description: "3D panels: how far they turn (degrees)",
        markers: makeRange(0, 10, 1),
        default: 4,
        stickToMarkers: false
    },
    depthEnter: {
        type: OptionType.BOOLEAN,
        description: "3D entrance: the chat swings in when you switch channel, the channel list too when you switch server",
        default: true
    },
    depthHover: {
        type: OptionType.BOOLEAN,
        description: "3D hover: the message, channel or member under the cursor zooms in and tilts",
        default: true
    },
    hoverTilt: {
        type: OptionType.SLIDER,
        description: "3D hover: how far items tilt (degrees)",
        markers: makeRange(0, 16, 2),
        default: 8,
        stickToMarkers: false
    },
    mouseTracking: {
        type: OptionType.BOOLEAN,
        description: "Give themes the live mouse position (for backgrounds and spotlights that follow the cursor)",
        default: true
    },
    messageEffects: {
        type: OptionType.BOOLEAN,
        description: "Effects when you get mentioned or a new message arrives",
        default: true
    },
    shakeOnMention: {
        type: OptionType.BOOLEAN,
        description: "Small screen shake when someone mentions you",
        default: false
    },
    typingSounds: {
        type: OptionType.BOOLEAN,
        description: "Typing sounds (from the active theme's sound pack)",
        default: true
    },
    typingVolume: {
        type: OptionType.SLIDER,
        description: "Typing volume",
        markers: makeRange(0, 100, 10),
        default: 35,
        stickToMarkers: false
    },
    eventSounds: {
        type: OptionType.BOOLEAN,
        description: "Sounds for mentions, new messages and clicks (from the active theme)",
        default: true
    },
    effectsVolume: {
        type: OptionType.SLIDER,
        description: "Effects volume",
        markers: makeRange(0, 100, 10),
        default: 45,
        stickToMarkers: false
    }
});

let themeColors: string[] | null = null;
let configKey = "";
let configTimer: ReturnType<typeof setInterval> | undefined;
let style: HTMLStyleElement | null = null;
let layers: HTMLDivElement | null = null;
let video: HTMLVideoElement | null = null;
let spot: HTMLDivElement | null = null;
let lastX: number | null = null;
let lastY: number | null = null;
let magnet: HTMLElement | null = null;
const classTimers = new Map<string, ReturnType<typeof setTimeout>>();
let lastGuildId: string | null | undefined;

const colors = () => themeColors ?? settings.store.colors.split(",").map(c => c.trim()).filter(Boolean);
// What the theme itself asks for (--te-trail, --te-depth, --te-depth-tilt) wins over the plugin settings.
// Themes that don't say anything keep using the settings.
let themeFlags: Pick<ThemeConfig, "trail" | "depth" | "depthTilt"> = { trail: null, depth: null, depthTilt: null };
const trailOn = () => themeFlags.trail ?? settings.store.trail;
const clickBurstOn = () => themeFlags.trail ?? settings.store.clickBurst;
const depthOn = () => themeFlags.depth ?? settings.store.depthPanels;
const hoverDepthOn = () => themeFlags.depth ?? settings.store.depthHover;
const panelTilt = () => themeFlags.depthTilt ?? settings.store.panelTilt;
const typingVolume = () => settings.store.typingVolume / 100;
const effectsVolume = () => settings.store.eventSounds ? settings.store.effectsVolume / 100 : 0;

// Discord rewrites the classes on <html> (for example when you switch between mouse and keyboard),
// which wiped te-active and switched the theme's engine layers off. The engine keeps a list of
// the classes it wants there and puts them back whenever they go missing.
const rootClasses = new Set<string>();
let rootObserver: MutationObserver | null = null;

function restoreRootClasses() {
    const root = document.documentElement;
    for (const name of rootClasses) {
        if (!root.classList.contains(name)) root.classList.add(name);
    }
}

function setRootClass(name: string, on: boolean) {
    if (on) rootClasses.add(name);
    else rootClasses.delete(name);
    document.documentElement.classList.toggle(name, on);
}

/**
 * Adds a class to <html> for a moment, so themes can animate on events.
 * Only for rare events: a class on <html> makes Discord restyle the whole page.
 */
function flashClass(name: string, ms: number) {
    clearTimeout(classTimers.get(name));
    const add = () => {
        setRootClass(name, true);
        classTimers.set(name, setTimeout(() => setRootClass(name, false), ms));
    };
    if (!rootClasses.has(name)) return add();
    // already running: take it off for a frame so the animation starts over
    setRootClass(name, false);
    requestAnimationFrame(() => requestAnimationFrame(add));
}

// ---------- the theme's settings (sounds, colours, video) ----------

async function applyConfig(announce = false) {
    let config: ThemeConfig;
    try {
        config = readThemeConfig();
    } catch {
        return;
    }
    const key = JSON.stringify(config);
    if (key === configKey && !announce) return;
    configKey = key;

    themeColors = config.colors;
    themeFlags = { trail: config.trail, depth: config.depth, depthTilt: config.depthTilt };
    if (!depthOn()) stopDepth();

    if (video) {
        if (config.video && video.getAttribute("src") !== config.video) {
            video.src = config.video;
            video.play().catch(() => { });
        } else if (!config.video && video.hasAttribute("src")) {
            video.removeAttribute("src");
            video.load();
        }
        video.classList.toggle("te-has-video", !!config.video);
    }

    const { loaded, failed } = await setPack(config.sounds);
    if (failed.length) {
        showToast({ text: `ThemeEngine: ${failed.length} sound file(s) couldn't load: ${failed[0].split("/").pop()}` });
    } else if (loaded && announce) {
        showToast({ text: `ThemeEngine: ${loaded} sounds loaded` });
    } else if (loaded) {
        showToast({ text: `ThemeEngine: theme sound pack ready (${loaded} sounds)` });
    }
}

// ---------- mouse ----------

const mouse = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2, frame: 0 };

// Writes the smoothed mouse position into CSS variables on the engine's own layers only,
// so Discord's whole page doesn't have to recalculate styles on every move.
function trackMouse() {
    mouse.sx += (mouse.x - mouse.sx) * 0.08;
    mouse.sy += (mouse.y - mouse.sy) * 0.08;
    const cx = (mouse.sx / innerWidth) * 2 - 1;
    const cy = (mouse.sy / innerHeight) * 2 - 1;
    const { store } = settings;
    if (store.mouseTracking) {
        for (const el of [layers, spot]) {
            if (!el) continue;
            el.style.setProperty("--te-x", `${mouse.sx.toFixed(1)}px`);
            el.style.setProperty("--te-y", `${mouse.sy.toFixed(1)}px`);
            el.style.setProperty("--te-cx", cx.toFixed(4));
            el.style.setProperty("--te-cy", cy.toFixed(4));
        }
    }
    updatePanels(mouse.sx, mouse.sy, depthOn() ? panelTilt() : 0);
    const settled = Math.abs(mouse.x - mouse.sx) < 0.3 && Math.abs(mouse.y - mouse.sy) < 0.3;
    mouse.frame = settled ? 0 : requestAnimationFrame(trackMouse);
}

function updateMagnet(e: MouseEvent) {
    const target = (e.target as Element | null)?.closest?.("button, [role='button']") as HTMLElement | null;
    const el = target && target.offsetWidth < 220 && target.offsetHeight < 90 ? target : null;
    if (magnet && magnet !== el) {
        magnet.style.translate = "";
        magnet.classList.remove("te-magnet");
    }
    magnet = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const ox = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 3;
    const oy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 3;
    el.classList.add("te-magnet");
    el.style.translate = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
}

function onMouseMove(e: MouseEvent) {
    const { store } = settings;
    if (trailOn() && lastX !== null && lastY !== null) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (dx || dy) trail(e.clientX, e.clientY, dx, dy, store.trailAmount);
    }
    lastX = e.clientX;
    lastY = e.clientY;

    if (store.mouseTracking || depthOn()) {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        if (!mouse.frame) mouse.frame = requestAnimationFrame(trackMouse);
    }
    const target = e.target as Element | null;
    setHoveredPanel(target);
    updateItem(target, e.clientX, e.clientY, hoverDepthOn() ? store.hoverTilt : 0);
    if (store.magnetic) updateMagnet(e);
}

function onMouseLeave() {
    lastX = lastY = null;
    setHoveredPanel(null);
    releaseCurrentItem();
}

function onResize() {
    // panels moved: measure them again and settle them into place
    releaseCurrentItem();
    if (!mouse.frame) mouse.frame = requestAnimationFrame(trackMouse);
}

function onMouseDown(e: MouseEvent) {
    if (e.button !== 0 || !clickBurstOn()) return;
    burst(e.clientX, e.clientY, 10, 140);
    ring(e.clientX, e.clientY, 22, 0.5, 1.5);
    void play("click", effectsVolume() * 0.4);
}

// ---------- typing ----------

let typingBox: HTMLElement | null = null;
let typingTimer: ReturnType<typeof setTimeout> | undefined;

/** Marks the chat box with data-te-typing while you type. Touches nothing else, so it costs nothing per key. */
function markTyping(box: HTMLElement | null) {
    if (typingBox !== box) {
        typingBox?.removeAttribute("data-te-typing");
        typingBox = box;
        box?.setAttribute("data-te-typing", "");
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
        typingBox?.removeAttribute("data-te-typing");
        typingBox = null;
    }, 800);
}

// ---------- inspector (Alt+Shift+D) ----------

function describe(el: Element) {
    const id = el.id ? `#${el.id}` : "";
    const classes = typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : "";
    return `${el.tagName.toLowerCase()}${id}${classes}`;
}

function paint(style: CSSStyleDeclaration) {
    const parts: string[] = [];
    const color = style.backgroundColor;
    if (color && color !== "rgba(0, 0, 0, 0)" && color !== "transparent") parts.push(`bg-color: ${color}`);
    if (style.backgroundImage && style.backgroundImage !== "none") parts.push(`bg-image: ${style.backgroundImage.slice(0, 220)}`);
    if (style.opacity !== "1") parts.push(`opacity: ${style.opacity}`);
    if (style.backdropFilter && style.backdropFilter !== "none") parts.push(`backdrop: ${style.backdropFilter}`);
    return parts.join(" | ");
}

/** Writes every element under the cursor, top first, with whatever paints a background. */
async function inspectUnderCursor() {
    const lines = [`ThemeEngine inspector, cursor at ${mouse.x}, ${mouse.y}`, "(* = paints something)", ""];
    for (const el of document.elementsFromPoint(mouse.x, mouse.y)) {
        const own = paint(getComputedStyle(el));
        const before = getComputedStyle(el, "::before").content !== "none" ? paint(getComputedStyle(el, "::before")) : "";
        const after = getComputedStyle(el, "::after").content !== "none" ? paint(getComputedStyle(el, "::after")) : "";
        const marked = own || before || after ? "* " : "  ";
        lines.push(`${marked}${describe(el)}`);
        if (own) lines.push(`      ${own}`);
        if (before) lines.push(`      ::before ${before}`);
        if (after) lines.push(`      ::after ${after}`);
    }
    const ok = await Native.writeDebug(lines.join("\n")).catch(() => false);
    showToast({ text: ok ? "ThemeEngine: wrote themes/te-debug.txt" : "ThemeEngine: couldn't write the inspector file" });
}

function onKeyDown(e: KeyboardEvent) {
    if (e.altKey && e.shiftKey && !e.ctrlKey && e.code === "KeyD") {
        void inspectUnderCursor();
        return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const target = e.target as Element | null;
    if (!target?.closest?.("[class*='channelTextArea_'] [role='textbox']")) return;

    markTyping(target.closest("[class*='channelTextArea_']") as HTMLElement | null);
    if (!settings.store.typingSounds) return;
    // holding a key down repeats fast: skip some so it doesn't turn into a buzz
    if (e.repeat && Math.random() < 0.5) return;

    // Enter sends the message, and sending stays silent
    let kind: SoundKind | null = null;
    if (e.key === "Backspace" || e.key === "Delete") kind = "backspace";
    else if (e.key === " ") kind = "space";
    else if (e.key.length === 1) kind = "key";
    if (!kind) return;

    void play(hasSound(kind) ? kind : "key", typingVolume());
}

// ---------- message effects ----------

/** The element's box, or null when it is missing or hidden (Discord hides the chat while Settings is open). */
function visibleRect(selector: string) {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return rect && rect.width > 0 && rect.height > 0 ? rect : null;
}

const effects = {
    // one slow ripple and a soft scatter of embers
    mention() {
        flashClass("te-mention", 2000);
        if (settings.store.shakeOnMention) flashClass("te-shake", 450);
        if (settings.store.messageEffects) {
            const chat = visibleRect("[class*='chatContent_']");
            const x = chat ? chat.left + chat.width / 2 : innerWidth / 2;
            const y = chat ? chat.top + chat.height / 2 : innerHeight / 2;
            ring(x, y, Math.min(innerWidth, innerHeight) * 0.35, 1.8, 1.5);
            burst(x, y, 20, 110, 0, Math.PI * 2, { life: 2.4, gravity: -0.2 });
        }
        void play("mention", effectsVolume() * 0.55);
    },
    message() {
        flashClass("te-message", 1000);
        void play("message", effectsVolume() * 0.4);
    }
};

interface MessageLite {
    channel_id: string;
    author?: { id: string; };
    mentions?: { id: string; }[];
}

function onMessage(message: MessageLite, optimistic: boolean) {
    const me = UserStore.getCurrentUser()?.id;
    if (!me || !message?.author) return;
    const inView = message.channel_id === SelectedChannelStore.getChannelId();

    // nothing happens for your own messages
    if (optimistic || message.author.id === me) return;
    if (message.mentions?.some(u => u.id === me)) effects.mention();
    else if (inView) effects.message();
}

// ---------- settings page preview ----------

function PreviewButtons() {
    const typingDemo = () => {
        const kinds: SoundKind[] = ["key", "key", "key", "space", "key", "key", "backspace", "key"];
        kinds.forEach((kind, i) => setTimeout(() => void play(hasSound(kind) ? kind : "key", typingVolume()), i * 110));
    };
    return (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <Button size="small" onClick={() => effects.mention()}>Preview: mention</Button>
            <Button size="small" onClick={() => effects.message()}>Preview: new message</Button>
            <Button size="small" onClick={typingDemo}>Preview: typing</Button>
            <Button size="small" variant="secondary" onClick={() => void applyConfig(true)}>Reload theme sounds</Button>
        </div>
    );
}

export default definePlugin({
    name: "ThemeEngine",
    description: "Gives themes superpowers: cursor trail, click bursts, message effects, typing and event sounds, live mouse position and video backgrounds",
    authors: [{ name: "Theme Forge", id: 0n }],
    // on straight after a Theme Forge install, so themes get their effects without a trip to settings
    enabledByDefault: true,
    settings,

    flux: {
        CHANNEL_SELECT({ guildId }: { guildId?: string | null; }) {
            const { store } = settings;
            const serverChanged = (guildId ?? null) !== lastGuildId;
            lastGuildId = guildId ?? null;
            if (!store.depthEnter || !depthOn()) return;
            // Discord swaps in the new channel a moment after this
            setTimeout(() => {
                if (serverChanged) playEnter(["channels"], -1);
                playEnter(["chat"], 1);
            }, 40);
        },
        MESSAGE_CREATE({ message, optimistic }: { message: MessageLite; optimistic: boolean; }) {
            try {
                onMessage(message, optimistic);
            } catch { }
        }
    },

    start() {
        style = document.createElement("style");
        style.id = "te-base-css";
        style.textContent = BASE_CSS;
        document.head.appendChild(style);

        layers = document.createElement("div");
        layers.id = "te-layers";
        video = document.createElement("video");
        video.id = "te-video";
        Object.assign(video, { muted: true, loop: true, autoplay: true, playsInline: true });
        const bg = document.createElement("div");
        bg.id = "te-bg";
        layers.append(video, bg);
        spot = document.createElement("div");
        spot.id = "te-spot";
        document.body.prepend(layers);
        document.body.appendChild(spot);
        setRootClass("te-active", true);
        rootObserver = new MutationObserver(restoreRootClasses);
        rootObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

        startParticles(() => ({
            colors: colors(),
            size: settings.store.particleSize,
            lifetime: settings.store.lifetime,
            gravity: settings.store.gravity,
            glow: settings.store.glow
        }));

        window.addEventListener("mousemove", onMouseMove, { passive: true });
        window.addEventListener("scroll", releaseCurrentItem, { capture: true, passive: true });
        window.addEventListener("resize", onResize);
        window.addEventListener("mousedown", onMouseDown, { passive: true });
        document.addEventListener("keydown", onKeyDown, true);
        document.documentElement.addEventListener("mouseleave", onMouseLeave);

        // themes load and change at any time, so check their settings every couple of seconds
        setTimeout(() => void applyConfig(), 1500);
        configTimer = setInterval(() => void applyConfig(), 2000);
    },

    stop() {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("scroll", releaseCurrentItem, { capture: true });
        window.removeEventListener("resize", onResize);
        window.removeEventListener("mousedown", onMouseDown);
        document.removeEventListener("keydown", onKeyDown, true);
        document.documentElement.removeEventListener("mouseleave", onMouseLeave);
        clearInterval(configTimer);
        if (mouse.frame) cancelAnimationFrame(mouse.frame);
        mouse.frame = 0;
        classTimers.forEach(t => clearTimeout(t));
        classTimers.clear();
        if (magnet) magnet.style.translate = "";
        magnet = null;
        clearTimeout(typingTimer);
        typingBox?.removeAttribute("data-te-typing");
        typingBox = null;

        stopDepth();
        stopParticles();
        stopSounds();
        style?.remove();
        layers?.remove();
        spot?.remove();
        style = layers = spot = null;
        video = null;
        configKey = "";
        themeColors = null;
        themeFlags = { trail: null, depth: null, depthTilt: null };
        lastX = lastY = null;
        rootObserver?.disconnect();
        rootObserver = null;
        for (const name of rootClasses) document.documentElement.classList.remove(name);
        rootClasses.clear();
    }
});
