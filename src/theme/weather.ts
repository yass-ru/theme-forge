// Falling (or rising, or twinkling) things, drawn with nothing but CSS backgrounds.
// Two layers: a front one over everything and a dim back one behind the panels.
// Every layer of dots has its own tile size, so the pattern never looks like a grid,
// and each moves a whole number of tiles per loop, so the loop has no visible jump.

import type { Weather } from "./settings";

interface Layer {
    /** one CSS gradient: a single dot, drop or petal somewhere in its tile */
    g: string;
    w: number;
    h: number;
    /** how many tiles it travels across and down in one loop */
    tx: number;
    ty: number;
}

interface WeatherLook {
    front: Layer[];
    back: Layer[];
    /** seconds per loop at normal speed */
    frontSeconds: number;
    backSeconds: number;
    frontOpacity: number;
    backOpacity: number;
    backBlur: number;
    /** stars twinkle instead of moving */
    twinkle?: boolean;
}

const dot = (x: number, y: number, color: string, r: number) =>
    `radial-gradient(circle at ${x}% ${y}%, ${color} ${r}px, transparent ${(r * 1.6 + 0.6).toFixed(1)}px)`;
const oval = (x: number, y: number, color: string, rx: number, ry: number) =>
    `radial-gradient(${rx}px ${ry}px at ${x}% ${y}%, ${color}, transparent)`;

const LOOKS: Record<Exclude<Weather, "none">, WeatherLook> = {
    snow: {
        frontSeconds: 14,
        backSeconds: 22,
        frontOpacity: 0.85,
        backOpacity: 0.6,
        backBlur: 0.6,
        front: [
            { g: dot(20, 30, "rgb(255 255 255 / 0.95)", 1.6), w: 173, h: 197, tx: 1, ty: 4 },
            { g: dot(70, 60, "rgb(255 255 255 / 0.9)", 2.2), w: 263, h: 281, tx: -1, ty: 4 },
            { g: dot(40, 80, "rgb(255 255 255 / 0.85)", 1.3), w: 211, h: 229, tx: 0, ty: 3 },
            { g: dot(85, 15, "rgb(255 255 255 / 0.8)", 3), w: 389, h: 401, tx: 1, ty: 4 }
        ],
        back: [
            { g: dot(50, 50, "rgb(255 255 255 / 0.8)", 1), w: 137, h: 151, tx: -1, ty: 3 },
            { g: dot(10, 70, "rgb(255 255 255 / 0.7)", 1.2), w: 191, h: 211, tx: 0, ty: 3 },
            { g: dot(80, 20, "rgb(255 255 255 / 0.6)", 0.9), w: 101, h: 113, tx: 1, ty: 3 }
        ]
    },
    rain: {
        frontSeconds: 1.6,
        backSeconds: 2.4,
        frontOpacity: 0.7,
        backOpacity: 0.45,
        backBlur: 0.4,
        front: [
            { g: oval(20, 30, "rgb(200 220 255 / 0.55)", 0.9, 16), w: 131, h: 263, tx: 0, ty: 3 },
            { g: oval(65, 70, "rgb(200 220 255 / 0.45)", 0.8, 13), w: 97, h: 211, tx: 0, ty: 3 },
            { g: oval(85, 10, "rgb(220 235 255 / 0.6)", 1, 20), w: 223, h: 331, tx: 0, ty: 3 }
        ],
        back: [
            { g: oval(40, 40, "rgb(200 220 255 / 0.4)", 0.6, 9), w: 61, h: 149, tx: 0, ty: 3 },
            { g: oval(10, 80, "rgb(200 220 255 / 0.35)", 0.6, 8), w: 83, h: 173, tx: 0, ty: 3 }
        ]
    },
    petals: {
        frontSeconds: 18,
        backSeconds: 26,
        frontOpacity: 0.9,
        backOpacity: 0.55,
        backBlur: 0.8,
        front: [
            { g: oval(20, 30, "rgb(255 183 213 / 0.95)", 5, 3), w: 251, h: 263, tx: 2, ty: 3 },
            { g: oval(70, 60, "rgb(255 205 225 / 0.9)", 4, 2.6), w: 317, h: 301, tx: 2, ty: 3 },
            { g: oval(45, 85, "rgb(255 160 200 / 0.85)", 6, 3.6), w: 409, h: 433, tx: 1, ty: 3 }
        ],
        back: [
            { g: oval(50, 50, "rgb(255 190 220 / 0.7)", 3, 2), w: 181, h: 197, tx: 1, ty: 2 },
            { g: oval(15, 20, "rgb(255 170 210 / 0.6)", 2.6, 1.8), w: 149, h: 167, tx: 1, ty: 2 }
        ]
    },
    embers: {
        frontSeconds: 12,
        backSeconds: 18,
        frontOpacity: 0.9,
        backOpacity: 0.6,
        backBlur: 0.7,
        front: [
            { g: dot(20, 30, "rgb(255 170 60 / 0.95)", 1.6), w: 179, h: 211, tx: 1, ty: -4 },
            { g: dot(70, 60, "rgb(255 120 40 / 0.9)", 2), w: 271, h: 293, tx: -1, ty: -4 },
            { g: dot(40, 80, "rgb(255 210 120 / 0.85)", 1.2), w: 223, h: 241, tx: 0, ty: -3 }
        ],
        back: [
            { g: dot(50, 50, "rgb(255 140 50 / 0.7)", 1), w: 131, h: 157, tx: 1, ty: -3 },
            { g: dot(10, 70, "rgb(255 190 90 / 0.6)", 0.9), w: 167, h: 181, tx: 0, ty: -3 }
        ]
    },
    stars: {
        frontSeconds: 5,
        backSeconds: 7,
        frontOpacity: 0.9,
        backOpacity: 0.7,
        backBlur: 0,
        twinkle: true,
        front: [
            { g: dot(20, 30, "rgb(255 255 255 / 0.95)", 1.1), w: 213, h: 197, tx: 0, ty: 0 },
            { g: dot(70, 60, "rgb(220 230 255 / 0.9)", 1.5), w: 331, h: 307, tx: 0, ty: 0 }
        ],
        back: [
            { g: dot(50, 50, "rgb(255 255 255 / 0.8)", 0.7), w: 97, h: 103, tx: 0, ty: 0 },
            { g: dot(10, 70, "rgb(255 240 220 / 0.7)", 0.8), w: 151, h: 139, tx: 0, ty: 0 },
            { g: dot(80, 20, "rgb(220 230 255 / 0.6)", 0.6), w: 71, h: 83, tx: 0, ty: 0 }
        ]
    }
};

