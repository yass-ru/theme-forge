# payload/

The Vencord files the installer carries. They are not kept in the repository: GitHub Actions
builds them fresh for every release (see `.github/workflows/release.yml`).

To build the installer on your own PC:

1. Clone Vencord and check out the commit in `vencord-plugin/VENCORD_COMMIT`.
2. Copy `vencord-plugin/themeEngine` into Vencord's `src/userplugins/`.
3. In the Vencord folder: `pnpm install --frozen-lockfile`, then `pnpm build --standalone --disable-updater`.
4. Copy `patcher.js`, `preload.js`, `renderer.js`, `renderer.css` and the `*.LEGAL.txt` files from Vencord's `dist/` into this folder.
5. Run `python installer/build.py` (needs Python with Pillow).
