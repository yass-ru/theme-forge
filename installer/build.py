"""Builds ThemeForgeInstaller.exe: one file, nothing else needed on the PC.

Needs: Windows' own .NET Framework 4 compiler (always there on Windows 10/11), Python with Pillow.
The Vencord files in payload/ come from:  pnpm build --standalone --disable-updater  (in the Vencord folder).

    python build.py
"""
import os
import shutil
import subprocess
import sys
import zipfile

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "dist")
WORK = os.path.join(HERE, "build")
FW = r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
NEEDED = ["patcher.js", "preload.js", "renderer.js", "renderer.css"]


def icon(path):
    """The Theme Forge mark: a purple-pink-orange rounded square with a T."""
    size = 256
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    grad = Image.new("RGBA", (size, size))
    stops = [(0, (124, 92, 255)), (0.55, (255, 92, 168)), (1, (255, 179, 71))]
    px = grad.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            for (a, ca), (b, cb) in zip(stops, stops[1:]):
                if a <= t <= b:
                    k = (t - a) / (b - a)
                    px[x, y] = tuple(round(ca[i] + (cb[i] - ca[i]) * k) for i in range(3)) + (255,)
                    break
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([8, 8, size - 9, size - 9], radius=62, fill=255)
    img.paste(grad, (0, 0), mask)
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 150)
    except OSError:  # some build machines have no Segoe UI
        font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 150)
    box = draw.textbbox((0, 0), "T", font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    draw.text(((size - w) / 2 - box[0], (size - h) / 2 - box[1] - 4), "T", font=font, fill="white")
    img.save(path, sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])


MANIFEST = """<?xml version="1.0" encoding="utf-8"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1">
  <assemblyIdentity version="1.0.0.0" name="ThemeForge.Installer"/>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v2">
    <security>
      <requestedPrivileges xmlns="urn:schemas-microsoft-com:asm.v3">
        <!-- Discord lives in the user's own folder, so no admin prompt is needed -->
        <requestedExecutionLevel level="asInvoker" uiAccess="false"/>
      </requestedPrivileges>
    </security>
  </trustInfo>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application>
      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/>
    </application>
  </compatibility>
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
    </windowsSettings>
  </application>
</assembly>
"""


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(WORK, exist_ok=True)
    payload = os.path.join(HERE, "payload")
    missing = [f for f in NEEDED if not os.path.isfile(os.path.join(payload, f))]
    if missing:
        sys.exit("payload/ is missing " + ", ".join(missing))

    ico = os.path.join(WORK, "icon.ico")
    icon(ico)
    manifest = os.path.join(WORK, "app.manifest")
    with open(manifest, "w", encoding="utf-8") as f:
        f.write(MANIFEST)
    zpath = os.path.join(WORK, "payload.zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in sorted(os.listdir(payload)):
            if name == "README.md":  # build notes for people, not something to install
                continue
            z.write(os.path.join(payload, name), name)

    exe = os.path.join(OUT, "ThemeForgeInstaller.exe")
    wpf = os.path.join(FW, "WPF")
    refs = [
        "System.dll", "System.Core.dll", "System.Xaml.dll", "System.Drawing.dll",
        "System.IO.Compression.dll", "System.IO.Compression.FileSystem.dll",
        os.path.join(wpf, "PresentationFramework.dll"), os.path.join(wpf, "PresentationCore.dll"), os.path.join(wpf, "WindowsBase.dll"),
    ]
    cmd = [os.path.join(FW, "csc.exe"), "/nologo", "/target:winexe", "/platform:anycpu", "/optimize+", "/codepage:65001",
           "/out:" + exe, "/win32icon:" + ico, "/win32manifest:" + manifest,
           "/resource:" + zpath + ",payload.zip"]
    cmd += ["/r:" + r for r in refs]
    cmd += [os.path.join(HERE, "src", "Program.cs"), os.path.join(HERE, "src", "Installer.cs")]
    result = subprocess.run(cmd, capture_output=True, text=True)
    out = (result.stdout + result.stderr).strip()
    # the old compiler always prints a note about newer C# versions; only show real problems
    lines = [l for l in out.splitlines() if "only supports language versions up to C# 5" not in l and "go.microsoft.com/fwlink/?LinkID=533240" not in l and l.strip()]
    if lines:
        print("\n".join(lines))
    if result.returncode != 0:
        sys.exit("build failed")
    print("built", exe, round(os.path.getsize(exe) / 1024), "KB")
    # the Theme Forge site offers it for download from its Installer page
    public = os.path.join(HERE, "..", "public")
    if os.path.isdir(public):
        shutil.copyfile(exe, os.path.join(public, "ThemeForgeInstaller.exe"))
        print("copied to public/ for the Installer page")


if __name__ == "__main__":
    main()