/** amount 1-3: bigger tiles mean fewer dots */
const TILE_SCALE = [1.5, 1, 0.68];

function layerCss(sel: string, name: string, layers: Layer[], seconds: number, opacity: number, z: number, blur: number, scale: number, twinkle: boolean) {
    const size = layers.map(l => `${Math.round(l.w * scale)}px ${Math.round(l.h * scale)}px`).join(", ");
    const from = layers.map(() => "0 0").join(", ");
    const to = layers.map(l => `${Math.round(l.w * scale) * l.tx}px ${Math.round(l.h * scale) * l.ty}px`).join(", ");
    const keyframes = twinkle
        ? `@keyframes ${name} {\n  0%, 100% { opacity: ${opacity}; }\n  50% { opacity: ${(opacity * 0.35).toFixed(2)}; }\n}`
        : `@keyframes ${name} {\n  from { background-position: ${from}; }\n  to   { background-position: ${to}; }\n}`;
    return `${sel} {
  z-index: ${z};
  opacity: ${opacity};${blur ? `\n  filter: blur(${blur}px);` : ""}
  background-image:
    ${layers.map(l => l.g).join(",\n    ")};
  background-size: ${size};
  animation: ${name} ${seconds.toFixed(2)}s ${twinkle ? "ease-in-out" : "linear"} infinite;
}
${keyframes}`;
}

export function weatherCss(weather: Weather, amount: number, speed: number) {
    if (weather === "none") return "";
    const look = LOOKS[weather];
    const scale = TILE_SCALE[Math.min(Math.max(Math.round(amount), 1), 3) - 1];
    const s = Math.max(0.25, speed);
    return `#app-mount::after,
body::before {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  transition: translate 2.5s ease-out;
}
${layerCss("#app-mount::after", "tf-front", look.front, look.frontSeconds / s, look.frontOpacity, 9999, 0, scale, !!look.twinkle)}
${layerCss("body::before", "tf-back", look.back, look.backSeconds / s, look.backOpacity, 0, look.backBlur, scale, !!look.twinkle)}`;
}
