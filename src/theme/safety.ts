// CSS can load pictures and fonts from any website with url() or @import. Whoever runs that
// website then sees the IP address of everyone using the theme, and can change what it shows
// at any time. Theme Forge never adds links like that itself, so this only checks the CSS
// people paste in by hand.

const REMOTE = [
    /@import\b[^;]*/gi,
    /url\(\s*["']?\s*((?:https?:)?\/\/[^"')\s]+)/gi,
    /image-set\(\s*["']\s*((?:https?:)?\/\/[^"'\s]+)/gi
];

/** the websites a piece of CSS would load things from, e.g. ["example.com"] */
export function remoteHosts(css: string): string[] {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const hosts = new Set<string>();
    for (const pattern of REMOTE) {
        for (const match of plain.matchAll(pattern)) {
            const link = match[1] ?? match[0];
            const host = /\/\/([^/"'\s)]+)/.exec(link)?.[1];
            hosts.add(host ? host.toLowerCase() : "an @import");
        }
    }
    return [...hosts];
}
