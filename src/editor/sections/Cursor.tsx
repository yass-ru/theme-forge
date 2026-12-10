import type { CursorKind } from "../../theme/settings";
import { Card, ColorField, Group, Row, ToggleRow, useFilePicker } from "../../ui/controls";
import type { SectionProps } from "./types";

const svgUrl = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' width='32' height='32'>${body}</svg>`)}")`;

function art(kind: CursorKind, color: string, image: string | null) {
    switch (kind) {
        case "default": return svgUrl(`<path d='M9 5l15 10-7 1.5-3.5 6.5z' fill='white' stroke='black' stroke-width='1.4'/>`);
        case "crosshair": return svgUrl(`<g stroke='black' stroke-opacity='.7' stroke-width='4'><path d='M16 3v8M16 21v8M3 16h8M21 16h8'/></g><g stroke='${color}' stroke-width='2'><path d='M16 3v8M16 21v8M3 16h8M21 16h8'/></g><circle cx='16' cy='16' r='1.6' fill='${color}'/>`);
        case "dot": return svgUrl(`<circle cx='16' cy='16' r='6' fill='black' fill-opacity='.45'/><circle cx='16' cy='16' r='4.5' fill='${color}'/>`);
        case "ring": return svgUrl(`<circle cx='16' cy='16' r='11' fill='none' stroke='black' stroke-opacity='.5' stroke-width='4'/><circle cx='16' cy='16' r='11' fill='none' stroke='${color}' stroke-width='2'/><circle cx='16' cy='16' r='2' fill='${color}'/>`);
        case "custom": return image ? `url("${image}")` : "none";
    }
}

/** Shrinks an uploaded picture to 32×32 (the biggest cursor Windows shows crisply). */
async function toCursor(file: File): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 32;
        const ctx = canvas.getContext("2d")!;
        const scale = 32 / Math.max(img.naturalWidth, img.naturalHeight);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, (32 - w) / 2, (32 - h) / 2, w, h);
        return canvas.toDataURL("image/png");
    } finally {
        URL.revokeObjectURL(url);
    }
}

const KINDS: { id: CursorKind; name: string }[] = [
    { id: "default", name: "Normal" },
    { id: "crosshair", name: "Crosshair" },
    { id: "dot", name: "Dot" },
    { id: "ring", name: "Ring" },
    { id: "custom", name: "Your own" }
];

export function CursorSection({ s, set, toast }: SectionProps) {
    const c = s.cursor;
    const upload = useFilePicker("image/png,image/svg+xml,image/webp,image/gif,image/jpeg", async file => {
        if (file.size > 5 * 1024 * 1024) return toast("Cursor pictures can be up to 5 MB.");
        try {
            const image = await toCursor(file);
            set(d => {
                d.cursor.kind = "custom";
                d.cursor.image = image;
            });
        } catch {
            toast("That picture couldn't be read.");
        }
    });

    return (
        <>
            <Group title="Shape">
                <div className="tiles">
                    {KINDS.map(k => (
                        <button type="button" key={k.id} className={`tile${c.kind === k.id ? " on" : ""}`} onClick={() => {
                            if (k.id === "custom" && !c.image) return upload();
                            set(d => {
                                d.cursor.kind = k.id;
                            });
                        }}>
                            <span className="tile-art" style={{ background: `${art(k.id, c.color, c.image)} center / 36px no-repeat, linear-gradient(160deg, #3b2a7a, #0d0b1a)` }}>
                                {k.id === "custom" && !c.image && <span style={{ color: "#fff", fontSize: 13 }}>Upload</span>}
                            </span>
                            <span className="tile-name">{k.name}</span>
                        </button>
                    ))}
                </div>
                {c.kind === "custom" && c.image && <button type="button" className="btn btn-sm" style={{ marginTop: 10 }} onClick={upload}>Use another picture</button>}
                <p className="note">Move the mouse over the preview to try it. Text boxes keep the normal text cursor.</p>
            </Group>
            {(c.kind === "crosshair" || c.kind === "dot" || c.kind === "ring") && (
                <Group title="Colour">
                    <Card>
                        <Row label="Cursor colour">
                            <ColorField label="Cursor colour" value={c.color} onChange={v => set(d => {
                                d.cursor.color = v;
                            }, "cursor-color")} />
                        </Row>
                        <Row label="Use the accent colour">
                            <button type="button" className="btn btn-sm" onClick={() => set(d => {
                                d.cursor.color = d.colors.accent;
                            })}>Match</button>
                        </Row>
                    </Card>
                </Group>
            )}
            <Group title="Sparkles" engine>
                <Card>
                    <ToggleRow label="Cursor trail" hint="Little sparks follow the mouse and burst when you click, in your accent colour" on={c.trail} onChange={on => set(d => {
                        d.cursor.trail = on;
                    })} />
                </Card>
            </Group>
        </>
    );
}
