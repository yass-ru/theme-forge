# ThemeEngine

The Vencord plugin that brings Theme Forge themes to life: cursor trail and sparkles, 3D tilt,
a light that follows the mouse, typing and notification sounds, and mention / new-message effects.

Themes switch its features on with CSS variables such as `--te-trail`, `--te-depth` and
`--te-sound-typing`. Without the plugin those lines are simply ignored.

## Adding it to your own Vencord build

ThemeEngine is a user plugin, so it needs Vencord built from source
([Vencord's guide](https://docs.vencord.dev/installing/custom-plugins/)).

1. Copy the `themeEngine` folder into Vencord's `src/userplugins/`.
2. Build Vencord (`pnpm build`) and inject it as usual.
3. Turn on **ThemeEngine** in Settings → Vencord → Plugins.

It's built and tested against the Vencord commit in [`VENCORD_COMMIT`](VENCORD_COMMIT).
Newer Vencord versions usually work too.

## Licence

GPL-3.0-or-later, like Vencord.
