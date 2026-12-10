import { Card, Group, SliderRow, ToggleRow } from "../../ui/controls";
import type { SectionProps } from "./types";

export function MotionSection({ s, set }: SectionProps) {
    const m = s.motion;
    return (
        <>
            <Group title="Hover">
                <Card>
                    <ToggleRow label="Lift on hover" hint="Server icons lean out, channels slide, avatars pop" on={m.hoverLift} onChange={on => set(d => {
                        d.motion.hoverLift = on;
                    })} />
                    <ToggleRow label="Tilting pictures" hint="Pictures in chat turn towards you in 3D" on={m.imageTilt} onChange={on => set(d => {
                        d.motion.imageTilt = on;
                    })} />
                    <ToggleRow label="Spinning server icons" hint="Icons flip round once when you hover them" on={m.serverFlip} onChange={on => set(d => {
                        d.motion.serverFlip = on;
                    })} />
                </Card>
            </Group>
            <Group title="3D" engine>
                <Card>
                    <ToggleRow label="3D panels" hint="Panels turn towards the cursor and light up like cards under a lamp. The item under the cursor rises out." on={m.depth} onChange={on => set(d => {
                        d.motion.depth = on;
                    })} />
                    {m.depth && <SliderRow label="How far panels turn" value={m.depthTilt} min={1} max={8} step={0.5} format={v => `${v}°`} onChange={v => set(d => {
                        d.motion.depthTilt = v;
                    }, "tilt")} />}
                </Card>
            </Group>
            <Group title="Light" engine>
                <Card>
                    <SliderRow label="Spotlight" hint="A soft light that follows the cursor" value={Math.round(m.spotlight * 100)} min={0} max={30} format={v => v ? `${v}%` : "Off"} onChange={v => set(d => {
                        d.motion.spotlight = v / 100;
                    }, "spot")} />
                </Card>
            </Group>
        </>
    );
}
