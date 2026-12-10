import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PreviewEngine, type EngineOptions } from "./engine";
import { mockDocument } from "./mock";

// The pretend Discord is drawn at a real window size and scaled down to fit,
// so the theme lays out exactly as it would on a desktop.
const WIDTH = 1280;
const HEIGHT = 780;

export interface PreviewHandle {
    mention(): void;
    message(): void;
}

interface Props {
    css: string;
    engine: EngineOptions;
}

export const Preview = forwardRef<PreviewHandle, Props>(function Preview({ css, engine }, ref) {
    const box = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const engineRef = useRef<PreviewEngine | null>(null);
    const [scale, setScale] = useState(0.6);
    const [ready, setReady] = useState(false);
    const srcDoc = useMemo(() => mockDocument(), []);
    const latest = useRef({ css, engine });
    latest.current = { css, engine };

    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return;
        const fit = () => {
            const r = el.getBoundingClientRect();
            setScale(Math.max(0.2, Math.min(r.width / WIDTH, r.height / HEIGHT)));
        };
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const onLoad = () => {
        const win = frame.current?.contentWindow;
        if (!win) return;
        engineRef.current?.destroy();
        // pressing Enter in the fake chat box must not reload the preview
        win.document.querySelector("form")?.addEventListener("submit", e => e.preventDefault());
        const style = win.document.getElementById("tf-theme");
        if (style) style.textContent = latest.current.css;
        engineRef.current = new PreviewEngine(win, latest.current.engine);
        setReady(true);
    };

    useEffect(() => {
        const style = frame.current?.contentDocument?.getElementById("tf-theme");
        if (style && style.textContent !== css) style.textContent = css;
    }, [css]);

    useEffect(() => {
        engineRef.current?.setOptions(engine);
    }, [engine]);

    useEffect(() => () => engineRef.current?.destroy(), []);

    useImperativeHandle(ref, () => ({
        mention: () => engineRef.current?.previewMention(),
        message: () => engineRef.current?.previewMessage()
    }), []);

    return (
        <div className="preview-fit" ref={box}>
            <div
                className={`preview-window${ready ? " is-ready" : ""}`}
                style={{ width: WIDTH, height: HEIGHT, transform: `translate(-50%, -50%) scale(${scale})` }}
            >
                <iframe
                    ref={frame}
                    title="Discord preview"
                    srcDoc={srcDoc}
                    onLoad={onLoad}
                    width={WIDTH}
                    height={HEIGHT}
                />
            </div>
        </div>
    );
});
