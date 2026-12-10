// Everything is kept in this browser (IndexedDB): your drafts and the files you add to them.
// Nothing is uploaded anywhere.

import { createStore, del, get, keys, set } from "idb-keyval";
import { normalizeSettings, type ThemeSettings } from "../theme/settings";

const assetStore = createStore("theme-forge-assets", "assets");
const draftStore = createStore("theme-forge-drafts", "drafts");

export interface Asset {
    id: string;
    name: string;
    type: string;
    size: number;
    blob: Blob;
}

const urls = new Map<string, string>();
const loaded = new Map<string, Asset>();

export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

export async function saveAsset(blob: Blob, name: string): Promise<Asset> {
    const asset: Asset = { id: newId(), name, type: blob.type, size: blob.size, blob };
    await set(asset.id, asset, assetStore);
    loaded.set(asset.id, asset);
    return asset;
}

export async function loadAsset(id: string): Promise<Asset | null> {
    const hit = loaded.get(id);
    if (hit) return hit;
    const asset = (await get<Asset>(id, assetStore)) ?? null;
    if (asset) loaded.set(id, asset);
    return asset;
}

/** A link to a stored file, for <img> and CSS. Only works after loadAsset has run for it. */
export function assetUrl(id: string): string | null {
    let url = urls.get(id);
    if (url) return url;
    const asset = loaded.get(id);
    if (!asset) return null;
    url = URL.createObjectURL(asset.blob);
    urls.set(id, url);
    return url;
}

export async function deleteAsset(id: string) {
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
    loaded.delete(id);
    await del(id, assetStore);
}

/** Every file id a theme points at. */
export function assetIds(s: ThemeSettings) {
    return [s.background.asset, s.sounds.space, s.sounds.backspace, s.sounds.mention, s.sounds.message, ...s.sounds.keys]
        .filter((id): id is string => !!id);
}

export async function loadAssetsFor(s: ThemeSettings) {
    await Promise.all(assetIds(s).map(loadAsset));
}

// ---------- drafts ----------

export interface Draft {
    id: string;
    updatedAt: number;
    settings: ThemeSettings;
}

export async function saveDraft(draft: Draft) {
    await set(draft.id, draft, draftStore);
}

export async function loadDraft(id: string): Promise<Draft | null> {
    const d = await get<Draft>(id, draftStore);
    return d ? { ...d, settings: normalizeSettings(d.settings) } : null;
}

export async function listDrafts(): Promise<Draft[]> {
    const ids = await keys<string>(draftStore);
    const all = await Promise.all(ids.map(id => get<Draft>(id, draftStore)));
    return all
        .filter((d): d is Draft => !!d)
        .map(d => ({ ...d, settings: normalizeSettings(d.settings) }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Deletes a draft and any of its files no other draft uses. */
export async function deleteDraft(id: string) {
    const draft = await loadDraft(id);
    await del(id, draftStore);
    if (!draft) return;
    const others = await listDrafts();
    const stillUsed = new Set(others.flatMap(d => assetIds(d.settings)));
    await Promise.all(assetIds(draft.settings).filter(a => !stillUsed.has(a)).map(deleteAsset));
}
