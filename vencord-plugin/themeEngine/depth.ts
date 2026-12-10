/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// 3D depth, lit by the cursor as if it were a lamp:
//   - Discord's big panels turn towards the cursor and cast their shadow away from it
//   - the item under the cursor (message, channel, DM, member) zooms out as a tilted card
//   - switching channel or server swings the panels in
//
// Only each element's own transform, opacity and a few "light" variables change. The variables
// are registered as non-inherited (see BASE_CSS in theme.ts), so Discord never restyles what is
// inside a panel when they move. Themes draw the look with:
//   [data-te-panel]          every panel; "hover" on the one under the cursor
//   [data-te-depth]          the popped-out item
//   --te-px / --te-py        where the light is on that element (percent)
//   --te-sx / --te-sy        which way its shadow falls (-1 to 1)
//   --te-near                how close the cursor is (0 to 1)

interface PanelKind {
    selector: string;
    /** how strongly it turns; the chat is mostly text, so it turns less */
    weight: number;
}

const PANEL_KINDS: PanelKind[] = [
    { selector: "[class*='guilds_']", weight: 1 },
    { selector: "[class*='sidebarList_']", weight: 1 },
    { selector: "[class*='chatContent_']", weight: 0.55 },
    { selector: "[class*='membersWrap_']", weight: 1 }
];

const ITEM_SELECTOR = [
    "li[id^='chat-messages-'] > div",
    "[data-list-item-id]:not([data-list-item-id^='guildsnav'])",
    "[class*='membersWrap_'] [class*='member_']"
].join(", ");

const PERSPECTIVE = 1600;
const ITEM_PERSPECTIVE = 700;
const ENTER_MS = 650;
const DEG = Math.PI / 180;

