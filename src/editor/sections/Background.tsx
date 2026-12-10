import { useEffect, useState } from "react";
import { assetUrl, loadAsset, saveAsset, type Asset } from "../../storage/db";
import { gradientById, GRADIENTS } from "../../theme/gradients";
import { Card, FileDrop, formatBytes, Group, Segmented, SliderRow, ToggleRow, useFilePicker } from "../../ui/controls";
import { MAX_SECONDS, MAX_VIDEO_BYTES, videoDuration, videoToWebp } from "../../video/convert";
import type { SectionProps } from "./types";

const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const VIDEO_SUFFIX = " (video).webp";
const isVideo = (a: Asset) => a.name.endsWith(VIDEO_SUFFIX);

export function BackgroundSection({ s, set, toast }: SectionProps) {
    const bg = s.background;
    const [asset, setAsset] = useState<Asset | null>(null);

    useEffect(() => {
        let alive = true;
        if (bg.asset) void loadAsset(bg.asset).then(a => alive && setAsset(a));
        else setAsset(null);
        return () => {
            alive = false;
        };
    }, [bg.asset]);

    const usePicture = async (file: File) => {
        if (!file.type.startsWith("image/")) return toast("That isn't a picture. Try a JPG, PNG, WebP or GIF.");
        if (file.size > MAX_IMAGE_BYTES) return toast("Pictures can be up to 30 MB.");
        const saved = await saveAsset(file, file.name);
        set(d => {
            d.background.kind = "image";
            d.background.asset = saved.id;
            d.background.focusX = 50;
            d.background.focusY = 40;
        });
    };
    const pickPicture = useFilePicker("image/*", usePicture);

    const url = bg.kind !== "gradient" && asset ? assetUrl(asset.id) : null;
    const showMedia = !!url && !!asset && isVideo(asset) === (bg.kind === "video");

    return (
        <>
            <Segmented
                label="Background type"
                value={bg.kind}
                options={[{ value: "gradient", label: "Gradient" }, { value: "image", label: "Picture" }, { value: "video", label: "Video" }]}
                onChange={kind => set(d => {
                    d.background.kind = kind;
                    // a picture and a converted video each belong to their own tab
                    if (kind !== "gradient" && asset && isVideo(asset) !== (kind === "video")) d.background.asset = null;
                })}
            />

            {bg.kind === "gradient" && (
                <Group title="Wallpaper">
                    <div className="tiles">
                        {GRADIENTS.map(g => (
                            <button key={g.id} type="button" className={`tile${bg.gradient === g.id ? " on" : ""}`} onClick={() => set(d => {
                                d.background.gradient = g.id;
                                d.colors.accent = g.accent;
                                d.colors.tint = g.tint;
                            })}>
                                <span className="tile-art" style={{ background: g.css }} />
                                <span className="tile-name">{g.name}</span>
                            </button>
                        ))}
                    </div>
                    <p className="note">Picking a wallpaper also sets matching colours. You can change them under Colours.</p>
                </Group>
            )}

            {bg.kind === "image" && (
                <Group title="Your picture">
                    {showMedia ? (
                        <>
                            <FocusPicker url={url!} x={bg.focusX} y={bg.focusY} onChange={(x, y) => set(d => {
                                d.background.focusX = x;
                                d.background.focusY = y;
                            }, "focus")} />
                            <div className="media-meta">Click the picture to choose the part that always stays in view. {asset && formatBytes(asset.size)}</div>
                            <div className="media-actions">
                                <button type="button" className="btn btn-sm" onClick={pickPicture}>Replace</button>
                                <button type="button" className="btn btn-sm btn-ghost btn-danger" onClick={() => set(d => {
                                    d.background.asset = null;
                                })}>Remove</button>
                            </div>
                        </>
                    ) : (
                        <FileDrop accept="image/*" title="Drop a picture here" hint="JPG, PNG, WebP or GIF, up to 30 MB. Bigger than 1920×1080 looks sharpest." onFile={usePicture} />
                    )}
                </Group>
            )}

            {bg.kind === "video" && (
                <VideoPicker
                    current={showMedia ? url : null}
                    currentSize={asset?.size ?? 0}
                    focus={{ x: bg.focusX, y: bg.focusY }}
                    onFocus={(x, y) => set(d => {
                        d.background.focusX = x;
                        d.background.focusY = y;
                    }, "focus")}
                    onDone={id => set(d => {
                        d.background.kind = "video";
                        d.background.asset = id;
                    })}
                    onRemove={() => set(d => {
                        d.background.asset = null;
                    })}
                    toast={toast}
                />
            )}

            <Group title="Look">
                <Card>
                    <SliderRow label="Darkness" hint="Darker makes text easier to read" value={Math.round(bg.darkness * 100)} min={0} max={80} format={v => `${v}%`} onChange={v => set(d => {
                        d.background.darkness = v / 100;
                    }, "darkness")} />
                    <SliderRow label="Blur" value={bg.blur} min={0} max={24} format={v => v ? `${v}px` : "Off"} onChange={v => set(d => {
                        d.background.blur = v;
                    }, "blur")} />
                    <SliderRow label="Zoom" value={Math.round(bg.zoom * 100)} min={100} max={160} format={v => `${v}%`} onChange={v => set(d => {
                        d.background.zoom = v / 100;
                    }, "zoom")} />
                    <ToggleRow label="Soft dark edges" hint="A gentle vignette around the window" on={bg.vignette} onChange={on => set(d => {
                        d.background.vignette = on;
                    })} />
                </Card>
            </Group>

            <Group title="Movement">
                <Card>
                    <SliderRow label="Follows your mouse" hint="The background drifts a little towards the cursor" value={bg.follow} min={0} max={5} step={0.1} format={v => v ? `${v.toFixed(1)}%` : "Off"} onChange={v => set(d => {
                        d.background.follow = v;
                    }, "follow")} />
                </Card>
            </Group>
            {bg.kind === "gradient" && <p className="note">Current wallpaper: {gradientById(bg.gradient).name}</p>}
        </>
    );
}

