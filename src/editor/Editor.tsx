import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buildSingleCss, buildThemeZip, saveBlob } from "../export/exportTheme";
import { Preview, type PreviewHandle } from "../preview/Preview";
import type { EngineOptions } from "../preview/engine";
import { decode, setPack } from "../sounds/player";
import { builtInAlerts, builtInTyping, type Pack } from "../sounds/synth";
import { assetUrl, loadAsset, loadAssetsFor, loadDraft, saveDraft } from "../storage/db";
import { withHsl } from "../theme/color";
import { generateTheme } from "../theme/generate";
import { DEFAULT_SETTINGS, type ThemeSettings } from "../theme/settings";
import { Icons } from "../ui/icons";
import { BackgroundSection } from "./sections/Background";
import { ColorsSection } from "./sections/Colors";
import { CursorSection } from "./sections/Cursor";
import { DetailsSection } from "./sections/Details";
import { EffectsSection } from "./sections/Effects";
import { MotionSection } from "./sections/Motion";
import { PanelsSection } from "./sections/Panels";
import { SoundsSection, type Volumes } from "./sections/Sounds";
import type { SectionProps } from "./sections/types";
import { useThemeState } from "./useThemeState";

type SectionId = "background" | "colors" | "panels" | "effects" | "cursor" | "motion" | "sounds" | "details";

const SECTIONS: { id: SectionId; name: string; title: string; lead: string; icon: () => ReactNode }[] = [
    { id: "background", name: "Background", title: "Background", lead: "A wallpaper, your own picture, or a looping video.", icon: Icons.background },
    { id: "colors", name: "Colours", title: "Colours", lead: "The accent colour and the colour of the panels.", icon: Icons.colors },
    { id: "panels", name: "Panels", title: "Panels", lead: "How the parts of Discord sit on your background.", icon: Icons.panels },
    { id: "effects", name: "Effects", title: "Effects", lead: "Snow, rain, petals and more, falling over everything.", icon: Icons.effects },
    { id: "cursor", name: "Cursor", title: "Cursor", lead: "The mouse pointer, and sparks that follow it.", icon: Icons.cursor },
    { id: "motion", name: "Motion", title: "Motion & 3D", lead: "How things move when you hover and point.", icon: Icons.motion },
    { id: "sounds", name: "Sounds", title: "Sounds", lead: "Typing sounds and the sound of a mention.", icon: Icons.sounds },
    { id: "details", name: "Details", title: "Details", lead: "Name, credits and your own CSS.", icon: Icons.details }
];

export function Editor({ draftId }: { draftId: string }) {
    const [initial, setInitial] = useState<ThemeSettings | null>(null);
    const [missing, setMissing] = useState(false);

    useEffect(() => {
        let alive = true;
        setInitial(null);
        void (async () => {
            const draft = await loadDraft(draftId);
            if (!alive) return;
            if (!draft) return setMissing(true);
            await loadAssetsFor(draft.settings);
            if (alive) setInitial(draft.settings);
        })();
        return () => {
            alive = false;
        };
    }, [draftId]);

    if (missing) {
        return (
            <div className="soon">
                <h1>Theme not found</h1>
                <p>It may have been deleted, or it was made in another browser.</p>
                <a className="btn btn-primary" href="#/">Back to home</a>
            </div>
        );
    }
    if (!initial) return <div className="editor" />;
    return <EditorInner key={draftId} draftId={draftId} initial={initial} />;
}

