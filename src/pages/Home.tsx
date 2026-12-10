import { useEffect, useMemo, useState } from "react";
import { Preview } from "../preview/Preview";
import { assetUrl, deleteDraft, listDrafts, loadAssetsFor, type Draft } from "../storage/db";
import { rgbTriplet, withHsl } from "../theme/color";
import { generateTheme } from "../theme/generate";
import { gradientById } from "../theme/gradients";
import { DEFAULT_SETTINGS, type ThemeSettings } from "../theme/settings";

// the theme shown in the big picture at the top: snow, 3D and a purple glow
const SHOWCASE: ThemeSettings = {
    ...structuredClone(DEFAULT_SETTINGS),
    background: { ...DEFAULT_SETTINGS.background, gradient: "midnight", follow: 2.5 },
    effects: { weather: "snow", amount: 2, speed: 1, grain: false },
    cursor: { ...DEFAULT_SETTINGS.cursor, trail: true },
    motion: { ...DEFAULT_SETTINGS.motion, depth: true, spotlight: 0.1 }
};

function timeAgo(t: number) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return "Just now";
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(t).toLocaleDateString();
}

function Thumb({ s }: { s: ThemeSettings }) {
    const url = s.background.kind !== "gradient" && s.background.asset ? assetUrl(s.background.asset) : null;
    const background = url ? `url("${url}") ${s.background.focusX}% ${s.background.focusY}% / cover` : gradientById(s.background.gradient).css;
    return (
        <div className="draft-thumb" style={{ background }}>
            <div className="mini" style={{ ["--t" as string]: rgbTriplet(withHsl(s.colors.tint, null, 0.08)), ["--a" as string]: s.colors.accent }}>
                <i /><i /><i /><i />
            </div>
        </div>
    );
}

export function Home() {
    const [drafts, setDrafts] = useState<Draft[] | null>(null);
    const showcaseCss = useMemo(() => generateTheme(SHOWCASE, { assetUrl: () => null }), []);
    const showcaseEngine = useMemo(() => ({ active: true, trail: true, depth: true, depthTilt: 4, colors: ["#7c5cff", "#c4b5ff", "#ffffff"], typingVolume: 0.35, effectsVolume: 0.4 }), []);

    const refresh = async () => {
        const list = await listDrafts();
        await Promise.all(list.map(d => loadAssetsFor(d.settings)));
        setDrafts(list);
    };
    useEffect(() => {
        void refresh();
    }, []);

    return (
        <main className="home">
            <section className="hero">
                <h1>Make Discord<br /><span className="grad">look like you.</span></h1>
                <p>Pick a background, a colour and a few effects. See it live, then download a theme for Vencord in one click.</p>
                <div className="hero-actions">
                    <a className="btn btn-primary btn-lg" href="#/create">Create a theme</a>
                    <a className="btn btn-lg" href="#/gallery">Browse the gallery</a>
                </div>
                <div className="hero-shot">
                    <Preview css={showcaseCss} engine={showcaseEngine} />
                </div>
            </section>

            {drafts && drafts.length > 0 && (
                <>
                    <div className="section-title"><h2>Your themes</h2><span>Kept in this browser</span></div>
                    <div className="drafts">
                        <a className="draft draft-new" href="#/create"><span><span className="plus">+</span>New theme</span></a>
                        {drafts.map(d => (
                            <div key={d.id} className="draft" role="link" tabIndex={0} onClick={() => (location.hash = `#/edit/${d.id}`)} onKeyDown={e => e.key === "Enter" && (location.hash = `#/edit/${d.id}`)}>
                                <Thumb s={d.settings} />
                                <div className="draft-info">
                                    <b>{d.settings.meta.name || "Untitled"}</b>
                                    <span>{timeAgo(d.updatedAt)}</span>
                                </div>
                                <button type="button" className="draft-delete" aria-label={`Delete ${d.settings.meta.name}`} onClick={async e => {
                                    e.stopPropagation();
                                    if (!confirm(`Delete "${d.settings.meta.name || "Untitled"}"? This can't be undone.`)) return;
                                    await deleteDraft(d.id);
                                    void refresh();
                                }}>✕</button>
                            </div>
                        ))}
                    </div>
                </>
            )}

            <div className="section-title"><h2>Everything you need</h2></div>
            <div className="features">
                <div className="feature"><div className="icon">🖼️</div><h3>Your picture or video</h3><p>Drop in a wallpaper or a clip. Videos turn into smooth looping backgrounds.</p></div>
                <div className="feature"><div className="icon">🎨</div><h3>Colours that match</h3><p>Theme Forge reads your picture and suggests colours that fit it.</p></div>
                <div className="feature"><div className="icon">✨</div><h3>Effects and 3D</h3><p>Snow, petals, a glowing cursor trail and panels that turn towards your mouse.</p></div>
                <div className="feature"><div className="icon">⌨️</div><h3>Typing sounds</h3><p>Built-in packs, or your own recordings, split into key sounds for you.</p></div>
            </div>
        </main>
    );
}
