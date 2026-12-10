// Built-in wallpapers: pure CSS, so they cost nothing to download and stay sharp on any screen.

export interface Gradient {
    id: string;
    name: string;
    /** a CSS background value */
    css: string;
    /** a fitting accent and panel colour, offered when you pick it */
    accent: string;
    tint: string;
}

export const GRADIENTS: Gradient[] = [
    {
        id: "midnight",
        name: "Midnight",
        accent: "#7c5cff",
        tint: "#16131f",
        css: "radial-gradient(ellipse 80% 60% at 15% 10%, #3b2a7a 0%, transparent 60%), radial-gradient(ellipse 70% 60% at 90% 90%, #12366b 0%, transparent 60%), linear-gradient(160deg, #0d0b1a, #06070f)"
    },
    {
        id: "aurora",
        name: "Aurora",
        accent: "#3ee6b0",
        tint: "#0c1a1a",
        css: "radial-gradient(ellipse 90% 50% at 30% 0%, #0f9b7a 0%, transparent 60%), radial-gradient(ellipse 60% 50% at 80% 20%, #6a3bd1 0%, transparent 60%), radial-gradient(ellipse 80% 60% at 50% 110%, #0b3d5c 0%, transparent 70%), linear-gradient(180deg, #04121a, #02070c)"
    },
    {
        id: "sunset",
        name: "Sunset",
        accent: "#ff7a59",
        tint: "#1f1210",
        css: "radial-gradient(ellipse 90% 60% at 50% 100%, #ff7a3d 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 10% 40%, #c2306b 0%, transparent 60%), linear-gradient(180deg, #2a1240, #5b1f3f 55%, #1a0c14)"
    },
    {
        id: "ocean",
        name: "Ocean",
        accent: "#3fb6ff",
        tint: "#0b1620",
        css: "radial-gradient(ellipse 80% 60% at 80% 10%, #1d6fd1 0%, transparent 60%), radial-gradient(ellipse 70% 70% at 10% 90%, #0aa2a8 0%, transparent 60%), linear-gradient(170deg, #061a33, #020a14)"
    },
    {
        id: "crimson",
        name: "Crimson",
        accent: "#ff2a45",
        tint: "#1a0b0e",
        css: "radial-gradient(ellipse 70% 60% at 80% 20%, #8a0f24 0%, transparent 60%), radial-gradient(ellipse 60% 60% at 10% 90%, #3d0710 0%, transparent 60%), linear-gradient(160deg, #1a0508, #070203)"
    },
    {
        id: "forest",
        name: "Forest",
        accent: "#8bd65a",
        tint: "#0f170e",
        css: "radial-gradient(ellipse 80% 60% at 20% 15%, #2f6b2a 0%, transparent 60%), radial-gradient(ellipse 70% 60% at 85% 85%, #1e4a3a 0%, transparent 60%), linear-gradient(165deg, #0c1a0d, #040904)"
    },
    {
        id: "rose",
        name: "Rose",
        accent: "#ff7ab8",
        tint: "#1c1018",
        css: "radial-gradient(ellipse 80% 60% at 85% 15%, #b03a7a 0%, transparent 60%), radial-gradient(ellipse 70% 60% at 15% 85%, #5a2a8a 0%, transparent 60%), linear-gradient(160deg, #1f0d1e, #0a0509)"
    },
    {
        id: "graphite",
        name: "Graphite",
        accent: "#e6e6e6",
        tint: "#141416",
        css: "radial-gradient(ellipse 80% 60% at 30% 0%, #3a3a40 0%, transparent 60%), linear-gradient(170deg, #18181b, #070708)"
    }
];

export const gradientById = (id: string) => GRADIENTS.find(g => g.id === id) ?? GRADIENTS[0];
