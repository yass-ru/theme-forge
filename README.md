# Theme Forge

Build your own Discord themes for [Vencord](https://vencord.dev), right in your browser. Pick a
background (picture, gradient or video), colours, glass panels, weather, a cursor, motion and
typing sounds, and watch a live Discord preview change as you go. Then download one zip and drop
it into Vencord.

**[Open Theme Forge](https://yass-ru.github.io/theme-forge/)** · **[Download the installer](https://github.com/yass-ru/theme-forge/releases/latest)**

![Theme Forge editor](docs/editor.png)

> [!WARNING]
> Theme Forge is an unofficial fan project. It is not made by, affiliated with or endorsed by
> Discord or Vencord. Client mods like Vencord are against Discord's Terms of Service. Bans for
> themes are very rare, but you use them at your own risk.

## What's inside

| Part | What it does |
| --- | --- |
| **The editor** (`src/`) | A website that runs entirely in your browser. Nothing is uploaded: drafts, pictures and sounds stay in your browser's own storage. Your choices become one `.theme.css` file. |
| **ThemeEngine** (`vencord-plugin/`) | A Vencord plugin that adds what CSS alone can't: the cursor trail and sparkles, 3D tilt, the light that follows your mouse, typing and notification sounds, mention and new-message effects. |
| **The installer** (`installer/`) | A small Windows app that puts Vencord with ThemeEngine into Discord, repairs it after Discord updates, and removes it again cleanly. |

Themes are plain CSS, so they also work in Vencord without ThemeEngine: you just don't get the extras.

## Using it

1. **Get ThemeEngine.** Download `ThemeForgeInstaller.exe` from the
   [latest release](https://github.com/yass-ru/theme-forge/releases/latest) and press Install.
   Windows may say it "protected your PC" because the file isn't signed: click
   *More info → Run anyway*. You can check the file against the SHA-256 checksum on the release page.
2. **Make a theme** in Theme Forge and press *Download*.
3. **Unzip it** into your Vencord themes folder (Settings → Vencord → Themes → *Open Themes Folder*)
   and switch the theme on.

Already have Vencord? You can skip the installer and add ThemeEngine to your own build:
see [`vencord-plugin/`](vencord-plugin/).

### What the installer changes

- Copies Vencord and ThemeEngine to `%LOCALAPPDATA%\ThemeForge`.
- Renames Discord's `resources\app.asar` to `_app.asar` (unchanged) and puts a tiny file in its
  place that loads Vencord. If you already had Vencord, its file is backed up first.
- Adds *Theme Forge* to Windows' installed apps list so you can remove it there.
- Never needs admin rights and never touches your themes or settings.
- **Uninstall** puts Discord's files back exactly, and restores your earlier Vencord if you had one.

Vencord's auto-updater is switched off in this build. When a Discord update breaks Vencord, grab
the newest release and press *Reinstall*.

## Building it yourself

The editor needs [Node.js](https://nodejs.org) 22 or newer and [pnpm](https://pnpm.io):

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # static site in dist/
```

The installer is built by GitHub Actions for every release from the code in this repository
(see [`.github/workflows/release.yml`](.github/workflows/release.yml)). To build it on your own
Windows PC, follow [`installer/payload/README.md`](installer/payload/README.md).

## Safety

- The editor has no server and no accounts, and it never loads anything from other websites.
  The video converter (ffmpeg) is part of the site and only downloads when you first convert a video.
- Theme Forge never adds links to other websites into a theme. If you paste CSS that loads files
  from the internet, the editor warns you and the preview blocks it.
- Found a security problem? Please read [SECURITY.md](SECURITY.md) and report it privately.

## Licence

[GPL-3.0-or-later](LICENSE). The installer contains [Vencord](https://github.com/Vendicated/Vencord),
which is also GPL-3.0-or-later. "Discord" is a trademark of Discord Inc.
