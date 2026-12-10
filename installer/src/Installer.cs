// What the installer actually does, with no window attached:
// find Discord, put the Vencord + ThemeEngine files in place, and point Discord at them.
//
// How Discord gets patched (the same way Vencord's own installer does it):
//   resources\app.asar   -> renamed to _app.asar (Discord itself, untouched)
//   resources\app.asar   <- a tiny new archive whose only job is require("...\ThemeForge\vencord\patcher.js")
// Vencord's patcher then loads _app.asar, and also makes sure Discord's own updates stay patched.
// Your themes and settings live in %APPDATA%\Vencord and are never touched.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32;

namespace ThemeForge
{
    public enum PatchState
    {
        /// <summary>plain Discord</summary>
        Clean,
        /// <summary>Theme Forge is installed</summary>
        Ours,
        /// <summary>patched by something else: official Vencord, a developer build, ...</summary>
        OtherMod,
        /// <summary>no app folder we can work with</summary>
        Broken
    }

    public class DiscordInstall
    {
        public string Name;
        public string Root;
        public string ProcessName;
        public string ExeName;
        public PatchState State;
        /// <summary>where the current patch points, if patched</summary>
        public string PatchTarget;

        public IEnumerable<string> AppDirs()
        {
            if (!Directory.Exists(Root)) return new string[0];
            return Directory.GetDirectories(Root, "app-*")
                .Where(d => File.Exists(Path.Combine(d, "resources", "app.asar")) || File.Exists(Path.Combine(d, "resources", "_app.asar")))
                .OrderBy(d => ParseVersion(Path.GetFileName(d)))
                .ToList();
        }

        public string LatestAppDir()
        {
            return AppDirs().LastOrDefault();
        }

        static Version ParseVersion(string dir)
        {
            Version v;
            return Version.TryParse(dir.Substring(4), out v) ? v : new Version(0, 0);
        }
    }

    public class Installer
    {
        /// <summary>%LOCALAPPDATA%\ThemeForge</summary>
        public string Home;
        public string VencordDir { get { return Path.Combine(Home, "vencord"); } }
        public string BackupDir { get { return Path.Combine(Home, "backup"); } }
        public string PatcherPath { get { return Path.Combine(VencordDir, "patcher.js"); } }

        /// <summary>for testing against a pretend Discord folder</summary>
        public string RootOverride;
        public bool KillProcesses = true;
        public bool Register = true;
        public Action<string> Log = delegate { };

        public Installer()
        {
            Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ThemeForge");
        }

        // ---------- finding Discord ----------

        public List<DiscordInstall> FindDiscord()
        {
            var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var list = new List<DiscordInstall>();
            if (RootOverride != null)
            {
                list.Add(new DiscordInstall { Name = "Discord (test)", Root = RootOverride, ProcessName = "DiscordTestNeverRunning", ExeName = "Discord.exe" });
            }
            else
            {
                list.Add(new DiscordInstall { Name = "Discord", Root = Path.Combine(local, "Discord"), ProcessName = "Discord", ExeName = "Discord.exe" });
                list.Add(new DiscordInstall { Name = "Discord PTB", Root = Path.Combine(local, "DiscordPTB"), ProcessName = "DiscordPTB", ExeName = "DiscordPTB.exe" });
                list.Add(new DiscordInstall { Name = "Discord Canary", Root = Path.Combine(local, "DiscordCanary"), ProcessName = "DiscordCanary", ExeName = "DiscordCanary.exe" });
            }
            var found = list.Where(d => d.LatestAppDir() != null).ToList();
            foreach (var d in found) ReadState(d);
            return found;
        }

        public void ReadState(DiscordInstall d)
        {
            var app = d.LatestAppDir();
            if (app == null) { d.State = PatchState.Broken; return; }
            var res = Path.Combine(app, "resources");
            var stub = Path.Combine(res, "app.asar");
            var original = Path.Combine(res, "_app.asar");
            if (!File.Exists(original))
            {
                d.State = File.Exists(stub) ? PatchState.Clean : PatchState.Broken;
                d.PatchTarget = null;
                return;
            }
            d.PatchTarget = File.Exists(stub) ? ReadStubTarget(File.ReadAllBytes(stub)) : null;
            if (d.PatchTarget == null) d.State = PatchState.OtherMod;
            else d.State = SamePath(d.PatchTarget, PatcherPath) ? PatchState.Ours : PatchState.OtherMod;
        }

