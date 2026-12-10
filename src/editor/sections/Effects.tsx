import type { Weather } from "../../theme/settings";
import { Card, Group, Segmented, SliderRow, ToggleRow } from "../../ui/controls";
import type { SectionProps } from "./types";

const WEATHER: { id: Weather; name: string; icon: string }[] = [
    { id: "none", name: "None", icon: "○" },
    { id: "snow", name: "Snow", icon: "❄️" },
    { id: "rain", name: "Rain", icon: "🌧️" },
    { id: "petals", name: "Petals", icon: "🌸" },
    { id: "embers", name: "Embers", icon: "🔥" },
    { id: "stars", name: "Stars", icon: "✨" }
];

export function EffectsSection({ s, set }: SectionProps) {
    const e = s.effects;
    return (
        <>
            <Group title="Falling things">
                <div className="tiles">
                    {WEATHER.map(w => (
                        <button type="button" key={w.id} className={`tile${e.weather === w.id ? " on" : ""}`} onClick={() => set(d => {
                            d.effects.weather = w.id;
                        })}>
                            <span className="tile-art" style={{ aspectRatio: "16 / 9" }}>{w.icon}</span>
                            <span className="tile-name">{w.name}</span>
                        </button>
                    ))}
                </div>
            </Group>
            {e.weather !== "none" && (
                <Group title="Amount and speed">
                    <Segmented label="Amount" value={e.amount} options={[{ value: 1, label: "A few" }, { value: 2, label: "Some" }, { value: 3, label: "Lots" }]} onChange={v => set(d => {
                        d.effects.amount = v;
                    })} />
                    <div style={{ height: 10 }} />
                    <Card>
                        <SliderRow label={e.weather === "stars" ? "Twinkle speed" : "Speed"} value={Math.round(e.speed * 100)} min={40} max={200} step={10} format={v => `${(v / 100).toFixed(1)}×`} onChange={v => set(d => {
                            d.effects.speed = v / 100;
                        }, "speed")} />
                    </Card>
                </Group>
            )}
            <Group title="Texture">
                <Card>
                    <ToggleRow label="Film grain" hint="A fine, still noise over everything, like a photo" on={e.grain} onChange={on => set(d => {
                        d.effects.grain = on;
                    })} />
                </Card>
            </Group>
            <p className="note">Everything here is pure CSS, so it works for everyone, with or without ThemeEngine. Windows' "reduce motion" setting stops it.</p>
        </>
    );
}
