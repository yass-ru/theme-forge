import type { PanelStyle } from "../../theme/settings";
import { Card, Group, SliderRow, ToggleRow } from "../../ui/controls";
import type { SectionProps } from "./types";

const STYLES: { id: PanelStyle; name: string; hint: string; art: string }[] = [
    { id: "floating", name: "Floating", hint: "Rounded cards with gaps", art: "linear-gradient(90deg, #0000 0 6%, #fff3 6% 24%, #0000 24% 28%, #fff2 28% 94%, #0000 94%)" },
    { id: "glass", name: "Glass", hint: "Frosted, blurs what's behind", art: "linear-gradient(90deg, #0000 0 6%, #fff5 6% 24%, #0000 24% 28%, #fff4 28% 94%, #0000 94%)" },
    { id: "solid", name: "Solid", hint: "Edge to edge, no gaps", art: "linear-gradient(90deg, #fff3 0 26%, #fff2 26%)" }
];

export function PanelsSection({ s, set }: SectionProps) {
    const p = s.panels;
    const solid = p.style === "solid";
    return (
        <>
            <Group title="Style">
                <div className="tiles">
                    {STYLES.map(st => (
                        <button type="button" key={st.id} className={`tile${p.style === st.id ? " on" : ""}`} onClick={() => set(d => {
                            d.panels.style = st.id;
                        })}>
                            <span className="tile-art" style={{ background: `${st.art}, linear-gradient(160deg, #3b2a7a, #0d0b1a)`, backgroundSize: "100% 70%, cover", backgroundRepeat: "no-repeat", backgroundPosition: "center" }} />
                            <span className="tile-name">{st.name}</span>
                            <span className="tile-hint">{st.hint}</span>
                        </button>
                    ))}
                </div>
            </Group>

            <Group title="Shape">
                <Card>
                    <SliderRow label="See-through" hint="How much of the background shows through the panels" value={Math.round((1 - p.opacity) * 100)} min={10} max={100} format={v => `${v}%`} onChange={v => set(d => {
                        d.panels.opacity = 1 - v / 100;
                    }, "opacity")} />
                    {!solid && <SliderRow label="Corner roundness" value={p.round} min={0} max={28} format={v => `${v}px`} onChange={v => set(d => {
                        d.panels.round = v;
                    }, "round")} />}
                    {!solid && <SliderRow label="Gap between panels" value={p.gap} min={0} max={16} format={v => `${v}px`} onChange={v => set(d => {
                        d.panels.gap = v;
                    }, "gap")} />}
                </Card>
            </Group>

            <Group title="Fully clear areas">
                <Card>
                    <ToggleRow label="Chat" hint="Messages float right on the background" on={p.clear.chat} onChange={on => set(d => {
                        d.panels.clear.chat = on;
                    })} />
                    <ToggleRow label="Channel list" on={p.clear.channels} onChange={on => set(d => {
                        d.panels.clear.channels = on;
                    })} />
                    <ToggleRow label="Member list" on={p.clear.members} onChange={on => set(d => {
                        d.panels.clear.members = on;
                    })} />
                    <ToggleRow label="Voice calls" hint="No black box behind people in a call" on={p.clear.voice} onChange={on => set(d => {
                        d.panels.clear.voice = on;
                    })} />
                </Card>
                <p className="note">Tip: click the "Lounge" voice channel in the preview to see a call.</p>
            </Group>
        </>
    );
}