        static bool SamePath(string a, string b)
        {
            try { return string.Equals(Path.GetFullPath(a), Path.GetFullPath(b), StringComparison.OrdinalIgnoreCase); }
            catch { return false; }
        }

        // ---------- the stub archive ----------

        /// <summary>
        /// An asar archive is: a size header, a JSON list of files, then the files' bytes back to back.
        /// Ours holds index.js (one require) and package.json.
        /// </summary>
        public static byte[] MakeStub(string patcherPath)
        {
            var escaped = patcherPath.Replace("\\", "\\\\").Replace("\"", "\\\"");
            var index = Encoding.UTF8.GetBytes("require(\"" + escaped + "\")");
            var package = Encoding.UTF8.GetBytes("{\n\t\"name\": \"discord\",\n\t\"main\": \"index.js\"\n}");
            var json = Encoding.UTF8.GetBytes(
                "{\"files\":{\"index.js\":{\"size\":" + index.Length + ",\"offset\":\"0\"}," +
                "\"package.json\":{\"size\":" + package.Length + ",\"offset\":\"" + index.Length + "\"}}}");
            var padded = (json.Length + 3) / 4 * 4;
            using (var ms = new MemoryStream())
            using (var w = new BinaryWriter(ms))
            {
                w.Write((uint)4);
                w.Write((uint)(padded + 8));
                w.Write((uint)(padded + 4));
                w.Write((uint)json.Length);
                w.Write(json);
                for (var i = json.Length; i < padded; i++) w.Write((byte)0);
                w.Write(index);
                w.Write(package);
                return ms.ToArray();
            }
        }

        /// <summary>The path a stub's index.js requires, or null if it isn't a stub we understand.</summary>
        public static string ReadStubTarget(byte[] stub)
        {
            if (stub.Length > 64 * 1024) return null; // a real Discord archive, not a stub
            var text = Encoding.UTF8.GetString(stub);
            var m = Regex.Match(text, "require\\(\"((?:[^\"\\\\]|\\\\.)+)\"\\)");
            if (!m.Success) return null;
            return Regex.Unescape(m.Groups[1].Value);
        }

        // ---------- install ----------

        public void Install(List<DiscordInstall> targets, Action<int, string> progress)
        {
            if (targets.Count == 0) throw new InvalidOperationException("Discord isn't installed on this PC.");

            progress(0, "Closing Discord");
            var wasRunning = CloseDiscord(targets);

            progress(1, "Copying files");
            ExtractPayload();

            progress(2, "Connecting to Discord");
            foreach (var d in targets) PatchInstall(d);
            if (Register) RegisterUninstaller();

            progress(3, "Starting Discord");
            foreach (var d in wasRunning) StartDiscord(d);
            foreach (var d in targets) ReadState(d);
        }

        void ExtractPayload()
        {
            Directory.CreateDirectory(VencordDir);
            // compare in one spelling: Windows may write the same folder as C:\Users\LONGNA~1 or in full
            var baseDir = Path.GetFullPath(VencordDir).TrimEnd('\\') + "\\";
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
            {
                if (stream == null) throw new InvalidOperationException("This installer is damaged (the Vencord files are missing). Please download it again.");
                using (var zip = new ZipArchive(stream, ZipArchiveMode.Read))
                {
                    foreach (var entry in zip.Entries)
                    {
                        if (string.IsNullOrEmpty(entry.Name)) continue;
                        var dest = Path.GetFullPath(Path.Combine(VencordDir, entry.FullName));
                        if (!dest.StartsWith(baseDir, StringComparison.OrdinalIgnoreCase)) continue;
                        Directory.CreateDirectory(Path.GetDirectoryName(dest));
                        // write next to it first, then swap, so a half-copied file never gets loaded
                        var temp = dest + ".new";
                        entry.ExtractToFile(temp, true);
                        if (File.Exists(dest)) File.Delete(dest);
                        File.Move(temp, dest);
                    }
                }
            }
            // never point Discord at files that aren't there: it wouldn't start
            foreach (var needed in new[] { "patcher.js", "preload.js", "renderer.js" })
                if (!File.Exists(Path.Combine(VencordDir, needed)))
                    throw new InvalidOperationException("Couldn't copy the Vencord files (" + needed + " is missing). Discord wasn't changed.");
            Log("files in " + VencordDir + ": " + string.Join(", ", Directory.GetFiles(VencordDir).Select(Path.GetFileName)));
        }

