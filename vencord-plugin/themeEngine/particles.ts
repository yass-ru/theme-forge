/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export interface ParticleOptions {
    colors: string[];
    size: number;
    lifetime: number;
    gravity: number;
    glow: boolean;
}

/** Per-effect tweaks: life multiplies the lifetime setting, gravity multiplies the gravity setting (negative floats up). */
export interface EffectOptions {
    life?: number;
    gravity?: number;
}

interface Dot {
    kind: "dot";
    fall: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    size: number;
    color: string;
}

interface Ring {
    kind: "ring";
    x: number;
    y: number;
    age: number;
    life: number;
    radius: number;
    width: number;
    color: string;
}

type Particle = Dot | Ring;

const MAX_PARTICLES = 700;

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let particles: Particle[] = [];
let frame = 0;
let lastTime = 0;
let getOptions: () => ParticleOptions;

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function resize() {
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function startParticles(options: () => ParticleOptions) {
    getOptions = options;
    canvas = document.createElement("canvas");
    canvas.id = "te-particles";
    Object.assign(canvas.style, {
        position: "fixed",
        inset: "0",
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: "2147483647"
    });
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
}

export function stopParticles() {
    window.removeEventListener("resize", resize);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    particles = [];
    canvas?.remove();
    canvas = ctx = null;
}

function run() {
    if (frame || !ctx) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
}

function addDot(x: number, y: number, vx: number, vy: number, lifeScale = 1, sizeScale = 1, fall = 1) {
    if (particles.length >= MAX_PARTICLES) return;
    const { colors, size, lifetime } = getOptions();
    particles.push({
        kind: "dot",
        fall,
        x, y, vx, vy,
        age: 0,
        life: lifetime * lifeScale * (0.6 + Math.random() * 0.8),
        size: size * sizeScale * (0.5 + Math.random() * 0.9),
        color: pick(colors)
    });
}

/** Particles left behind a moving cursor. dx/dy is how far it just moved. */
export function trail(x: number, y: number, dx: number, dy: number, amount: number) {
    const distance = Math.hypot(dx, dy);
    const count = Math.min(Math.ceil(amount * distance / 20), amount * 3);
    for (let i = 0; i < count; i++) {
        // spread along the path the cursor just travelled, pushed gently backwards
        const t = Math.random();
        const angle = Math.random() * Math.PI * 2;
        const speed = 10 + Math.random() * 35;
        addDot(
            x - dx * t + (Math.random() - 0.5) * 4,
            y - dy * t + (Math.random() - 0.5) * 4,
            Math.cos(angle) * speed - dx * 2,
            Math.sin(angle) * speed - dy * 2
        );
    }
    run();
}

/** A burst of particles flying out from a point. angle/spread in radians limit the direction. */
export function burst(x: number, y: number, count: number, power: number, angle = 0, spread = Math.PI * 2, opts: EffectOptions = {}) {
    for (let i = 0; i < count; i++) {
        const a = angle - spread / 2 + Math.random() * spread;
        const speed = power * (0.35 + Math.random() * 0.65);
        addDot(x, y, Math.cos(a) * speed, Math.sin(a) * speed, opts.life ?? 1.3, 1.2, opts.gravity ?? 1);
    }
    run();
}

/** Particles rising off the whole top edge of a box, like sparks leaving it. */
export function launchFromRect(rect: DOMRect, count: number, power: number, opts: EffectOptions = {}) {
    for (let i = 0; i < count; i++) {
        const x = rect.left + Math.random() * rect.width;
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.1;
        const speed = power * (0.4 + Math.random() * 0.6);
        addDot(x, rect.top, Math.cos(a) * speed, Math.sin(a) * speed, opts.life ?? 1.5, 1.1, opts.gravity ?? 1);
    }
    run();
}

/** An expanding ring, like a shockwave. */
export function ring(x: number, y: number, radius: number, life: number, width = 3) {
    if (particles.length >= MAX_PARTICLES) return;
    particles.push({ kind: "ring", x, y, age: 0, life, radius, width, color: pick(getOptions().colors) });
    run();
}

function tick(now: number) {
    frame = 0;
    if (!ctx) return;
    try {
        draw(now);
    } finally {
        // keep going even if a frame failed, otherwise the trail freezes for good
        if (ctx && particles.length) frame = requestAnimationFrame(tick);
        else ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
}

function draw(now: number) {
    if (!ctx) return;
    // a frame's timestamp can be slightly older than when it was requested, so never go backwards
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
    lastTime = Math.max(now, lastTime);
    const { gravity, glow } = getOptions();
    const fall = gravity * 40;

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    particles = particles.filter(p => (p.age += dt) < p.life);

    for (const p of particles) {
        const remaining = Math.min(Math.max(1 - p.age / p.life, 0), 1);
        ctx.fillStyle = ctx.strokeStyle = p.color;

        if (p.kind === "ring") {
            // eases out: fast at first, slowing as it grows, and fades gently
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
        // a big faint circle behind each particle is a much cheaper glow than shadowBlur
        if (glow) {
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
