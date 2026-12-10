// Settings in, a Vencord .theme.css out.
// The same CSS runs in the live preview (with blob: links to your files) and in Discord
// (with vencord:///themes/... links), so what you see is what you get.

import { deepTint, hexToRgb, mix, rgbToHex, rgbTriplet, vividAccent, withHsl } from "./color";
import { gradientById } from "./gradients";
import type { ThemeSettings } from "./settings";
import { weatherCss } from "./weather";

export type SoundKind = "key" | "space" | "backspace" | "mention" | "message";

export interface GenerateContext {
    /** the link to a stored file (background picture), or null if it is missing */
    assetUrl: (id: string) => string | null;
    /** sound files for ThemeEngine, paths inside Vencord's themes folder; empty in the preview */
    sounds?: Partial<Record<SoundKind, string[]>>;
    version?: string;
}

const PANELS = `[class*="guilds_"], [class*="sidebarList_"], [class*="chatContent_"], [class*="membersWrap_"], [class*="subtitleContainer_"]`;

const clean = (s: string) => s.replace(/\*\//g, "* /").replace(/[\r\n]+/g, " ").trim();
const cssString = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const n = (v: number, digits = 3) => String(Number(v.toFixed(digits)));

function cursorCss(s: ThemeSettings) {
    const { kind, color, image } = s.cursor;
    const c = encodeURIComponent(color);
    let value: string | null = null;
    if (kind === "crosshair") {
        value = `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><g stroke='%23000' stroke-opacity='.7' stroke-width='4' stroke-linecap='square'><path d='M16 3v8M16 21v8M3 16h8M21 16h8'/></g><g stroke='${c}' stroke-width='2' stroke-linecap='square'><path d='M16 3v8M16 21v8M3 16h8M21 16h8'/></g><circle cx='16' cy='16' r='2.4' fill='%23000' fill-opacity='.7'/><circle cx='16' cy='16' r='1.4' fill='${c}'/></svg>") 16 16, crosshair`;
    } else if (kind === "dot") {
        value = `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><circle cx='12' cy='12' r='6' fill='%23000' fill-opacity='.45'/><circle cx='12' cy='12' r='4.5' fill='${c}'/></svg>") 12 12, default`;
    } else if (kind === "ring") {
        value = `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='16' cy='16' r='11' fill='none' stroke='%23000' stroke-opacity='.5' stroke-width='4'/><circle cx='16' cy='16' r='11' fill='none' stroke='${c}' stroke-width='2'/><circle cx='16' cy='16' r='2' fill='${c}'/></svg>") 16 16, default`;
    } else if (kind === "custom" && image) {
        value = `url("${image}") 16 16, default`;
    }
    if (!value) return "";
    return `
/* =====================================================================
   4. Cursor
   ===================================================================== */
:root {
  --tf-cursor: ${value};
}
#app-mount,
#app-mount * {
  cursor: var(--tf-cursor) !important;
}
/* typing areas keep the normal text cursor */
#app-mount :is([role="textbox"], [role="textbox"] *, input, textarea) {
  cursor: text !important;
}
`;
}

function panelsCss(s: ThemeSettings) {
    const { style } = s.panels;
    const solid = style === "solid";
    const inset = solid ? "0" : "var(--tf-gap)";
    const round = solid ? "0" : "var(--tf-round)";
    const glass = style === "glass"
        ? `\n  backdrop-filter: blur(18px) saturate(1.4);\n  background: linear-gradient(160deg, rgb(255 255 255 / 0.07), rgb(var(--tf-tint-rgb) / var(--tf-panel)));`
        : "";
    const shadow = solid
        ? "none"
        : "0 10px 30px rgb(0 0 0 / 0.35),\n    inset 0 1px 0 rgb(255 255 255 / 0.08),\n    inset 0 0 0 1px rgb(255 255 255 / 0.05)";
    return `
/* =====================================================================
   5. Panels: each part of Discord sits on its own card
   (the card is drawn behind the panel, so nothing inside gets cut off)
   ===================================================================== */
:root {
  --tf-panel-inset: ${inset};
  --tf-panel-round: ${round};
}
:is(${PANELS}) {
  position: relative;
  isolation: isolate;
  background: transparent !important;
  border: none !important;
}
:is(${PANELS})::before {
  content: "";
  position: absolute;
  inset: var(--tf-panel-inset);
  z-index: -1;
  border-radius: var(--tf-panel-round);
  background: linear-gradient(160deg, rgb(var(--tf-tint-rgb) / var(--tf-panel)), rgb(var(--tf-deep-rgb) / calc(var(--tf-panel) + 0.08)));
  box-shadow:
    ${shadow};
  pointer-events: none;${glass}
}
/* the chat card is a little clearer, so more of the background shows */
[class*="chatContent_"]::before {
  background: linear-gradient(160deg, rgb(var(--tf-tint-rgb) / calc(var(--tf-panel) - 0.12)), rgb(var(--tf-deep-rgb) / calc(var(--tf-panel) - 0.05)));
}
[class*="chat_"] {
  border: none !important;
}

/* user panel at the bottom left */
[class*="panels_"] {
  background: rgb(var(--tf-deep-rgb) / 0.72) !important;
  border: 1px solid rgb(255 255 255 / 0.08) !important;
  border-radius: ${solid ? "0" : "var(--tf-round)"} !important;
  box-shadow: ${solid ? "none" : "0 8px 24px rgb(0 0 0 / 0.4)"};
}

/* text stays readable on a bright background */
[id^="message-content-"],
[id^="message-username-"] {
  text-shadow: 0 1px 3px rgb(0 0 0 / 0.85);
}
`;
}

function voiceCss(s: ThemeSettings) {
    if (!s.panels.clear.voice) return "";
    return `
/* voice channel view: no black box and no glow, so the background shows through */
[class*="callContainer_"],
[class*="callContainer_"] [class*="root_"] {
  background: transparent !important;
}
[class*="callContainer_"] {
  text-shadow: 0 1px 3px rgb(0 0 0 / 0.85);
}
[class*="callContainer_"] [class*="root_"] > div > [class*="container_"] > svg {
  display: none;
}
`;
}

function hoverCss(s: ThemeSettings) {
    const parts: string[] = [];
    parts.push(`
/* =====================================================================
   7. Things react when you hover or click them
   ===================================================================== */
/* messages: rounded highlight with an accent edge */
li[id^="chat-messages-"] > div {
  border-radius: 12px;
  margin-inline: 8px;
  transition: background 0.25s, box-shadow 0.25s;
}
li[id^="chat-messages-"] > div:hover {
  background: rgb(0 0 0 / 0.3) !important;
  box-shadow: inset 3px 0 0 var(--tf-accent);
}
[class*="interactiveSelected_"] {
  border-radius: 10px !important;
  background: linear-gradient(90deg, rgb(var(--tf-accent-rgb) / 0.38), rgb(var(--tf-accent-rgb) / 0.08)) !important;
  box-shadow: 0 4px 14px rgb(var(--tf-accent-rgb) / 0.22);
}
[class*="sidebarList_"] [class*="link_"] {
  border-radius: 10px;
}`);
    if (s.motion.hoverLift) {
        parts.push(`
/* avatars pop up a little and glow */
li[id^="chat-messages-"] img[class*="avatar_"] {
  transition: scale 0.25s cubic-bezier(0.3, 1.6, 0.5, 1), box-shadow 0.25s;
}
li[id^="chat-messages-"] > div:hover img[class*="avatar_"] {
  scale: 1.1;
  box-shadow: 0 0 0 2px var(--tf-accent), 0 0 16px rgb(var(--tf-accent-rgb) / 0.6);
}
/* server icons lean out when hovered and squash when clicked */
[class*="guilds_"] [class*="listItem_"] {
  transition: translate 0.25s cubic-bezier(0.3, 1.6, 0.5, 1), scale 0.15s;
}
[class*="guilds_"] [class*="listItem_"]:hover {
  translate: 3px 0;
}
[class*="guilds_"] [class*="listItem_"]:active {
  scale: 0.9;
}
/* channels slide right on hover and press in when clicked */
[class*="sidebarList_"] [class*="link_"] {
  transition: translate 0.2s, scale 0.12s;
}
[class*="sidebarList_"] [class*="link_"]:hover {
  translate: 4px 0;
}
[class*="sidebarList_"] [class*="link_"]:active {
  scale: 0.97;
}
/* buttons squash slightly when clicked */
#app-mount button:active,
#app-mount [role="button"]:active {
  scale: 0.96;
  transition: scale 0.08s;
}`);
    }
    if (s.motion.imageTilt) {
        parts.push(`
/* pictures in chat tilt towards you in 3D when hovered */
[class*="imageWrapper_"] {
  border-radius: 14px !important;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.5);
  transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.45s;
}
[class*="imageWrapper_"]:hover {
  transform: perspective(900px) rotateY(-6deg) rotateX(3deg) scale(1.03);
  box-shadow: 18px 22px 40px rgb(0 0 0 / 0.6), 0 0 0 2px rgb(var(--tf-accent-rgb) / 0.6);
}`);
    }
    if (s.motion.serverFlip) {
        parts.push(`
/* server icons spin round in 3D when hovered. Only the picture spins, so clicks still land. */
[class*="guilds_"] [class*="listItem_"]:hover :is(img, [class*="acronym_"]) {
  animation: tf-flip 0.85s cubic-bezier(0.3, 0.7, 0.2, 1);
}
@keyframes tf-flip {
  0%   { transform: perspective(320px) rotateY(0deg) scale(1); filter: drop-shadow(0 0 0 transparent); }
  50%  { transform: perspective(320px) rotateY(180deg) scale(1.08); filter: drop-shadow(0 6px 10px rgb(var(--tf-accent-rgb) / 0.55)); }
  100% { transform: perspective(320px) rotateY(360deg) scale(1); filter: drop-shadow(0 0 0 transparent); }
}`);
    }
    parts.push(`
/* chat box: a rounded pill that glows while you type */
[class*="channelTextArea_"] {
  background: rgb(var(--tf-deep-rgb) / 0.62) !important;
  border: 1px solid rgb(255 255 255 / 0.1) !important;
  border-radius: 22px !important;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.35);
  transition: box-shadow 0.3s, border-color 0.3s;
}
[class*="channelTextArea_"]:focus-within {
  border-color: rgb(var(--tf-accent-rgb) / 0.6) !important;
  box-shadow: 0 0 0 3px rgb(var(--tf-accent-rgb) / 0.18), 0 8px 30px rgb(var(--tf-accent-rgb) / 0.25);
}
[class*="channelTextArea_"] [role="textbox"] {
  caret-color: var(--tf-accent);
}
`);
    return parts.join("\n");
}

function clearCss(s: ThemeSettings) {
    const list: string[] = [];
    if (s.panels.clear.chat) list.push(`[class*="chatContent_"]`);
    if (s.panels.clear.channels) list.push(`[class*="sidebarList_"]`);
    if (s.panels.clear.members) list.push(`[class*="membersWrap_"]`);
    if (!list.length) return "";
    return `
/* see-through areas: no card at all, just the background */
:is(${list.join(", ")})::before,
:is(${list.join(", ")})::after {
  background: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
}
`;
}

export function generateTheme(s: ThemeSettings, ctx: GenerateContext) {
    const accent = vividAccent(s.colors.accent);
    const tint = withHsl(s.colors.tint, null, Math.min(0.14, Math.max(0.04, rgbLightness(s.colors.tint))));
    const deep = deepTint(tint);
    const accentSoft = withHsl(accent, null, 0.76);
    const textDefault = mix("#ffffff", accent, 0.05);
    const textMuted = withHsl(accent, 0.16, 0.74);
    const interactive = withHsl(accent, 0.12, 0.8);
    const [tr, tg, tb] = hexToRgb(tint);
    const surface = (a: number, lift: number) => `rgb(${Math.round(tr + lift)} ${Math.round(tg + lift)} ${Math.round(tb + lift)} / ${a})`;

    const bg = s.background;
    const asset = bg.kind !== "gradient" && bg.asset ? ctx.assetUrl(bg.asset) : null;
    const picture = asset
        ? `var(--tf-image) ${n(bg.focusX, 1)}% ${n(bg.focusY, 1)}% / cover no-repeat`
        : gradientById(bg.gradient).css;
    const layers = [
        bg.vignette ? "radial-gradient(ellipse at 45% 40%, transparent 45%, rgb(0 0 0 / 0.55) 100%)" : null,
        "linear-gradient(rgb(0 0 0 / var(--tf-darkness)), rgb(0 0 0 / var(--tf-darkness)))",
        picture
    ].filter(Boolean).join(",\n    ");
    // a blurred edge goes see-through, so a blurred picture gets a little extra on every side
    const bleed = 3 + Math.ceil(bg.blur / 4);
    const blur = bg.blur > 0 ? `\n  filter: blur(${n(bg.blur, 1)}px);` : "";
    const follow = Math.max(0, bg.follow);

    const sounds = ctx.sounds ?? {};
    const soundLines = (Object.keys(sounds) as SoundKind[])
        .filter(k => sounds[k]?.length)
        .map(k => `  --te-sound-${k}: ${sounds[k]!.map(cssString).join(", ")};`);

    const particleColors = [accent, accentSoft, "#ffffff"].map(cssString).join(", ");

    const header = `/**
 * @name ${clean(s.meta.name) || "My Theme"}
 * @author ${clean(s.meta.author) || "Theme Forge"}
 * @version ${ctx.version ?? "1.0.0"}
 * @description ${clean(s.meta.description) || "Made with Theme Forge."}
*/

/* Made with Theme Forge. The values below are safe to change by hand. */
:root {
  --tf-accent: ${accent};
  --tf-accent-rgb: ${rgbTriplet(accent)};
  --tf-tint-rgb: ${rgbTriplet(tint)};
  --tf-deep-rgb: ${rgbTriplet(deep)};
  --tf-darkness: ${n(bg.darkness, 2)};        /* 0 = background at full brightness */
  --tf-panel: ${n(s.panels.opacity, 2)};           /* how dark the panels are (0 to 1) */
  --tf-round: ${Math.round(s.panels.round)}px;          /* how round the panel corners are */
  --tf-gap: ${Math.round(s.panels.gap)}px;             /* space between panels */
  --tf-shift: ${n(follow, 1)}%;           /* how far the background follows your mouse */
  --tf-spotlight: ${n(s.motion.spotlight, 2)};       /* light that follows the cursor (0 = off) */${asset ? `\n  --tf-image: url(${cssString(asset)});` : ""}

  /* ThemeEngine: these only do something when the ThemeEngine plugin is on */
  --te-trail: ${s.cursor.trail ? "on" : "off"};
  --te-depth: ${s.motion.depth ? "on" : "off"};
  --te-depth-tilt: ${n(s.motion.depthTilt, 1)};
  --te-particle-colors: ${particleColors};${soundLines.length ? "\n" + soundLines.join("\n") : ""}
}`;

    const colors = `
/* =====================================================================
   1. Discord's colours
   ===================================================================== */
html, .theme-dark, .theme-darker, .theme-midnight, .theme-light, .visual-refresh {
  --background-base-lowest: transparent !important;
  --background-base-lower: transparent !important;
  --background-base-low: transparent !important;
  --background-gradient-chat: transparent !important;
  --background-gradient-highest: transparent !important;
  --chat-background-default: transparent !important;
  --app-frame-background: transparent !important;
  --app-frame-border: transparent !important;
  --background-primary: transparent !important;
  --background-secondary: transparent !important;
  --background-tertiary: transparent !important;

  --background-surface-high: ${surface(0.88, 2)} !important;
  --background-surface-higher: ${surface(0.9, 5)} !important;
  --background-surface-highest: ${surface(0.92, 8)} !important;
  --modal-background: ${surface(0.92, 0)} !important;
  --card-background-default: rgb(0 0 0 / 0.3) !important;
  --card-secondary-bg: rgb(0 0 0 / 0.25) !important;

  --background-mod-subtle: rgb(255 255 255 / 0.06) !important;
  --background-mod-normal: rgb(255 255 255 / 0.09) !important;
  --background-mod-strong: rgb(255 255 255 / 0.13) !important;
  --interactive-background-hover: rgb(255 255 255 / 0.07) !important;
  --interactive-background-selected: rgb(var(--tf-accent-rgb) / 0.2) !important;
  --message-background-hover: transparent !important;
  --message-mentioned-background-default: rgb(var(--tf-accent-rgb) / 0.16) !important;
  --message-mentioned-background-hover: rgb(var(--tf-accent-rgb) / 0.22) !important;

  --text-default: ${textDefault} !important;
  --text-strong: #ffffff !important;
  --text-muted: ${textMuted} !important;
  --text-link: ${accentSoft} !important;
  --interactive-text-default: ${interactive} !important;
  --interactive-text-hover: #ffffff !important;
  --interactive-text-active: #ffffff !important;
  --border-subtle: rgb(255 255 255 / 0.08) !important;
  --border-muted: rgb(255 255 255 / 0.08) !important;
  --input-background-default: rgb(0 0 0 / 0.35) !important;
  --input-placeholder-text-default: ${textMuted} !important;
  --brand-500: var(--tf-accent) !important;
  --scrollbar-thin-thumb: rgb(255 255 255 / 0.3) !important;
  --scrollbar-thin-track: transparent !important;
  --scrollbar-auto-thumb: rgb(255 255 255 / 0.3) !important;
  --scrollbar-auto-track: transparent !important;
}
`;

    const background = `
/* =====================================================================
   2. The background
   ===================================================================== */
html {
  background: ${rgbToHex(hexToRgb(deep))} !important;
}
body,
#app-mount {
  background: transparent !important;
}
#app-mount::before {
  content: "";
  position: fixed;
  inset: -${bleed}%;
  z-index: -1;
  background:
    ${layers};${blur}
  pointer-events: none;
  transition: translate 1.6s cubic-bezier(0.2, 0.7, 0.2, 1), scale 1.6s cubic-bezier(0.2, 0.7, 0.2, 1);
  scale: ${n(Math.max(1, bg.zoom) * 1.02, 3)};
}
${follow > 0 ? `
/* =====================================================================
   3. The background leans towards where your mouse is
   ===================================================================== */
#app-mount:has([class*="guilds_"]:hover)::before,
#app-mount:has([class*="sidebarList_"]:hover)::before {
  translate: var(--tf-shift) 0;
}
#app-mount:has([class*="membersWrap_"]:hover)::before {
  translate: calc(var(--tf-shift) * -1) 0;
}
#app-mount:has([class*="subtitleContainer_"]:hover)::before {
  translate: 0 var(--tf-shift);
}
#app-mount:has([class*="channelTextArea_"]:hover)::before {
  translate: 0 calc(var(--tf-shift) * -0.8);
  scale: ${n(Math.max(1, bg.zoom) * 1.05, 3)};
}
` : ""}`;

    const weather = s.effects.weather !== "none" ? `
/* =====================================================================
   6. ${s.effects.weather[0].toUpperCase() + s.effects.weather.slice(1)}
   ===================================================================== */
${weatherCss(s.effects.weather, s.effects.amount, s.effects.speed)}
${follow > 0 && s.effects.weather !== "stars" ? `#app-mount:has([class*="guilds_"]:hover)::after,
#app-mount:has([class*="sidebarList_"]:hover)::after {
  translate: 30px 0;
}
#app-mount:has([class*="membersWrap_"]:hover)::after {
  translate: -30px 0;
}` : ""}` : "";

    const grain = s.effects.grain ? `
/* film grain over everything */
html::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 9996;
  pointer-events: none;
  opacity: 0.07;
  background-image: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>");
}
` : "";

    const popups = `
/* =====================================================================
   8. Pop-ups and small details
   ===================================================================== */
#app-mount [role="dialog"] {
  background-color: rgb(var(--tf-deep-rgb) / 0.88) !important;
  border-radius: var(--tf-round) !important;
}
#app-mount [role="menu"] {
  background: rgb(var(--tf-tint-rgb) / 0.92) !important;
  border: 1px solid rgb(255 255 255 / 0.1) !important;
  border-radius: 14px !important;
  box-shadow: 0 16px 40px rgb(0 0 0 / 0.5);
}
[class*="tooltip_"] {
  background: rgb(var(--tf-tint-rgb) / 0.96) !important;
  border: 1px solid rgb(var(--tf-accent-rgb) / 0.5) !important;
  border-radius: 10px !important;
  color: #fff !important;
}
.mention {
  background: rgb(var(--tf-accent-rgb) / 0.22) !important;
  color: ${accentSoft} !important;
  border-radius: 6px;
}
.mention:hover {
  background: var(--tf-accent) !important;
  color: #fff !important;
}
[class*="markup_"] code {
  background: rgb(0 0 0 / 0.5) !important;
  border: 1px solid rgb(255 255 255 / 0.1) !important;
  border-radius: 8px !important;
}
::-webkit-scrollbar { width: 6px; }
::-webkit-scrollbar-thumb {
  background: rgb(255 255 255 / 0.3) !important;
  border-radius: 6px !important;
}
::-webkit-scrollbar-thumb:hover {
  background: var(--tf-accent) !important;
}
::selection {
  background: var(--tf-accent);
  color: #fff;
}
`;

    const engine = `
/* =====================================================================
   9. ThemeEngine extras (only when the ThemeEngine plugin is on;
      without it, everything above still works)
   ===================================================================== */
html.te-active #app-mount::before {
  display: none;
}
html.te-active #te-bg {
  inset: -${bleed + 1}%;
  width: auto;
  height: auto;
  background:
    ${layers};${blur}
  translate:
    calc(var(--te-cx, 0) * var(--tf-shift) * -1.4)
    calc(var(--te-cy, 0) * var(--tf-shift) * -1.4);
  scale: ${n(Math.max(1, bg.zoom) * 1.03, 3)};
}
${s.motion.spotlight > 0 ? `html.te-active #te-spot {
  display: block;
  background: radial-gradient(520px circle at var(--te-x, 50%) var(--te-y, 50%),
    rgb(255 255 255 / var(--tf-spotlight)),
    rgb(255 255 255 / calc(var(--tf-spotlight) * 0.45)) 30%,
    transparent 70%);
}
` : ""}[class*="channelTextArea_"][data-te-typing] {
  border-color: rgb(var(--tf-accent-rgb) / 0.75) !important;
}
html.te-message [class*="chatContent_"]::before {
  animation: tf-message 1s ease-out;
}
@keyframes tf-message {
  0%   { box-shadow: 0 10px 30px rgb(0 0 0 / 0.35), inset 0 0 0 1px rgb(var(--tf-accent-rgb) / 0.45), inset 0 0 40px rgb(var(--tf-accent-rgb) / 0.1); }
  100% { box-shadow: 0 10px 30px rgb(0 0 0 / 0.35), inset 0 0 0 1px rgb(255 255 255 / 0.05); }
}
html.te-mention body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 9997;
  pointer-events: none;
  box-shadow: inset 0 0 0 1px rgb(var(--tf-accent-rgb) / 0.55), inset 0 0 120px rgb(var(--tf-accent-rgb) / 0.28);
  animation: tf-mention 2s ease-in-out forwards;
}
@keyframes tf-mention {
  0%   { opacity: 0; }
  30%  { opacity: 1; }
  100% { opacity: 0; }
}
${s.motion.depth ? `
/* 3D depth, lit by the cursor: panels turn towards it, the item under it pops out */
[data-te-panel] {
  will-change: transform;
}
[data-te-panel]::before {
  background:
    radial-gradient(560px circle at var(--te-px) var(--te-py),
      rgb(255 255 255 / calc(0.085 * var(--te-near))), transparent 70%),
    linear-gradient(160deg, rgb(var(--tf-tint-rgb) / var(--tf-panel)), rgb(var(--tf-deep-rgb) / calc(var(--tf-panel) + 0.08)));
  box-shadow:
    calc(var(--te-sx) * 22px) calc(var(--te-sy) * 22px + 12px) 42px rgb(0 0 0 / 0.5),
    inset 0 1px 0 rgb(255 255 255 / 0.08),
    inset 0 0 0 1px rgb(255 255 255 / 0.05);
}
[class*="chatContent_"][data-te-panel]::before {
  background:
    radial-gradient(640px circle at var(--te-px) var(--te-py),
      rgb(255 255 255 / calc(0.07 * var(--te-near))), transparent 70%),
    linear-gradient(160deg, rgb(var(--tf-tint-rgb) / calc(var(--tf-panel) - 0.12)), rgb(var(--tf-deep-rgb) / calc(var(--tf-panel) - 0.05)));
}
[data-te-panel="hover"]::before {
  box-shadow:
    calc(var(--te-sx) * 34px) calc(var(--te-sy) * 34px + 18px) 64px rgb(0 0 0 / 0.6),
    inset 0 1px 0 rgb(255 255 255 / 0.1),
    inset 0 0 0 1px rgb(255 255 255 / 0.06);
}
/* rim light: the card's edge glows where the cursor is closest */
[data-te-panel]::after {
  content: "";
  position: absolute;
  inset: var(--tf-panel-inset);
  z-index: -1;
  border-radius: var(--tf-panel-round);
  padding: 1.5px;
  pointer-events: none;
  background: radial-gradient(420px circle at var(--te-px) var(--te-py),
    rgb(var(--tf-accent-rgb) / calc(0.95 * var(--te-near))),
    rgb(var(--tf-accent-rgb) / calc(0.22 * var(--te-near))) 38%,
    transparent 72%);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
[data-te-depth] {
  position: relative;
  z-index: 3;
  border-radius: 12px;
  background:
    radial-gradient(220px circle at var(--te-px) var(--te-py), rgb(255 255 255 / 0.14), transparent 70%),
    linear-gradient(120deg, rgb(var(--tf-accent-rgb) / 0.22), rgb(var(--tf-deep-rgb) / 0.85) 60%) !important;
  box-shadow:
    0 18px 36px rgb(0 0 0 / 0.6),
    0 0 0 1px rgb(var(--tf-accent-rgb) / 0.55),
    0 0 26px rgb(var(--tf-accent-rgb) / 0.25);
}
li[id^="chat-messages-"] > div[data-te-depth] {
  background:
    radial-gradient(460px circle at var(--te-px) var(--te-py), rgb(255 255 255 / 0.07), transparent 70%),
    rgb(0 0 0 / 0.42) !important;
  box-shadow:
    inset 3px 0 0 var(--tf-accent),
    0 18px 36px rgb(0 0 0 / 0.5),
    0 0 0 1px rgb(var(--tf-accent-rgb) / 0.4);
}
` : ""}`;

    const reduced = `
/* =====================================================================
   10. Windows "reduce motion": everything holds still
   ===================================================================== */
@media (prefers-reduced-motion: reduce) {
  #app-mount::after,
  body::before,
  [class*="guilds_"] [class*="listItem_"]:hover :is(img, [class*="acronym_"]) {
    animation: none !important;
  }
  #app-mount::before {
    transition: none !important;
  }
}
`;

    const custom = s.advanced.css.trim()
        ? `
/* =====================================================================
   11. Your own CSS
   ===================================================================== */
${s.advanced.css.trim()}
`
        : "";

    return [
        header,
        colors,
        background,
        cursorCss(s),
        panelsCss(s),
        voiceCss(s),
        weather,
        grain,
        hoverCss(s),
        popups,
        engine,
        clearCss(s),
        reduced,
        custom
    ].filter(Boolean).join("\n").replace(/\n{3,}/g, "\n\n");
}

function rgbLightness(hex: string) {
    const [r, g, b] = hexToRgb(hex);
    return (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
}

/** A file-safe name: "My Cool Theme!" becomes "my-cool-theme". */
export function slugify(name: string) {
    return name.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 48) || "my-theme";
}
