// AudioBuffer to a 16-bit WAV file, for putting the built-in sounds into the download.

export function toWav(buffer: AudioBuffer): Blob {
    const channels = buffer.numberOfChannels;
    const rate = buffer.sampleRate;
    const frames = buffer.length;
    const bytes = frames * channels * 2;
    const view = new DataView(new ArrayBuffer(44 + bytes));
    const text = (at: number, s: string) => {
        for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
    };
    text(0, "RIFF");
    view.setUint32(4, 36 + bytes, true);
    text(8, "WAVE");
    text(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    text(36, "data");
    view.setUint32(40, bytes, true);

    const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
    let at = 44;
    for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
            const v = Math.max(-1, Math.min(1, data[c][i]));
            view.setInt16(at, v < 0 ? v * 0x8000 : v * 0x7fff, true);
            at += 2;
        }
    }
    return new Blob([view.buffer], { type: "audio/wav" });
}

/** Cuts off silence at the end so files stay small. */
export function trimTail(buffer: AudioBuffer, threshold = 0.0008): AudioBuffer {
    const data = buffer.getChannelData(0);
    let end = data.length - 1;
    while (end > 0 && Math.abs(data[end]) < threshold) end--;
    const length = Math.min(data.length, end + Math.round(buffer.sampleRate * 0.01));
    if (length >= data.length - 32) return buffer;
    const out = new AudioBuffer({ length: Math.max(1, length), numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
    for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(0, length), c);
    return out;
}

/**
 * Finds the separate hits in one recording of someone typing, and cuts each into its own sound.
 * Returns at most `max` of the clearest ones.
 */
export function splitHits(buffer: AudioBuffer, max = 6): AudioBuffer[] {
    const rate = buffer.sampleRate;
    const data = buffer.getChannelData(0);
    const hop = Math.round(rate * 0.005);
    const env: number[] = [];
    for (let i = 0; i < data.length; i += hop) {
        let sum = 0;
        const end = Math.min(data.length, i + hop);
        for (let j = i; j < end; j++) sum += data[j] * data[j];
        env.push(Math.sqrt(sum / Math.max(1, end - i)));
    }
    const peak = Math.max(...env, 1e-6);
    const sorted = [...env].sort((a, b) => a - b);
    const floor = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
    const threshold = floor + (peak - floor) * 0.22;
    const gap = Math.round(0.09 / 0.005);

    const hits: { at: number; level: number }[] = [];
    let last = -gap;
    for (let i = 1; i < env.length; i++) {
        if (env[i] >= threshold && env[i - 1] < threshold && i - last >= gap) {
            let top = env[i];
            for (let j = i; j < Math.min(env.length, i + 10); j++) top = Math.max(top, env[j]);
            hits.push({ at: i, level: top });
            last = i;
        }
    }
    const best = hits.sort((a, b) => b.level - a.level).slice(0, max).sort((a, b) => a.at - b.at);
    const length = Math.round(rate * 0.16);
    return best.map(h => {
        const start = Math.max(0, h.at * hop - Math.round(rate * 0.006));
        const out = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: rate });
        const ch = out.getChannelData(0);
        for (let i = 0; i < length && start + i < data.length; i++) {
            // fade the end so cuts never click
            const fade = i > length * 0.6 ? (length - i) / (length * 0.4) : 1;
            ch[i] = data[start + i] * fade;
        }
        return out;
    });
}