function EditorInner({ draftId, initial }: { draftId: string; initial: ThemeSettings }) {
    const { settings: s, set, undo, redo, canUndo, canRedo } = useThemeState(initial);
    const [section, setSection] = useState<SectionId>("background");
    const [engineOn, setEngineOn] = useState(true);
    const [volumes, setVolumes] = useState<Volumes>({ typing: 0.35, effects: 0.45 });
    const [toastText, setToastText] = useState<string | null>(null);
    const [saved, setSaved] = useState(true);
    const [menu, setMenu] = useState(false);
    const [exporting, setExporting] = useState(false);
    const preview = useRef<PreviewHandle>(null);
    const toastTimer = useRef(0);

    const toast = (text: string) => {
        setToastText(text);
        clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToastText(null), 4200);
    };

    // save a moment after the last change
    useEffect(() => {
        setSaved(false);
        const t = setTimeout(async () => {
            await saveDraft({ id: draftId, updatedAt: Date.now(), settings: s });
            setSaved(true);
        }, 450);
        return () => clearTimeout(t);
    }, [s, draftId]);

    const css = useMemo(() => generateTheme(s, { assetUrl }), [s]);

    const engine: EngineOptions = useMemo(() => ({
        active: engineOn,
        trail: s.cursor.trail,
        depth: s.motion.depth,
        depthTilt: s.motion.depthTilt,
        colors: [s.colors.accent, withHsl(s.colors.accent, null, 0.78), "#ffffff"],
        typingVolume: volumes.typing,
        effectsVolume: volumes.effects
    }), [engineOn, s.cursor.trail, s.motion.depth, s.motion.depthTilt, s.colors.accent, volumes]);

    // the sounds the preview plays
    const snd = s.sounds;
    useEffect(() => {
        let alive = true;
        void (async () => {
            const pack: Pack = {};
            const fromAsset = async (id: string | null) => {
                if (!id) return null;
                const asset = await loadAsset(id);
                try {
                    return asset ? await decode(asset.blob) : null;
                } catch {
                    return null;
                }
            };
            if (snd.typing === "custom") {
                pack.key = (await Promise.all(snd.keys.map(fromAsset))).filter((b): b is AudioBuffer => !!b);
                const space = await fromAsset(snd.space);
                const backspace = await fromAsset(snd.backspace);
                if (space) pack.space = [space];
                if (backspace) pack.backspace = [backspace];
            } else if (snd.typing !== "none") {
                Object.assign(pack, await builtInTyping(snd.typing));
            }
            if (snd.alerts === "custom") {
                const mention = await fromAsset(snd.mention);
                const message = await fromAsset(snd.message);
                if (mention) pack.mention = [mention];
                if (message) pack.message = [message];
            } else if (snd.alerts !== "none") {
                Object.assign(pack, await builtInAlerts(snd.alerts));
            }
            if (alive) setPack(pack);
        })();
        return () => {
            alive = false;
        };
    }, [snd.typing, snd.keys, snd.space, snd.backspace, snd.alerts, snd.mention, snd.message]);
    useEffect(() => () => setPack({}), []);

    // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y, except while typing in a text box
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement;
            if (el.closest("input, textarea, [contenteditable='true']")) return;
            if (!(e.ctrlKey || e.metaKey)) return;
            const key = e.key.toLowerCase();
            if (key === "z" && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if ((key === "z" && e.shiftKey) || key === "y") {
                e.preventDefault();
                redo();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [undo, redo]);

    useEffect(() => {
        if (!menu) return;
        const close = () => setMenu(false);
        const t = setTimeout(() => window.addEventListener("click", close), 0);
        return () => {
            clearTimeout(t);
            window.removeEventListener("click", close);
        };
    }, [menu]);

    const download = async (kind: "zip" | "css") => {
        setMenu(false);
        setExporting(true);
        try {
            const { blob, fileName } = kind === "zip" ? await buildThemeZip(s) : await buildSingleCss(s);
            saveBlob(blob, fileName);
            toast(kind === "zip" ? `Downloaded ${fileName}. Unzip it into Vencord's themes folder (instructions inside).` : `Downloaded ${fileName}.`);
        } catch (e) {
            console.error(e);
            toast("Something went wrong making the download. Please try again.");
        } finally {
            setExporting(false);
        }
    };

    const props: SectionProps = { s, set, toast };
    const current = SECTIONS.find(x => x.id === section)!;
    const isDefault = JSON.stringify(s) === JSON.stringify(DEFAULT_SETTINGS);

    return (
        <div className="editor">
            <header className="topbar">
                <a className="btn btn-ghost btn-icon" href="#/" aria-label="Back to home"><Icons.back /></a>
                <input
                    className="name-field"
                    value={s.meta.name}
                    aria-label="Theme name"
                    maxLength={60}
                    onChange={e => set(d => {
                        d.meta.name = e.target.value;
                    }, "name")}
                />
                <span className="saved">{saved ? "Saved in this browser" : "Saving…"}</span>
                <div className="spacer" />
                <button type="button" className="btn btn-ghost btn-icon" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Icons.undo /></button>
                <button type="button" className="btn btn-ghost btn-icon" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Y)"><Icons.redo /></button>
                <div className="menu-wrap">
                    <button type="button" className="btn btn-primary" onClick={() => setMenu(m => !m)} disabled={exporting}>
                        <Icons.download /> {exporting ? "Packing…" : "Download"}
                    </button>
                    {menu && (
                        <div className="menu" onClick={e => e.stopPropagation()}>
                            <button type="button" onClick={() => download("zip")}>
                                <b>Theme for Discord (.zip)</b>
                                <small>Everything: theme, background and sounds. Unzip into Vencord's themes folder.</small>
                            </button>
                            <button type="button" onClick={() => download("css")}>
                                <b>Just the .css file</b>
                                <small>One file with the picture inside. No sounds.</small>
                            </button>
                        </div>
                    )}
                </div>
            </header>

            <div className="editor-body">
                <nav className="rail" aria-label="Sections">
                    {SECTIONS.map(sec => (
                        <button type="button" key={sec.id} className={section === sec.id ? "active" : ""} onClick={() => setSection(sec.id)} aria-current={section === sec.id}>
                            <sec.icon />
                            {sec.name}
                        </button>
                    ))}
                </nav>

                <aside className="panel">
                    <div className="panel-anim" key={section}>
                        <h2>{current.title}</h2>
                        <p className="lead">{current.lead}</p>
                        {section === "background" && <BackgroundSection {...props} />}
                        {section === "colors" && <ColorsSection {...props} />}
                        {section === "panels" && <PanelsSection {...props} />}
                        {section === "effects" && <EffectsSection {...props} />}
                        {section === "cursor" && <CursorSection {...props} />}
                        {section === "motion" && <MotionSection {...props} />}
                        {section === "sounds" && <SoundsSection {...props} volumes={volumes} onVolumes={setVolumes} />}
                        {section === "details" && <DetailsSection {...props} />}
                    </div>
                </aside>

                <section className="stage">
                    <div className="stage-bar">
                        <button type="button" className={`pill-toggle${engineOn ? " on" : ""}`} onClick={() => setEngineOn(v => !v)} title="Switch off to see the theme the way people without ThemeEngine see it">
                            <span className="dot">⚡</span> ThemeEngine {engineOn ? "on" : "off"}
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => preview.current?.message()}>New message</button>
                        <button type="button" className="btn btn-sm" onClick={() => preview.current?.mention()}>Mention me</button>
                        <span className="hint">{isDefault ? "Start with a background, or just play: everything you change shows here." : "Type in the chat box, click channels and servers. It all works."}</span>
                    </div>
                    <div className="stage-main">
                        <div className="stage-frame">
                            <Preview ref={preview} css={css} engine={engine} />
                        </div>
                    </div>
                </section>
            </div>
            {toastText && <div className="toast" role="status">{toastText}</div>}
        </div>
    );
}
