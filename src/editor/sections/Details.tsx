import { useMemo, useState } from "react";
import { generateTheme, slugify } from "../../theme/generate";
import { remoteHosts } from "../../theme/safety";
import { Group } from "../../ui/controls";
import type { SectionProps } from "./types";

export function DetailsSection({ s, set, toast }: SectionProps) {
    const [showCss, setShowCss] = useState(false);
    const remote = useMemo(() => remoteHosts(s.advanced.css), [s.advanced.css]);
    const css = useMemo(() => (showCss ? generateTheme(s, { assetUrl: () => `vencord:///themes/assets/${slugify(s.meta.name)}/background` }) : ""), [showCss, s]);

    return (
        <>
            <Group title="About this theme">
                <label className="field">
                    <span>Name</span>
                    <input className="text-input" value={s.meta.name} maxLength={60} onChange={e => set(d => {
                        d.meta.name = e.target.value;
                    }, "name")} />
                </label>
                <label className="field">
                    <span>Made by</span>
                    <input className="text-input" value={s.meta.author} maxLength={40} placeholder="Your name or Discord name" onChange={e => set(d => {
                        d.meta.author = e.target.value;
                    }, "author")} />
                </label>
                <label className="field">
                    <span>Description</span>
                    <input className="text-input" value={s.meta.description} maxLength={160} placeholder="Shown in Vencord's theme list" onChange={e => set(d => {
                        d.meta.description = e.target.value;
                    }, "description")} />
                </label>
            </Group>

            <Group title="Your own CSS">
                <textarea
                    className="text-area"
                    spellCheck={false}
                    placeholder={"/* Added at the very end, so it wins over everything above. */\n[class*=\"guilds_\"] {\n  \n}"}
                    value={s.advanced.css}
                    onChange={e => set(d => {
                        d.advanced.css = e.target.value;
                    }, "css")}
                />
                <p className="note">For experts. The preview shows it live. Discord's own class names begin like guilds_, sidebarList_, chatContent_, membersWrap_.</p>
                {remote.length > 0 && (
                    <p className="note warn">
                        This CSS loads things from {remote.join(", ")}. Whoever runs that site can see the IP address of everyone using the
                        theme and change what it shows at any time. The preview blocks it. Only keep it if you trust that site.
                    </p>
                )}
            </Group>

            <Group title="Generated CSS">
                {!showCss ? (
                    <button type="button" className="btn btn-sm" onClick={() => setShowCss(true)}>Show the theme's CSS</button>
                ) : (
                    <>
                        <textarea className="text-area" readOnly value={css} style={{ minHeight: 320 }} />
                        <div className="media-actions">
                            <button type="button" className="btn btn-sm" onClick={async () => {
                                await navigator.clipboard.writeText(css);
                                toast("CSS copied. Use Download to get the picture and sounds too.");
                            }}>Copy</button>
                            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShowCss(false)}>Hide</button>
                        </div>
                    </>
                )}
            </Group>
        </>
    );
}
