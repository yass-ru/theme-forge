import { copyFileSync, createReadStream, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The video converter's engine (ffmpeg-core, about 32 MB) is served from this site's own
// ffmpeg/ folder, so converting a video never depends on another website.
const CORE_DIR = fileURLToPath(new URL("./node_modules/@ffmpeg/core/dist/esm", import.meta.url));
const CORE_FILES = { "ffmpeg-core.js": "text/javascript", "ffmpeg-core.wasm": "application/wasm" } as const;

function ffmpegCore(): Plugin {
    let outDir = "dist";
    return {
        name: "theme-forge:ffmpeg-core",
        configResolved(config) {
            outDir = config.build.outDir;
        },
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const name = req.url?.split("?")[0].match(/\/ffmpeg\/([\w.-]+)$/)?.[1] as keyof typeof CORE_FILES | undefined;
                if (!name || !(name in CORE_FILES)) return next();
                res.setHeader("Content-Type", CORE_FILES[name]);
                createReadStream(join(CORE_DIR, name)).pipe(res);
            });
        },
        closeBundle() {
            mkdirSync(join(outDir, "ffmpeg"), { recursive: true });
            for (const name of Object.keys(CORE_FILES)) copyFileSync(join(CORE_DIR, name), join(outDir, "ffmpeg", name));
        }
    };
}

// base "./" so the built site works from any folder, including GitHub Pages
export default defineConfig({
    base: "./",
    plugins: [react(), ffmpegCore()],
    // ffmpeg.wasm ships its own worker and must not be pre-bundled
    optimizeDeps: { exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/util"] },
    server: { port: 5173, strictPort: true }
});
