// The theme being edited, with undo / redo. Dragging a slider makes many tiny changes;
// changes to the same control close together in time count as one step.

import { useCallback, useRef, useState } from "react";
import type { ThemeSettings } from "../theme/settings";

const MERGE_MS = 700;
const LIMIT = 100;

export type Update = (draft: ThemeSettings) => void;
/** change the theme. key groups rapid changes of one control into one undo step */
export type SetTheme = (update: Update, key?: string) => void;

export function useThemeState(initial: ThemeSettings) {
    const [state, setState] = useState({ past: [] as ThemeSettings[], present: initial, future: [] as ThemeSettings[] });
    const lastEdit = useRef({ key: "", at: 0 });

    const set: SetTheme = useCallback((update, key) => {
        setState(s => {
            const next = structuredClone(s.present);
            update(next);
            const now = Date.now();
            const merge = !!key && key === lastEdit.current.key && now - lastEdit.current.at < MERGE_MS;
            lastEdit.current = { key: key ?? "", at: now };
            return {
                past: merge ? s.past : [...s.past, s.present].slice(-LIMIT),
                present: next,
                future: []
            };
        });
    }, []);

    const undo = useCallback(() => {
        lastEdit.current = { key: "", at: 0 };
        setState(s => s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s);
    }, []);

    const redo = useCallback(() => {
        lastEdit.current = { key: "", at: 0 };
        setState(s => s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s);
    }, []);

    const reset = useCallback((settings: ThemeSettings) => {
        setState({ past: [], present: settings, future: [] });
    }, []);

    return { settings: state.present, set, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
