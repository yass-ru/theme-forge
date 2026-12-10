// On GitHub Pages the installer comes from the repository's newest Release, built by GitHub
// from the public code. When testing on your own PC it comes from public/ instead.
const REPO: string | undefined = import.meta.env.VITE_REPO;
const FILE = REPO
    ? `https://github.com/${REPO}/releases/latest/download/ThemeForgeInstaller.exe`
    : `${import.meta.env.BASE_URL}ThemeForgeInstaller.exe`;

const STEPS = [
    { title: "Download", text: "Get the installer below. It's one small file." },
    { title: "Click Install", text: "Open it and press Install. Discord closes for a moment and comes back with ThemeEngine." },
    { title: "Add a theme", text: "Download a theme from Theme Forge, put it in your themes folder and turn it on in Settings → Vencord → Themes." },
];

const FACTS = [
    { q: "What does it install?", a: "Vencord with the ThemeEngine plugin already switched on. That's what gives themes 3D, the cursor trail, typing sounds and moving backgrounds." },
    { q: "Does it need admin rights?", a: "No. Discord lives in your own user folder, so the installer never asks for permission to change your PC." },
    { q: "What about my themes and settings?", a: "They stay where they are. Installing, reinstalling and uninstalling never touch them." },
    { q: "I already use Vencord.", a: "That's fine. Installing swaps it for the Theme Forge version, and uninstalling puts your old setup back." },
    { q: "Discord updated and the theme is gone.", a: "Open the installer and press Reinstall. It takes a few seconds." },
    { q: "How do I remove it?", a: "Open the installer and choose Uninstall, or remove “Theme Forge” in Windows Settings → Apps. Discord goes back to normal." },
];

export function InstallPage() {
    return (
        <main className="install">
            <section className="install-hero">
                <div className="install-icon" aria-hidden>T</div>
                <h1>Theme Forge Installer</h1>
                <p>Sets up Discord so Theme Forge themes get every effect. One click to install, repair or remove.</p>
                <a className="btn btn-primary btn-lg" href={FILE} download>
                    Download for Windows
                </a>
                <small>Windows 10 and 11 · 0.4 MB · Version 1.0.0</small>
            </section>

            <ol className="install-steps">
                {STEPS.map((s, i) => (
                    <li key={s.title}>
                        <span className="install-num">{i + 1}</span>
                        <b>{s.title}</b>
                        <p>{s.text}</p>
                    </li>
                ))}
            </ol>

            <div className="install-note">
                <b>If Windows shows “Windows protected your PC”</b>
                <p>That appears for new apps that aren't signed by a big company yet. Click <em>More info</em>, then <em>Run anyway</em>.</p>
            </div>

            <dl className="install-facts">
                {FACTS.map(f => (
                    <div key={f.q}>
                        <dt>{f.q}</dt>
                        <dd>{f.a}</dd>
                    </div>
                ))}
            </dl>
        </main>
    );
}
