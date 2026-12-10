// A copy of what the ThemeEngine plugin does inside Discord, running inside the preview:
// the background following the mouse, the spotlight, the particle trail, 3D panels,
// typing sounds and the message / mention effects. Same numbers as the plugin, so the
// preview behaves like the real thing.

import { hasSound, play } from "../sounds/player";
import { ME, messageHtml } from "./mock";

export interface EngineOptions {
    /** false shows the theme the way people without ThemeEngine see it */
    active: boolean;
    trail: boolean;
    depth: boolean;
    depthTilt: number;
    colors: string[];
    /** 0-1 */
    typingVolume: number;
    effectsVolume: number;
}

const BASE_CSS = `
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
:where(#te-spot) { position: fixed; inset: 0; z-index: 9998; pointer-events: none; display: none; }
`;

const PANEL_KINDS = [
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
const MAX_PARTICLES = 700;
const PARTICLE = { size: 3, lifetime: 0.9, gravity: 0.4, glow: true, trailAmount: 2 };

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

interface Panel { el: HTMLElement; weight: number; cx: number; cy: number; w: number; h: number; enterAt: number; enterFrom: number }
interface Dot { kind: "dot"; fall: number; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string }
interface Ring { kind: "ring"; x: number; y: number; age: number; life: number; radius: number; width: number; color: string }

export class PreviewEngine {
    private win: Window;
    private doc: Document;
    private opts: EngineOptions;
    private layers!: HTMLElement;
    private spot!: HTMLElement;
    private canvas!: HTMLCanvasElement;
    private ctx!: CanvasRenderingContext2D;
    private cleanup: (() => void)[] = [];

    private mouse = { x: 0, y: 0, sx: 0, sy: 0, frame: 0 };
    private last: { x: number; y: number } | null = null;

    private particles: (Dot | Ring)[] = [];
    private particleFrame = 0;
    private particleTime = 0;

    private panels: Panel[] = [];
    private lastScan = 0;
    private hoveredPanel: HTMLElement | null = null;
    private item: HTMLElement | null = null;
    private itemRect: DOMRect | null = null;
    private enterFrame = 0;
    private pendingEnter = new Map<string, number>();

    private timers = new Map<string, number>();
    private typingTimer = 0;
    private nextMessageId = 100;

    constructor(win: Window, opts: EngineOptions) {
        this.win = win;
        this.doc = win.document;
        this.opts = opts;
        this.mouse.x = this.mouse.sx = win.innerWidth / 2;
        this.mouse.y = this.mouse.sy = win.innerHeight / 2;
        this.mount();
    }

    // ---------- setup ----------

    private mount() {
        const { doc, win } = this;
        const base = doc.createElement("style");
        base.id = "te-base";
        base.textContent = BASE_CSS;
        doc.head.prepend(base);

        this.layers = doc.createElement("div");
        this.layers.id = "te-layers";
        const bg = doc.createElement("div");
        bg.id = "te-bg";
        this.layers.append(bg);
        this.spot = doc.createElement("div");
        this.spot.id = "te-spot";
        doc.body.prepend(this.layers);
        doc.body.append(this.spot);

        this.canvas = doc.createElement("canvas");
        Object.assign(this.canvas.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "2147483647" });
        doc.body.append(this.canvas);
        this.ctx = this.canvas.getContext("2d")!;
        this.resize();

        const on = <K extends keyof WindowEventMap>(target: Window | Document, type: K, fn: (e: WindowEventMap[K]) => void, capture = false) => {
            target.addEventListener(type, fn as EventListener, capture);
            this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, capture));
        };
        on(win, "mousemove", e => this.onMouseMove(e));
        on(doc, "mouseleave", () => this.onMouseLeave());
        on(win, "mousedown", e => this.onMouseDown(e));
        on(win, "keydown", e => this.onKeyDown(e), true);
        on(win, "resize", () => this.resize());
        on(win, "scroll", () => this.releaseItem(), true);
        on(win, "click", e => this.onClick(e));

        this.apply();
    }

    destroy() {
        for (const fn of this.cleanup) fn();
        this.cleanup = [];
        cancelAnimationFrame(this.mouse.frame);
        cancelAnimationFrame(this.particleFrame);
        cancelAnimationFrame(this.enterFrame);
        for (const t of this.timers.values()) clearTimeout(t);
        clearTimeout(this.typingTimer);
    }

    setOptions(opts: EngineOptions) {
        this.opts = opts;
        this.apply();
    }

    private apply() {
        const { active, depth } = this.opts;
        this.doc.documentElement.classList.toggle("te-active", active);
        if (!active || !depth) {
            this.clearPanels();
            this.releaseItem();
        } else {
            this.lastScan = 0;
            this.updatePanels();
        }
        if (!active) {
            this.particles = [];
            this.ctx.clearRect(0, 0, this.win.innerWidth, this.win.innerHeight);
        }
    }

    private resize() {
        const dpr = this.win.devicePixelRatio || 1;
        this.canvas.width = Math.round(this.win.innerWidth * dpr);
        this.canvas.height = Math.round(this.win.innerHeight * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.lastScan = 0;
    }

    // ---------- mouse ----------

    private trackMouse = () => {
        const m = this.mouse;
        m.sx += (m.x - m.sx) * 0.08;
        m.sy += (m.y - m.sy) * 0.08;
        const cx = (m.sx / this.win.innerWidth) * 2 - 1;
        const cy = (m.sy / this.win.innerHeight) * 2 - 1;
        for (const el of [this.layers, this.spot]) {
            el.style.setProperty("--te-x", `${m.sx.toFixed(1)}px`);
            el.style.setProperty("--te-y", `${m.sy.toFixed(1)}px`);
            el.style.setProperty("--te-cx", cx.toFixed(4));
            el.style.setProperty("--te-cy", cy.toFixed(4));
        }
        this.updatePanels();
        const settled = Math.abs(m.x - m.sx) < 0.3 && Math.abs(m.y - m.sy) < 0.3;
        m.frame = settled ? 0 : requestAnimationFrame(this.trackMouse);
    };

    private onMouseMove(e: MouseEvent) {
        if (!this.opts.active) return;
        if (this.opts.trail && this.last) {
            const dx = e.clientX - this.last.x;
            const dy = e.clientY - this.last.y;
            if (dx || dy) this.trail(e.clientX, e.clientY, dx, dy);
        }
        this.last = { x: e.clientX, y: e.clientY };
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
        if (!this.mouse.frame) this.mouse.frame = requestAnimationFrame(this.trackMouse);
        const target = e.target as Element | null;
        this.setHoveredPanel(target);
        this.updateItem(target, e.clientX, e.clientY);
    }

    private onMouseLeave() {
        this.last = null;
        this.setHoveredPanel(null);
        this.releaseItem();
    }

    private onMouseDown(e: MouseEvent) {
        if (!this.opts.active || !this.opts.trail) return;
        this.burst(e.clientX, e.clientY, 10, 140);
        this.ring(e.clientX, e.clientY, 22, 0.5, 1.5);
    }

    // ---------- the pretend Discord: channels, servers, typing ----------

    private onClick(e: MouseEvent) {
        const target = e.target as Element | null;
        const channel = target?.closest<HTMLElement>("[data-channel]");
        if (channel) return this.selectChannel(channel);
        const server = target?.closest<HTMLElement>("[data-server]");
        if (server) return this.selectServer(server);
    }

    private selectChannel(channel: HTMLElement) {
        const doc = this.doc;
        if (channel.classList.contains("interactiveSelected_tf")) return;
        doc.querySelectorAll(".interactiveSelected_tf").forEach(el => el.classList.remove("interactiveSelected_tf"));
        channel.classList.add("interactiveSelected_tf");
        const voice = channel.dataset.kind === "voice";
        doc.querySelector("[data-view='text']")?.classList.toggle("hidden_tf", voice);
        doc.querySelector("[data-view='voice']")?.classList.toggle("hidden_tf", !voice);
        const name = doc.querySelector(".channelName_tf");
        if (name) name.textContent = channel.dataset.channel ?? "";
        const box = doc.querySelector<HTMLElement>("[role='textbox']");
        if (box) box.dataset.placeholder = `Message #${channel.dataset.channel}`;
        this.releaseItem();
        this.playEnter(["chat"], 1);
    }

    private selectServer(server: HTMLElement) {
        if (server.classList.contains("selected_tf")) return;
        this.doc.querySelectorAll(".listItem_tf.selected_tf").forEach(el => el.classList.remove("selected_tf"));
        server.classList.add("selected_tf");
        const header = this.doc.querySelector(".guildHeader_tf");
        if (header) header.textContent = server.title;
        this.playEnter(["channels", "chat"], -1);
    }

    private onKeyDown(e: KeyboardEvent) {
        const box = (e.target as Element | null)?.closest?.<HTMLElement>("[role='textbox']");
        if (!box) return;
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            const text = box.innerText.trim();
            if (text) this.postOwnMessage(text);
            box.textContent = "";
            return;
        }
        if (!this.opts.active || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        const volume = this.opts.typingVolume;
        if (e.key === " ") play(hasSound("space") ? "space" : "key", volume);
        else if (e.key === "Backspace" || e.key === "Delete") play(hasSound("backspace") ? "backspace" : "key", volume);
        else if (e.key.length === 1) play("key", volume);
        else return;
        this.markTyping(box.closest<HTMLElement>("[class*='channelTextArea_']"));
    }

    private markTyping(box: HTMLElement | null) {
        if (!box) return;
        box.setAttribute("data-te-typing", "");
        clearTimeout(this.typingTimer);
        this.typingTimer = window.setTimeout(() => box.removeAttribute("data-te-typing"), 800);
    }

    private appendMessage(html: string) {
        const list = this.doc.querySelector(".scroller_tf");
        if (!list) return null;
        list.insertAdjacentHTML("beforeend", html);
        const items = list.querySelectorAll("li");
        if (items.length > 14) items[0].remove();
        list.scrollTop = list.scrollHeight;
        return list.lastElementChild as HTMLElement | null;
    }

    private postOwnMessage(text: string) {
        const safe = text.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
        this.appendMessage(messageHtml(this.nextMessageId++, ME.name, "#ffffff", ME.a, "Today at 21:12", safe));
    }

    private showChat() {
        const text = this.doc.querySelector<HTMLElement>("[data-channel='general']");
        if (text && !text.classList.contains("interactiveSelected_tf")) this.selectChannel(text);
    }

    private flashClass(name: string, ms: number) {
        const root = this.doc.documentElement;
        clearTimeout(this.timers.get(name));
        root.classList.remove(name);
        // a frame without the class restarts the animation, without forcing a layout
        requestAnimationFrame(() => {
            root.classList.add(name);
            this.timers.set(name, window.setTimeout(() => root.classList.remove(name), ms));
        });
    }

    /** someone wrote in the channel */
    previewMessage() {
        this.showChat();
        this.appendMessage(messageHtml(this.nextMessageId++, "Kai", "#6ad3ff", this.doc.querySelector<HTMLImageElement>("[data-list-item-id='members___1'] img")?.src ?? ME.a, "Today at 21:12", "new message, how does it look?"));
        if (!this.opts.active) return;
        this.flashClass("te-message", 1000);
        play("message", this.opts.effectsVolume * 0.4, 0);
    }

    /** someone @mentioned you */
    previewMention() {
        this.showChat();
        const li = this.appendMessage(messageHtml(this.nextMessageId++, "Nova", "#b48cff", this.doc.querySelector<HTMLImageElement>("[data-list-item-id='members___0'] img")?.src ?? ME.a, "Today at 21:12", `<span class="mention">@You</span> look at this!`));
        if (!this.opts.active) return;
        this.flashClass("te-mention", 2000);
        play("mention", this.opts.effectsVolume * 0.55, 0);
        const r = li?.getBoundingClientRect();
        const x = r ? r.left + 60 : this.win.innerWidth / 2;
        const y = r ? r.top + r.height / 2 : this.win.innerHeight / 2;
        this.ring(x, y, Math.min(this.win.innerWidth, this.win.innerHeight) * 0.35, 1.8, 1.5);
        this.burst(x, y, 20, 110, 0, Math.PI * 2, { life: 2.4, gravity: -0.2 });
    }

    // ---------- particles ----------

    private addDot(x: number, y: number, vx: number, vy: number, lifeScale = 1, sizeScale = 1, fall = 1) {
        if (this.particles.length >= MAX_PARTICLES) return;
        this.particles.push({
            kind: "dot", fall, x, y, vx, vy, age: 0,
            life: PARTICLE.lifetime * lifeScale * (0.6 + Math.random() * 0.8),
            size: PARTICLE.size * sizeScale * (0.5 + Math.random() * 0.9),
            color: pick(this.opts.colors)
        });
    }

    private trail(x: number, y: number, dx: number, dy: number) {
        const amount = PARTICLE.trailAmount;
        const count = Math.min(Math.ceil(amount * Math.hypot(dx, dy) / 20), amount * 3);
        for (let i = 0; i < count; i++) {
            const t = Math.random();
            const a = Math.random() * Math.PI * 2;
            const speed = 10 + Math.random() * 35;
            this.addDot(x - dx * t + (Math.random() - 0.5) * 4, y - dy * t + (Math.random() - 0.5) * 4, Math.cos(a) * speed - dx * 2, Math.sin(a) * speed - dy * 2);
        }
        this.runParticles();
    }

    private burst(x: number, y: number, count: number, power: number, angle = 0, spread = Math.PI * 2, opts: { life?: number; gravity?: number } = {}) {
        for (let i = 0; i < count; i++) {
            const a = angle - spread / 2 + Math.random() * spread;
            const speed = power * (0.35 + Math.random() * 0.65);
            this.addDot(x, y, Math.cos(a) * speed, Math.sin(a) * speed, opts.life ?? 1.3, 1.2, opts.gravity ?? 1);
        }
        this.runParticles();
    }

    private ring(x: number, y: number, radius: number, life: number, width = 3) {
        if (this.particles.length >= MAX_PARTICLES) return;
        this.particles.push({ kind: "ring", x, y, age: 0, life, radius, width, color: pick(this.opts.colors) });
        this.runParticles();
    }

    private runParticles() {
        if (this.particleFrame) return;
        this.particleTime = performance.now();
        this.particleFrame = requestAnimationFrame(this.tick);
    }

    private tick = (now: number) => {
        this.particleFrame = 0;
        try {
            this.draw(now);
        } finally {
            if (this.particles.length) this.particleFrame = requestAnimationFrame(this.tick);
            else this.ctx.clearRect(0, 0, this.win.innerWidth, this.win.innerHeight);
        }
    };

    private draw(now: number) {
        const ctx = this.ctx;
        const dt = Math.min(Math.max((now - this.particleTime) / 1000, 0), 0.05);
        this.particleTime = Math.max(now, this.particleTime);
        const fall = PARTICLE.gravity * 40;
        ctx.clearRect(0, 0, this.win.innerWidth, this.win.innerHeight);
        this.particles = this.particles.filter(p => (p.age += dt) < p.life);
        for (const p of this.particles) {
            const remaining = clamp(1 - p.age / p.life, 0, 1);
            ctx.fillStyle = ctx.strokeStyle = p.color;
            if (p.kind === "ring") {
                const progress = 1 - remaining * remaining * remaining;
                ctx.globalAlpha = remaining * remaining * 0.8;
                ctx.lineWidth = p.width * remaining + 0.5;
                ctx.beginPath();
                ctx.arc(p.x, p.y, Math.max(p.radius * progress, 0), 0, Math.PI * 2);
                ctx.stroke();
                continue;
            }
            p.vx *= 0.94;
            p.vy = p.vy * 0.94 + fall * p.fall * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const radius = Math.max(p.size * Math.sqrt(remaining), 0.3);
            if (PARTICLE.glow) {
                ctx.globalAlpha = remaining * 0.22;
                ctx.beginPath();
                ctx.arc(p.x, p.y, radius * 2.8, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = remaining;
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    // ---------- 3D depth ----------

    private get tilt() {
        return this.opts.active && this.opts.depth ? this.opts.depthTilt : 0;
    }

    private clearPanel(el: HTMLElement) {
        el.style.transform = "";
        el.style.opacity = "";
        for (const v of ["--te-px", "--te-py", "--te-sx", "--te-sy", "--te-near"]) el.style.removeProperty(v);
        el.removeAttribute("data-te-panel");
    }

    private clearPanels() {
        for (const p of this.panels) this.clearPanel(p.el);
        this.panels = [];
        this.lastScan = 0;
    }

    private scanPanels(now: number) {
        if (now - this.lastScan < 700 && this.panels.every(p => p.el.isConnected)) return;
        this.lastScan = now;
        const found: Panel[] = [];
        for (const kind of PANEL_KINDS) {
            const el = this.doc.querySelector<HTMLElement>(kind.selector);
            if (!el || !el.offsetWidth || !el.offsetHeight) continue;
            const r = el.getBoundingClientRect();
            const old = this.panels.find(p => p.el === el);
            const panel: Panel = { el, weight: kind.weight, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: el.offsetWidth, h: el.offsetHeight, enterAt: old?.enterAt ?? 0, enterFrom: old?.enterFrom ?? 1 };
            const queued = this.pendingEnter.get(kind.selector);
            if (queued !== undefined) {
                panel.enterAt = now;
                panel.enterFrom = queued;
            }
            found.push(panel);
        }
        this.pendingEnter.clear();
        for (const p of this.panels) if (!found.some(f => f.el === p.el)) this.clearPanel(p.el);
        this.panels = found;
    }

    private renderPanel(p: Panel, now: number) {
        const { innerWidth, innerHeight } = this.win;
        const pointer = { x: this.mouse.sx, y: this.mouse.sy };
        const dx = clamp((pointer.x - p.cx) / (innerWidth / 2), -1, 1);
        const dy = clamp((pointer.y - p.cy) / (innerHeight / 2), -1, 1);
        const tilt = this.tilt * p.weight;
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
        const grow = (p.w / 2) * Math.abs(Math.sin(ry * DEG)) + (p.h / 2) * Math.abs(Math.sin(rx * DEG));
        const fit = (PERSPECTIVE - grow) / PERSPECTIVE;
        p.el.style.transform = `perspective(${PERSPECTIVE}px) translateX(${slide.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${fit.toFixed(4)})`;
        p.el.style.opacity = opacity < 1 ? opacity.toFixed(3) : "";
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
        const state = p.el === this.hoveredPanel ? "hover" : "";
        if (p.el.getAttribute("data-te-panel") !== state) p.el.setAttribute("data-te-panel", state);
    }

    private updatePanels(now = performance.now()) {
        if (this.tilt <= 0) return this.panels.length && this.clearPanels();
        this.scanPanels(now);
        for (const p of this.panels) this.renderPanel(p, now);
    }

    private enterLoop = (now: number) => {
        this.updatePanels(now);
        this.enterFrame = this.panels.some(p => p.enterAt) || this.pendingEnter.size ? requestAnimationFrame(this.enterLoop) : 0;
    };

    private playEnter(kinds: ("channels" | "chat")[], from: number) {
        if (this.tilt <= 0) return;
        const selectors = { channels: PANEL_KINDS[1].selector, chat: PANEL_KINDS[2].selector };
        for (const kind of kinds) this.pendingEnter.set(selectors[kind], from);
        this.lastScan = 0;
        if (!this.enterFrame) this.enterFrame = requestAnimationFrame(this.enterLoop);
    }

    private setHoveredPanel(target: Element | null) {
        this.hoveredPanel = null;
        for (const p of this.panels) if (target && p.el.contains(target)) this.hoveredPanel = p.el;
    }

    private releaseItem() {
        const el = this.item;
        this.item = null;
        this.itemRect = null;
        if (!el) return;
        el.removeAttribute("data-te-depth");
        el.style.transition = "transform 0.4s cubic-bezier(.2,.8,.2,1)";
        el.style.transform = "";
        el.style.removeProperty("--te-px");
        el.style.removeProperty("--te-py");
        setTimeout(() => {
            if (el !== this.item) el.style.transition = "";
        }, 450);
    }

    private updateItem(target: Element | null, x: number, y: number) {
        const tilt = this.opts.active && this.opts.depth ? 8 : 0;
        const next = tilt > 0 ? (target?.closest?.(ITEM_SELECTOR) as HTMLElement | null) ?? null : null;
        if (next !== this.item) {
            this.releaseItem();
            this.item = next;
            this.itemRect = next?.getBoundingClientRect() ?? null;
            if (next) {
                next.setAttribute("data-te-depth", "");
                next.style.transition = "transform 0.2s cubic-bezier(.2,.8,.2,1)";
            }
        }
        const r = this.itemRect;
        if (!this.item || !r?.width || !r.height) return;
        const px = clamp((x - r.left) / r.width, 0, 1);
        const py = clamp((y - r.top) / r.height, 0, 1);
        const turnY = tilt * Math.min(1, 160 / r.width);
        const turnX = tilt * Math.min(1, 90 / r.height);
        const rx = (py - 0.5) * 2 * turnX;
        const ry = -(px - 0.5) * 2 * turnY;
        const lift = Math.min(28, 2400 / r.width);
        const grow = ((r.width / 2) * Math.abs(Math.sin(ry * DEG)) + (r.height / 2) * Math.abs(Math.sin(rx * DEG))) / ITEM_PERSPECTIVE;
        const room = Math.min(0.04, 10 / r.width);
        const fit = (1 + room) / (1 + grow) / (ITEM_PERSPECTIVE / (ITEM_PERSPECTIVE - lift));
        this.item.style.transform = `perspective(${ITEM_PERSPECTIVE}px) translateZ(${lift.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${fit.toFixed(4)})`;
        this.item.style.setProperty("--te-px", `${(px * 100).toFixed(1)}%`);
        this.item.style.setProperty("--te-py", `${(py * 100).toFixed(1)}%`);
    }
}