function FocusPicker({ url, x, y, onChange }: { url: string; x: number; y: number; onChange: (x: number, y: number) => void }) {
    const pick = (e: React.PointerEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        onChange(Math.round(((e.clientX - r.left) / r.width) * 100), Math.round(((e.clientY - r.top) / r.height) * 100));
    };
    return (
        <div
            className="media"
            onPointerDown={e => {
                e.currentTarget.setPointerCapture(e.pointerId);
                pick(e);
            }}
            onPointerMove={e => e.buttons === 1 && pick(e)}
        >
            <img src={url} alt="Your background" draggable={false} />
            <span className="focus-dot" style={{ left: `${x}%`, top: `${y}%` }} />
        </div>
    );
}

interface VideoProps {
    current: string | null;
    currentSize: number;
    focus: { x: number; y: number };
    onFocus: (x: number, y: number) => void;
    onDone: (assetId: string) => void;
    onRemove: () => void;
    toast: (text: string) => void;
}

function VideoPicker({ current, currentSize, focus, onFocus, onDone, onRemove, toast }: VideoProps) {
    const [file, setFile] = useState<File | null>(null);
    const [duration, setDuration] = useState(0);
    const [start, setStart] = useState(0);
    const [length, setLength] = useState(10);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("");
    const [progress, setProgress] = useState(0);
    const [sourceUrl, setSourceUrl] = useState<string | null>(null);

    useEffect(() => () => {
        if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    }, [sourceUrl]);

    const choose = async (f: File) => {
        if (!f.type.startsWith("video/") && !/\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(f.name)) return toast("That isn't a video. Try an MP4, WebM or MOV file.");
        if (f.size > MAX_VIDEO_BYTES) return toast(`That video is ${formatBytes(f.size)}. Videos can be up to 60 MB.`);
        try {
            const d = await videoDuration(f);
            setFile(f);
            setDuration(d);
            setStart(0);
            setLength(Math.min(MAX_SECONDS, Math.max(1, Math.floor(d)) || 10));
            setSourceUrl(URL.createObjectURL(f));
        } catch (e) {
            toast((e as Error).message);
        }
    };
    const pickVideo = useFilePicker("video/*", choose);

    const convert = async () => {
        if (!file) return;
        setBusy(true);
        setProgress(0);
        try {
            const webp = await videoToWebp(file, { start, seconds: length, onStatus: setStatus, onProgress: setProgress });
            const saved = await saveAsset(webp, file.name.replace(/\.[^.]+$/, "") + VIDEO_SUFFIX);
            onDone(saved.id);
            setFile(null);
            toast(`Video ready: ${formatBytes(webp.size)} animated background.`);
        } catch (e) {
            toast((e as Error).message || "The video couldn't be converted.");
        } finally {
            setBusy(false);
            setStatus("");
        }
    };

    if (file) {
        const maxStart = Math.max(0, Math.floor(duration) - 1);
        return (
            <Group title="Your video">
                {sourceUrl && (
                    <div className="media" style={{ cursor: "default" }}>
                        <video src={sourceUrl} muted autoPlay loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                )}
                <div className="media-meta">{file.name} · {formatBytes(file.size)} · {duration.toFixed(1)} s</div>
                <Card>
                    {maxStart > 0 && <SliderRow label="Start at" value={start} min={0} max={maxStart} format={v => `${v} s`} onChange={v => setStart(v)} />}
                    <SliderRow label="Length" hint="Shorter loops make smaller, smoother themes" value={length} min={1} max={MAX_SECONDS} format={v => `${v} s`} onChange={v => setLength(v)} />
                </Card>
                {busy ? (
                    <>
                        <div className="progress"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
                        <p className="note">{status} {progress > 0 && `${Math.round(progress * 100)}%`}</p>
                    </>
                ) : (
                    <div className="media-actions">
                        <button type="button" className="btn btn-primary" onClick={convert}>Make it a background</button>
                        <button type="button" className="btn btn-ghost" onClick={() => setFile(null)}>Cancel</button>
                    </div>
                )}
                <p className="note">Becomes a 1920×1080, 30 fps looping animation (quality 90). It's made right here in your browser; nothing is uploaded.</p>
            </Group>
        );
    }

    return (
        <Group title="Your video">
            {current ? (
                <>
                    <FocusPickerWrapper url={current} focus={focus} onFocus={onFocus} />
                    <div className="media-meta">Animated background · {formatBytes(currentSize)}</div>
                    <div className="media-actions">
                        <button type="button" className="btn btn-sm" onClick={pickVideo}>Use another video</button>
                        <button type="button" className="btn btn-sm btn-ghost btn-danger" onClick={onRemove}>Remove</button>
                    </div>
                </>
            ) : (
                <FileDrop accept="video/*" title="Drop a video here" hint="MP4, WebM or MOV, up to 60 MB. You choose which part loops." onFile={choose} />
            )}
        </Group>
    );
}

function FocusPickerWrapper({ url, focus, onFocus }: { url: string; focus: { x: number; y: number }; onFocus: (x: number, y: number) => void }) {
    return <FocusPicker url={url} x={focus.x} y={focus.y} onChange={onFocus} />;
}
