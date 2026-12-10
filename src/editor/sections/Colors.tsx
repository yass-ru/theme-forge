import { useEffect, useState } from "react";
import { assetUrl, loadAsset } from "../../storage/db";
import { vividAccent } from "../../theme/color";
import { gradientById } from "../../theme/gradients";
import { palettesFromImage, type Palette } from "../../theme/palette";
import { Card, ColorField, Group, Row } from "../../ui/controls";
import type { SectionProps } from "./types";

const ACCENTS = ["#7c5cff", "#0a84ff", "#3ee6b0", "#8bd65a", "#ffd23f", "#ff9f40", "#ff2a45", "#ff5ca8", "#e6e6e6"];
const TINTS = ["#16131f", "#0b1620", "#0c1a1a", "#0f170e", "#1f1210", "#1a0b0e", "#1c1018", "#141416"];

export function ColorsSection({ s, set }: SectionProps) {
    const bg = s.background;
    const [palettes, setPalettes] = useState<Palette[] | null>(null);
    const [busy, setBusy] = useState(false);
    const hasPicture = bg.kind !== "gradient" && !!bg.asset;

    // a new picture means new suggestions
    useEffect(() => setPalettes(null), [bg.asset]);

    const findColours = async () => {
        if (!bg.asset) return;
        setBusy(true);
        try {
            await loadAsset(bg.asset);
            const url = assetUrl(bg.asset);
            setPalettes(url ? await palettesFromImage(url) : []);
        } finally {
            setBusy(false);
        }
    };

    const apply = (accent: string, tint: string) => set(d => {
        d.colors.accent = accent;
        d.colors.tint = tint;
    });

    const gradient = gradientById(bg.gradient);
    const current = (p: { accent: string; tint: string }) => p.accent.toLowerCase() === s.colors.accent.toLowerCase() && p.tint.toLowerCase() === s.colors.tint.toLowerCase();

    return (
        <>
            {hasPicture && (
                <Group title="From your background">
                    {!palettes ? (
                        <button type="button" className="btn" style={{ width: "100%" }} onClick={findColours} disabled={busy}>
                            {busy ? "Looking at your picture…" : "✨ Pick colours from my picture"}
                        </button>
                    ) : (
                        <div className="palettes">
                            {palettes.map(p => (
                                <button type="button" key={p.accent + p.tint} className={`palette${current(p) ? " on" : ""}`} onClick={() => apply(p.accent, p.tint)}>
                                    <span className="chip" style={{ background: p.tint }}><i style={{ background: p.accent }} /></span>
                                    <span className="swatches" style={{ gap: 4 }}>
                                        {p.swatches.slice(0, 6).map(c => <i key={c} style={{ width: 14, height: 14, borderRadius: 4, background: c, display: "block" }} />)}
                                    </span>
                                </button>
                            ))}
                            {!palettes.length && <p className="note">No clear colours found in this picture.</p>}
                        </div>
                    )}
                </Group>
            )}
            {bg.kind === "gradient" && !current(gradient) && (
                <Group title="Suggested">
                    <button type="button" className="palette" style={{ width: "100%" }} onClick={() => apply(gradient.accent, gradient.tint)}>
                        <span className="chip" style={{ background: gradient.tint }}><i style={{ background: gradient.accent }} /></span>
                        <span>Colours made for {gradient.name}</span>
                    </button>
                </Group>
            )}

            <Group title="Accent">
                <Card>
                    <Row label="Accent colour" hint="Highlights, the chat box glow, selected channels">
                        <ColorField label="Accent colour" value={s.colors.accent} onChange={v => set(d => {
                            d.colors.accent = v;
                        }, "accent")} />
                    </Row>
                </Card>
                <div className="swatches" style={{ marginTop: 12 }}>
                    {ACCENTS.map(c => (
                        <button type="button" key={c} aria-label={c} className={`swatch${s.colors.accent.toLowerCase() === c ? " on" : ""}`} style={{ background: c }} onClick={() => set(d => {
                            d.colors.accent = c;
                        })} />
                    ))}
                </div>
                {vividAccent(s.colors.accent).toLowerCase() !== s.colors.accent.toLowerCase() && (
                    <p className="note">Shown a little brighter in Discord so it stands out on dark panels.</p>
                )}
            </Group>

            <Group title="Panels">
                <Card>
                    <Row label="Panel colour" hint="A very dark shade of this tints every panel">
                        <ColorField label="Panel colour" value={s.colors.tint} onChange={v => set(d => {
                            d.colors.tint = v;
                        }, "tint")} />
                    </Row>
                </Card>
                <div className="swatches" style={{ marginTop: 12 }}>
                    {TINTS.map(c => (
                        <button type="button" key={c} aria-label={c} className={`swatch${s.colors.tint.toLowerCase() === c ? " on" : ""}`} style={{ background: c }} onClick={() => set(d => {
                            d.colors.tint = c;
                        })} />
                    ))}
                </div>
            </Group>
        </>
    );
}
