import { useRef, useState, type ReactNode } from "react";

export function EngineBadge() {
    return <span className="engine-badge" title="Needs the ThemeEngine plugin (comes with the Theme Forge installer). Without it this part is simply skipped.">⚡ Engine</span>;
}

export function Group({ title, engine, children }: { title: string; engine?: boolean; children: ReactNode }) {
    return (
        <div className="group">
            <div className="group-title">{title}{engine && <EngineBadge />}</div>
            {children}
        </div>
    );
}

export function Card({ children }: { children: ReactNode }) {
    return <div className="card">{children}</div>;
}

export function Row({ label, hint, children, engine }: { label: ReactNode; hint?: ReactNode; children?: ReactNode; engine?: boolean }) {
    return (
        <div className="row">
            <div className="row-label">
                <b>{label}{engine && <EngineBadge />}</b>
                {hint && <small>{hint}</small>}
            </div>
            {children}
        </div>
    );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
    return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch${on ? " on" : ""}`} onClick={() => onChange(!on)} />;
}

export function ToggleRow({ label, hint, on, onChange, engine }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void; engine?: boolean }) {
    return (
        <Row label={label} hint={hint} engine={engine}>
            <Switch on={on} onChange={onChange} label={label} />
        </Row>
    );
}

interface SliderProps {
    label: string;
    hint?: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    format?: (v: number) => string;
    onChange: (v: number) => void;
    engine?: boolean;
}

export function SliderRow({ label, hint, value, min, max, step = 1, format, onChange, engine }: SliderProps) {
    const p = ((value - min) / (max - min)) * 100;
    return (
        <div className="row stack">
            <div className="row-head">
                <div className="row-label">
                    <b>{label}{engine && <EngineBadge />}</b>
                    {hint && <small>{hint}</small>}
                </div>
                <span className="value">{format ? format(value) : value}</span>
            </div>
            <input
                className="slider"
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={value}
                style={{ ["--p" as string]: `${p}%` }}
                onChange={e => onChange(Number(e.target.value))}
            />
        </div>
    );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
    return (
        <div className="seg" role="radiogroup" aria-label={label}>
            {options.map(o => (
                <button type="button" role="radio" aria-checked={o.value === value} key={String(o.value)} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function ColorField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
    return (
        <label className="color-field" title={label}>
            <span style={{ background: value }} />
            <input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} />
        </label>
    );
}

interface DropProps {
    accept: string;
    title: string;
    hint: string;
    onFile: (file: File) => void;
    disabled?: boolean;
}

export function FileDrop({ accept, title, hint, onFile, disabled }: DropProps) {
    const input = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    return (
        <div
            className={`drop${over ? " over" : ""}`}
            role="button"
            tabIndex={0}
            aria-disabled={disabled}
            onClick={() => !disabled && input.current?.click()}
            onKeyDown={e => (e.key === "Enter" || e.key === " ") && input.current?.click()}
            onDragOver={e => {
                e.preventDefault();
                setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={e => {
                e.preventDefault();
                setOver(false);
                const file = e.dataTransfer.files[0];
                if (file && !disabled) onFile(file);
            }}
        >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>
            <b>{title}</b>
            <small>{hint}</small>
            <input
                ref={input}
                type="file"
                accept={accept}
                onChange={e => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) onFile(file);
                }}
            />
        </div>
    );
}

/** A hidden file input behind any button. */
export function useFilePicker(accept: string, onFile: (file: File) => void) {
    return () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = accept;
        input.onchange = () => {
            const file = input.files?.[0];
            if (file) onFile(file);
        };
        input.click();
    };
}

export function formatBytes(n: number) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
