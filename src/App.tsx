import { useEffect, useState } from "react";
import { Editor } from "./editor/Editor";
import { Home } from "./pages/Home";
import { InstallPage } from "./pages/Install";
import { GallerySoon } from "./pages/Soon";
import { newId, saveDraft } from "./storage/db";
import { DEFAULT_SETTINGS } from "./theme/settings";

// StrictMode runs effects twice while developing; this keeps it to one new theme
let creating = false;

function useHash() {
    const [hash, setHash] = useState(location.hash || "#/");
    useEffect(() => {
        const on = () => setHash(location.hash || "#/");
        window.addEventListener("hashchange", on);
        return () => window.removeEventListener("hashchange", on);
    }, []);
    return hash;
}

function TopBar({ path }: { path: string }) {
    const link = (href: string, label: string) => <a href={href} className={path === href ? "active" : ""}>{label}</a>;
    return (
        <header className="topbar">
            <a className="brand" href="#/"><img src="./favicon.svg" alt="" />Theme Forge</a>
            <nav className="nav">
                {link("#/", "Home")}
                {link("#/gallery", "Gallery")}
                {link("#/install", "Installer")}
            </nav>
            <div className="spacer" />
            <a className="btn btn-primary btn-sm" href="#/create">Create</a>
        </header>
    );
}

export function App() {
    const hash = useHash();

    // "#/create" makes a fresh blank theme and opens it
    useEffect(() => {
        if (hash !== "#/create" || creating) return;
        creating = true;
        const id = newId();
        void saveDraft({ id, updatedAt: Date.now(), settings: structuredClone(DEFAULT_SETTINGS) }).then(() => {
            creating = false;
            location.replace(`#/edit/${id}`);
        });
    }, [hash]);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [hash]);

    const edit = hash.match(/^#\/edit\/([\w-]+)/);
    if (edit) return <Editor draftId={edit[1]} />;
    if (hash === "#/create") return null;

    return (
        <>
            <TopBar path={hash} />
            {hash === "#/gallery" ? <GallerySoon /> : hash === "#/install" ? <InstallPage /> : <Home />}
        </>
    );
}
