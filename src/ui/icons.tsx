// Simple line icons, drawn to match each other.

const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const Icons = {
    background: () => <svg {...base}><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m3 17 5-4 4 3 3-2 6 4" /></svg>,
    colors: () => <svg {...base}><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.6-1.3-.6-2.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z" /><circle cx="7.5" cy="11" r="1.2" /><circle cx="10" cy="7" r="1.2" /><circle cx="15" cy="7.5" r="1.2" /></svg>,
    panels: () => <svg {...base}><rect x="3" y="4" width="5" height="16" rx="2" /><rect x="10" y="4" width="11" height="16" rx="2" /></svg>,
    effects: () => <svg {...base}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>,
    cursor: () => <svg {...base}><path d="M5 3l14 7-6 2-2 6L5 3Z" /></svg>,
    motion: () => <svg {...base}><path d="M12 3 3 8l9 5 9-5-9-5Z" /><path d="m3 13 9 5 9-5" /></svg>,
    sounds: () => <svg {...base}><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>,
    details: () => <svg {...base}><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg>,
    undo: () => <svg {...base} width={18} height={18}><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>,
    redo: () => <svg {...base} width={18} height={18}><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg>,
    download: () => <svg {...base} width={18} height={18}><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5" /><path d="M5 19h14" /></svg>,
    play: () => <svg {...base} width={14} height={14} fill="currentColor" stroke="none"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>,
    upload: () => <svg {...base} width={16} height={16}><path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>,
    close: () => <svg {...base} width={14} height={14}><path d="M6 6l12 12M18 6 6 18" /></svg>,
    back: () => <svg {...base} width={18} height={18}><path d="m15 5-7 7 7 7" /></svg>
};