        void PatchInstall(DiscordInstall d)
        {
            var stub = MakeStub(PatcherPath);
            foreach (var app in d.AppDirs())
            {
                var res = Path.Combine(app, "resources");
                var current = Path.Combine(res, "app.asar");
                var original = Path.Combine(res, "_app.asar");

                // a very old way of modding Discord: an "app" folder wins over app.asar, so move it aside
                var folder = Path.Combine(res, "app");
                if (Directory.Exists(folder))
                {
                    var aside = Path.Combine(res, "app.before-themeforge");
                    if (Directory.Exists(aside)) Directory.Delete(aside, true);
                    Directory.Move(folder, aside);
                }

                if (!File.Exists(original))
                {
                    if (!File.Exists(current)) { Log("skipped " + app + ": no app.asar"); continue; }
                    File.Move(current, original);
                }
                else if (File.Exists(current))
                {
                    // patched by something else (official Vencord, a developer build): keep its pointer,
                    // so uninstalling Theme Forge puts that back instead of leaving plain Discord
                    var target = ReadStubTarget(File.ReadAllBytes(current));
                    if (target != null && !SamePath(target, PatcherPath))
                    {
                        Directory.CreateDirectory(BackupDir);
                        var backup = Path.Combine(BackupDir, d.ProcessName + ".app.asar");
                        if (!File.Exists(backup)) File.Copy(current, backup);
                    }
                }
                File.WriteAllBytes(current, stub);
                Log("patched " + app);
            }
        }

        // ---------- uninstall ----------

        public void Uninstall(List<DiscordInstall> targets, Action<int, string> progress)
        {
            progress(0, "Closing Discord");
            var wasRunning = CloseDiscord(targets);

            progress(1, "Giving Discord back its own files");
            foreach (var d in targets) UnpatchInstall(d);

            progress(2, "Removing Theme Forge's files");
            // only if no Discord on this PC still uses them
            var remaining = RootOverride == null ? FindDiscord() : targets;
            foreach (var d in remaining) ReadState(d);
            if (!remaining.Any(d => d.State == PatchState.Ours))
            {
                TryDelete(VencordDir);
                TryDelete(BackupDir);
                if (Register) Unregister();
            }

            progress(3, "Starting Discord");
            foreach (var d in wasRunning) StartDiscord(d);
            foreach (var d in targets) ReadState(d);
        }

        void UnpatchInstall(DiscordInstall d)
        {
            var backup = Path.Combine(BackupDir, d.ProcessName + ".app.asar");
            byte[] previous = null;
            if (File.Exists(backup))
            {
                var bytes = File.ReadAllBytes(backup);
                var target = ReadStubTarget(bytes);
                // put back whatever was there before, if it still exists
                if (target != null && File.Exists(target)) previous = bytes;
            }
            foreach (var app in d.AppDirs())
            {
                var res = Path.Combine(app, "resources");
                var current = Path.Combine(res, "app.asar");
                var original = Path.Combine(res, "_app.asar");
                if (!File.Exists(original)) continue;
                var target = File.Exists(current) ? ReadStubTarget(File.ReadAllBytes(current)) : null;
                if (target != null && !SamePath(target, PatcherPath)) continue; // not ours, leave it alone
                if (previous != null)
                {
                    File.WriteAllBytes(current, previous);
                    Log("restored the previous mod in " + app);
                }
                else
                {
                    if (File.Exists(current)) File.Delete(current);
                    File.Move(original, current);
                    Log("restored plain Discord in " + app);
                }
                var aside = Path.Combine(res, "app.before-themeforge");
                if (Directory.Exists(aside) && !Directory.Exists(Path.Combine(res, "app"))) Directory.Move(aside, Path.Combine(res, "app"));
            }
        }

