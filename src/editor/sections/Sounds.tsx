import { useEffect, useState } from "react";
import { decode, playBuffer } from "../../sounds/player";
import { ALERT_PACKS, builtInAlerts, builtInTyping, TYPING_PACKS } from "../../sounds/synth";
import { splitHits, toWav } from "../../sounds/wav";
import { loadAsset, saveAsset, type Asset } from "../../storage/db";
import type { AlertPack, TypingPack } from "../../theme/settings";
import { Card, Group, SliderRow, useFilePicker } from "../../ui/controls";
import { Icons } from "../../ui/icons";
import type { SectionProps } from "./types";

// the same cap as ThemeEngine's, which won't load bigger sound files
const MAX_SOUND_BYTES = 8 * 1024 * 1024;
const MAX_KEYS = 6;
const AUDIO = "audio/*,.ogg,.mp3,.wav,.flac,.m4a,.opus,.webm";

export interface Volumes {
    typing: number;
    effects: number;
}

interface Props extends SectionProps {
    volumes: Volumes;
    onVolumes: (v: Volumes) => void;
}

/** a little demo: three keys and a space */
async function demoTyping(pack: TypingPack, keys: string[], space: string | null, volume: number) {
    if (pack === "none") return;
    let list: AudioBuffer[] = [];
    let spaceSound: AudioBuffer | undefined;
    if (pack === "custom") {
        list = await Promise.all(keys.map(async id => decode((await loadAsset(id))!.blob)));
        spaceSound = space ? await decode((await loadAsset(space))!.blob) : undefined;
    } else {
        const built = await builtInTyping(pack);
        list = built.key ?? [];
        spaceSound = built.space?.[0];
    }
    if (!list.length) return;
    [0, 0.13, 0.24, 0.42].forEach((t, i) => {
        const b = i === 2 && spaceSound ? spaceSound : list[i % list.length];
        playBuffer(b, volume, t);
    });
}

async function demoAlert(pack: AlertPack, kind: "mention" | "message", custom: string | null, volume: number) {
    if (pack === "none") return;
    const buffer = pack === "custom"
        ? custom ? await decode((await loadAsset(custom))!.blob) : null
        : (await builtInAlerts(pack))[kind]?.[0];
    if (buffer) playBuffer(buffer, volume);
}