interface Panel {
    el: HTMLElement;
    weight: number;
    cx: number;
    cy: number;
    w: number;
    h: number;
    /** when it last started swinging in, or 0 */
    enterAt: number;
    /** which way it swings in from: 1 = from the right, -1 = from the left */
    enterFrom: number;
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let panels: Panel[] = [];
let lastScan = 0;
let hoveredPanel: HTMLElement | null = null;
let item: HTMLElement | null = null;
let itemRect: DOMRect | null = null;
let pointer = { x: innerWidth / 2, y: innerHeight / 2 };
let tiltDeg = 0;
let enterFrame = 0;
const pendingEnter = new Map<string, number>();

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function setAttr(el: HTMLElement, name: string, value: string) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function clearPanel(el: HTMLElement) {
    el.style.transform = "";
    el.style.opacity = "";
    for (const v of ["--te-px", "--te-py", "--te-sx", "--te-sy", "--te-near"]) el.style.removeProperty(v);
    el.removeAttribute("data-te-panel");
}

/** Finds the panels again now and then: Discord swaps them when you change server or open settings. */
function scanPanels(now: number) {
    if (now - lastScan < 700 && panels.every(p => p.el.isConnected)) return;
    lastScan = now;

    const found: Panel[] = [];
    for (const kind of PANEL_KINDS) {
        const el = document.querySelector<HTMLElement>(kind.selector);
        if (!el || !el.offsetWidth || !el.offsetHeight) continue;
        // turning and zooming happen around the centre, so the centre is safe to read while tilted
        const r = el.getBoundingClientRect();
        const old = panels.find(p => p.el === el);
        found.push({
            el,
            weight: kind.weight,
            cx: r.left + r.width / 2,
            cy: r.top + r.height / 2,
            w: el.offsetWidth,
            h: el.offsetHeight,
            enterAt: old?.enterAt ?? 0,
            enterFrom: old?.enterFrom ?? 1
        });
        const queued = pendingEnter.get(kind.selector);
        if (queued !== undefined) {
            found[found.length - 1].enterAt = now;
            found[found.length - 1].enterFrom = queued;
            pendingEnter.delete(kind.selector);
        }
    }
    // a panel that isn't on screen (no channel list in DMs, for example) just skips its entrance
    pendingEnter.clear();
    for (const p of panels) {
        if (!found.some(f => f.el === p.el)) clearPanel(p.el);
    }
    panels = found;
}

function renderPanel(p: Panel, now: number) {
    const dx = clamp((pointer.x - p.cx) / (innerWidth / 2), -1, 1);
    const dy = clamp((pointer.y - p.cy) / (innerHeight / 2), -1, 1);
    const tilt = tiltDeg * p.weight;

    // the side nearest the cursor sinks away from you, like pressing on a card
    let ry = -dx * tilt;
    const rx = dy * tilt * 0.6;
    let opacity = 1;
    let slide = 0;

    if (p.enterAt) {
        const t = clamp((now - p.enterAt) / ENTER_MS, 0, 1);
        const left = 1 - easeOut(t);
        ry += p.enterFrom * 16 * left;
        slide = p.enterFrom * 40 * left;
        opacity = 0.15 + 0.85 * easeOut(Math.min(1, t * 1.6));
        if (t >= 1) p.enterAt = 0;
    }

    // A turned panel's near edge comes towards you and looks bigger. Shrinking by exactly that much
    // keeps every edge inside the panel's own space, so nothing pokes out or gets cut off.
    const growX = (p.w / 2) * Math.abs(Math.sin(ry * DEG)) + (p.h / 2) * Math.abs(Math.sin(rx * DEG));
    const fit = (PERSPECTIVE - growX) / PERSPECTIVE;

    p.el.style.transform =
        `perspective(${PERSPECTIVE}px) translateX(${slide.toFixed(1)}px) ` +
        `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${fit.toFixed(4)})`;
    p.el.style.opacity = opacity < 1 ? opacity.toFixed(3) : "";

    // the light: where the cursor is on this panel, and how close it is
    const left = p.cx - p.w / 2;
    const top = p.cy - p.h / 2;
    const px = clamp(((pointer.x - left) / p.w) * 100, -40, 140);
    const py = clamp(((pointer.y - top) / p.h) * 100, -40, 140);
    const outside = Math.max(left - pointer.x, pointer.x - (left + p.w), top - pointer.y, pointer.y - (top + p.h), 0);
    const near = clamp(1 - outside / 320, 0, 1);
    p.el.style.setProperty("--te-px", `${px.toFixed(1)}%`);
    p.el.style.setProperty("--te-py", `${py.toFixed(1)}%`);
    p.el.style.setProperty("--te-sx", (-dx).toFixed(3));
    p.el.style.setProperty("--te-sy", (-dy).toFixed(3));
    p.el.style.setProperty("--te-near", near.toFixed(3));
    setAttr(p.el, "data-te-panel", p.el === hoveredPanel ? "hover" : "");
}

function render(now: number) {
    if (tiltDeg <= 0 || reducedMotion.matches) return clearPanels();
    scanPanels(now);
    for (const p of panels) renderPanel(p, now);
}

/** Turns every panel towards the cursor. tilt is the most it turns, in degrees. */
export function updatePanels(x: number, y: number, tilt: number) {
    pointer = { x, y };
    tiltDeg = tilt;
    render(performance.now());
}

export function clearPanels() {
    for (const p of panels) clearPanel(p.el);
    panels = [];
    lastScan = 0;
}

function enterLoop(now: number) {
    render(now);
    enterFrame = panels.some(p => p.enterAt) || pendingEnter.size ? requestAnimationFrame(enterLoop) : 0;
}

/**
 * Swings panels in, for when you switch channel (the chat) or server (channels and chat).
 * from: 1 swings in from the right, -1 from the left.
 */
export function playEnter(kinds: ("channels" | "chat")[], from = 1) {
    if (tiltDeg <= 0 || reducedMotion.matches) return;
    const selectors = { channels: PANEL_KINDS[1].selector, chat: PANEL_KINDS[2].selector };
    // Discord swaps the panel's insides a moment after the switch, so start on a fresh scan
    for (const kind of kinds) pendingEnter.set(selectors[kind], from);
    lastScan = 0;
    if (!enterFrame) enterFrame = requestAnimationFrame(enterLoop);
}

/** Remembers which panel the cursor is over, so that one lifts. */
export function setHoveredPanel(target: Element | null) {
    hoveredPanel = null;
    for (const p of panels) {
        if (target && p.el.contains(target)) hoveredPanel = p.el;
    }
}

function releaseItem(el: HTMLElement) {
    el.removeAttribute("data-te-depth");
    el.style.transition = "transform 0.4s cubic-bezier(.2,.8,.2,1)";
    el.style.transform = "";
    el.style.removeProperty("--te-px");
    el.style.removeProperty("--te-py");
    setTimeout(() => {
        if (el !== item) el.style.transition = "";
    }, 450);
}

/** Pops the item under the cursor out towards you, tilted by where the cursor is on it. */
export function updateItem(target: Element | null, x: number, y: number, tilt: number) {
    const next = tilt > 0 && !reducedMotion.matches
        ? target?.closest?.(ITEM_SELECTOR) as HTMLElement | null ?? null
        : null;

    if (next !== item) {
        if (item) releaseItem(item);
        item = next;
        // measured once, before it tilts, so the tilt doesn't feed back into itself
        itemRect = next?.getBoundingClientRect() ?? null;
        if (next) {
            next.setAttribute("data-te-depth", "");
            next.style.transition = "transform 0.2s cubic-bezier(.2,.8,.2,1)";
        }
    }
    if (!item || !itemRect?.width || !itemRect.height) return;

    const px = clamp((x - itemRect.left) / itemRect.width, 0, 1);
    const py = clamp((y - itemRect.top) / itemRect.height, 0, 1);
    // long, flat rows (messages) turn less sideways than small items, so text stays readable
    const turnY = tilt * Math.min(1, 160 / itemRect.width);
    const turnX = tilt * Math.min(1, 90 / itemRect.height);
    const rx = (py - 0.5) * 2 * turnX;
    const ry = -(px - 0.5) * 2 * turnY;
    // it comes towards you instead of growing, and only as far as its list has room for
    const lift = Math.min(28, 2400 / itemRect.width);
    const grow = ((itemRect.width / 2) * Math.abs(Math.sin(ry * DEG)) + (itemRect.height / 2) * Math.abs(Math.sin(rx * DEG))) / ITEM_PERSPECTIVE;
    const room = Math.min(0.04, 10 / itemRect.width);
    const fit = (1 + room) / (1 + grow) / (ITEM_PERSPECTIVE / (ITEM_PERSPECTIVE - lift));

    item.style.transform =
        `perspective(${ITEM_PERSPECTIVE}px) translateZ(${lift.toFixed(1)}px) ` +
        `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${fit.toFixed(4)})`;
    item.style.setProperty("--te-px", `${(px * 100).toFixed(1)}%`);
    item.style.setProperty("--te-py", `${(py * 100).toFixed(1)}%`);
}

/** Scrolling moves items out from under a still cursor, so let go of the popped-out one. */
export function releaseCurrentItem() {
    if (item) releaseItem(item);
    item = null;
    itemRect = null;
    lastScan = 0;
}

export function stopDepth() {
    releaseCurrentItem();
    if (enterFrame) cancelAnimationFrame(enterFrame);
    enterFrame = 0;
    pendingEnter.clear();
    clearPanels();
    hoveredPanel = null;
}