        void TryDelete(string dir)
        {
            try { if (Directory.Exists(dir)) Directory.Delete(dir, true); }
            catch (Exception e) { Log("couldn't remove " + dir + ": " + e.Message); }
        }

        // ---------- Discord's process ----------

        List<DiscordInstall> CloseDiscord(List<DiscordInstall> targets)
        {
            var wasRunning = new List<DiscordInstall>();
            if (!KillProcesses) return wasRunning;
            foreach (var d in targets)
            {
                var procs = Process.GetProcessesByName(d.ProcessName);
                if (procs.Length == 0) continue;
                wasRunning.Add(d);
                foreach (var p in procs)
                {
                    try { p.Kill(); } catch { /* already gone */ }
                }
                foreach (var p in procs)
                {
                    try { p.WaitForExit(8000); } catch { }
                }
            }
            // Windows lets go of the files a moment after the process ends
            if (wasRunning.Count > 0) Thread.Sleep(1200);
            return wasRunning;
        }

        public static bool IsRunning(DiscordInstall d)
        {
            return Process.GetProcessesByName(d.ProcessName).Length > 0;
        }

        public void StartDiscord(DiscordInstall d)
        {
            var update = Path.Combine(d.Root, "Update.exe");
            try
            {
                if (File.Exists(update))
                    Process.Start(new ProcessStartInfo(update, "--processStart " + d.ExeName) { UseShellExecute = false, CreateNoWindow = true });
                else
                {
                    var exe = Path.Combine(d.LatestAppDir() ?? d.Root, d.ExeName);
                    if (File.Exists(exe)) Process.Start(exe);
                }
            }
            catch (Exception e) { Log("couldn't start " + d.Name + ": " + e.Message); }
        }

        // ---------- Apps & features ----------

        const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\ThemeForge";

        void RegisterUninstaller()
        {
            try
            {
                Directory.CreateDirectory(Home);
                var self = Assembly.GetExecutingAssembly().Location;
                var kept = Path.Combine(Home, "ThemeForgeInstaller.exe");
                if (!SamePath(self, kept)) File.Copy(self, kept, true);
                using (var key = Registry.CurrentUser.CreateSubKey(UninstallKey))
                {
                    key.SetValue("DisplayName", "Theme Forge (ThemeEngine for Discord)");
                    key.SetValue("DisplayVersion", Program.Version);
                    key.SetValue("Publisher", "Theme Forge");
                    key.SetValue("DisplayIcon", kept);
                    key.SetValue("InstallLocation", Home);
                    key.SetValue("UninstallString", "\"" + kept + "\" --uninstall");
                    key.SetValue("ModifyPath", "\"" + kept + "\"");
                    key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                    key.SetValue("EstimatedSize", 1200, RegistryValueKind.DWord);
                }
            }
            catch (Exception e) { Log("couldn't add to Apps & features: " + e.Message); }
        }

        void Unregister()
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false); } catch { }
            // the kept copy of this installer can't delete itself while it runs; Windows removes it a moment later
            var kept = Path.Combine(Home, "ThemeForgeInstaller.exe");
            if (File.Exists(kept))
            {
                try
                {
                    // keeps trying for about a minute, until this window is closed and the folder can go
                    Process.Start(new ProcessStartInfo("cmd.exe", "/c for /l %i in (1,1,30) do (rmdir /s /q \"" + Home + "\" 2>nul & if not exist \"" + Home + "\" exit & ping -n 3 127.0.0.1 >nul)")
                    { CreateNoWindow = true, UseShellExecute = false, WindowStyle = ProcessWindowStyle.Hidden });
                }
                catch { }
            }
            else TryDelete(Home);
        }

        public static string ThemesFolder()
        {
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Vencord", "themes");
        }
    }
}