export function SoundsSection({ s, set, toast, volumes, onVolumes }: Props) {
    const snd = s.sounds;
    const [busy, setBusy] = useState(false);

    const saveSound = async (file: File) => {
        if (file.size > MAX_SOUND_BYTES) {
            toast("Sound files can be up to 8 MB.");
            return null;
        }
        try {
            await decode(file);
        } catch {
            toast("That sound file can't be played. Try OGG, MP3 or WAV.");
            return null;
        }
        return saveAsset(file, file.name);
    };

    const addKey = useFilePicker(AUDIO, async file => {
        const saved = await saveSound(file);
        if (saved) set(d => {
            d.sounds.keys = [...d.sounds.keys, saved.id].slice(0, MAX_KEYS);
        });
    });

    const split = useFilePicker(AUDIO, async file => {
        if (file.size > 20 * 1024 * 1024) return toast("Recordings to split can be up to 20 MB.");
        setBusy(true);
        try {
            const hits = splitHits(await decode(file), MAX_KEYS);
            if (hits.length < 2) return toast("Couldn't hear separate key presses in that recording. Try one with clear gaps between keys.");
            const saved = await Promise.all(hits.map((h, i) => saveAsset(toWav(h), `key ${i + 1} from ${file.name}.wav`)));
            set(d => {
                d.sounds.keys = saved.map(a => a.id);
            });
            toast(`Found ${hits.length} key sounds in your recording.`);
        } catch {
            toast("That recording can't be read. Try OGG, MP3 or WAV.");
        } finally {
            setBusy(false);
        }
    });

    return (
        <>
            <Group title="Typing" engine>
                <div className="tiles">
                    {TYPING_PACKS.map(p => (
                        <button type="button" key={p.id} className={`tile${snd.typing === p.id ? " on" : ""}`} onClick={() => {
                            set(d => {
                                d.sounds.typing = p.id;
                            });
                            void demoTyping(p.id, snd.keys, snd.space, volumes.typing);
                        }}>
                            <span className="tile-name" style={{ paddingTop: 10 }}>{p.name}</span>
                            <span className="tile-hint">{p.hint}</span>
                        </button>
                    ))}
                </div>
                {snd.typing === "custom" && (
                    <>
                        <div style={{ height: 12 }} />
                        <Card>
                            {snd.keys.map((id, i) => (
                                <SoundSlot key={id} name={`Key ${i + 1}`} id={id} volume={volumes.typing} onRemove={() => set(d => {
                                    d.sounds.keys = d.sounds.keys.filter(k => k !== id);
                                })} />
                            ))}
                            {snd.keys.length < MAX_KEYS && (
                                <div className="slot">
                                    <span className="slot-name">Key {snd.keys.length + 1}</span>
                                    <span className="slot-file">Several keys sound more natural</span>
                                    <button type="button" className="btn btn-sm" onClick={addKey}>Add</button>
                                </div>
                            )}
                            <UploadSlot name="Space" id={snd.space} volume={volumes.typing} save={saveSound} onSet={id => set(d => {
                                d.sounds.space = id;
                            })} />
                            <UploadSlot name="Backspace" id={snd.backspace} volume={volumes.typing} save={saveSound} onSet={id => set(d => {
                                d.sounds.backspace = id;
                            })} />
                        </Card>
                        <button type="button" className="btn btn-sm" style={{ marginTop: 10 }} onClick={split} disabled={busy}>
                            {busy ? "Listening…" : "Split one recording into key sounds"}
                        </button>
                        <p className="note">Record yourself typing a few keys slowly, then let Theme Forge cut it up. Short, dry sounds work best.</p>
                    </>
                )}
            </Group>

            <Group title="Mentions and messages" engine>
                <div className="tiles two">
                    {ALERT_PACKS.map(p => (
                        <button type="button" key={p.id} className={`tile${snd.alerts === p.id ? " on" : ""}`} onClick={() => {
                            set(d => {
                                d.sounds.alerts = p.id;
                            });
                            void demoAlert(p.id, "mention", snd.mention, volumes.effects * 0.55);
                        }}>
                            <span className="tile-name" style={{ paddingTop: 10 }}>{p.name}</span>
                            <span className="tile-hint">{p.hint}</span>
                        </button>
                    ))}
                </div>
                {snd.alerts === "custom" && (
                    <>
                        <div style={{ height: 12 }} />
                        <Card>
                            <UploadSlot name="Mention" id={snd.mention} volume={volumes.effects} save={saveSound} onSet={id => set(d => {
                                d.sounds.mention = id;
                            })} />
                            <UploadSlot name="Message" id={snd.message} volume={volumes.effects} save={saveSound} onSet={id => set(d => {
                                d.sounds.message = id;
                            })} />
                        </Card>
                    </>
                )}
                <p className="note">Your own message never makes a sound. Use the buttons above the preview to try a mention or a new message.</p>
            </Group>

            <Group title="Preview volume">
                <Card>
                    <SliderRow label="Typing" value={Math.round(volumes.typing * 100)} min={0} max={100} format={v => `${v}%`} onChange={v => onVolumes({ ...volumes, typing: v / 100 })} />
                    <SliderRow label="Mentions and messages" value={Math.round(volumes.effects * 100)} min={0} max={100} format={v => `${v}%`} onChange={v => onVolumes({ ...volumes, effects: v / 100 })} />
                </Card>
                <p className="note">Only for trying sounds here. In Discord, everyone sets their own volume in ThemeEngine's settings.</p>
            </Group>
        </>
    );
}

function useAsset(id: string | null) {
    const [asset, setAsset] = useState<Asset | null>(null);
    useEffect(() => {
        let alive = true;
        if (id) void loadAsset(id).then(a => alive && setAsset(a));
        else setAsset(null);
        return () => {
            alive = false;
        };
    }, [id]);
    return asset;
}

function SoundSlot({ name, id, volume, onRemove, onReplace }: { name: string; id: string; volume: number; onRemove: () => void; onReplace?: () => void }) {
    const asset = useAsset(id);
    return (
        <div className="slot">
            <span className="slot-name">{name}</span>
            <span className="slot-file" title={asset?.name}>{asset?.name ?? "…"}</span>
            <button type="button" className="round-btn" aria-label={`Play ${name}`} onClick={async () => asset && playBuffer(await decode(asset.blob), volume)}><Icons.play /></button>
            {onReplace && <button type="button" className="round-btn" aria-label={`Replace ${name}`} onClick={onReplace}><Icons.upload /></button>}
            <button type="button" className="round-btn" aria-label={`Remove ${name}`} onClick={onRemove}><Icons.close /></button>
        </div>
    );
}

function UploadSlot({ name, id, volume, save, onSet }: { name: string; id: string | null; volume: number; save: (f: File) => Promise<Asset | null>; onSet: (id: string | null) => void }) {
    const pick = useFilePicker(AUDIO, async file => {
        const saved = await save(file);
        if (saved) onSet(saved.id);
    });
    if (id) return <SoundSlot name={name} id={id} volume={volume} onRemove={() => onSet(null)} onReplace={pick} />;
    return (
        <div className="slot">
            <span className="slot-name">{name}</span>
            <span className="slot-file">None yet</span>
            <button type="button" className="btn btn-sm" onClick={pick}>Upload</button>
        </div>
    );
}
