"""Verify the Android and web payloads match before publishing the site ZIP."""
import hashlib
import json
import tempfile
import zipfile
from pathlib import Path
from xml.etree.ElementTree import parse

root = Path(__file__).resolve().parents[1]
public = root / "dist"
release = root / "release"
apk = release / "Cripcrop.apk"
site = release / "Cripcrop.zip"
manifest = parse(root / "android/AndroidManifest.xml").getroot()
version = json.loads((root / "package.json").read_text())["version"]
if manifest.get("{http://schemas.android.com/apk/res/android}versionName") != version:
    raise ValueError("Android and web versions differ")
if (public / apk.name).read_bytes() != apk.read_bytes():
    raise ValueError("Rebuild the APK after the web build")

worker = (public / "sw.js").read_text()
files = {p.relative_to(public).as_posix(): p for p in public.rglob("*") if p.is_file()}
web_only = {apk.name, "sw.js", "cripcrop-garden.jpg"}
if not web_only.union({"index.html", "app.webmanifest", "192.png", "512.png"}) <= files.keys():
    raise ValueError("Missing production files")
with zipfile.ZipFile(apk) as package:
    bundled = {name[7:] for name in package.namelist() if name.startswith("assets/")}
    if bundled != files.keys() - web_only:
        raise ValueError("The APK was built for a different site")
    for name, path in files.items():
        if (json.dumps("./" + name) in worker) != (name in bundled):
            raise ValueError(f"Check the service worker cache list for {name}")
        if name in bundled and package.read("assets/" + name) != path.read_bytes():
            raise ValueError(f"APK content differs for {name}")

with tempfile.TemporaryDirectory(dir=release) as tmp:
    artifact = Path(tmp) / site.name
    with zipfile.ZipFile(artifact, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in sorted(files):
            archive.write(files[name], name)
    with zipfile.ZipFile(artifact) as archive:
        if archive.testzip() or set(archive.namelist()) != files.keys():
            raise ValueError("Incomplete archive")
    artifact.replace(site)

print(f"Cripcrop {version} verified {len(files)} site files, {len(bundled)} in the app")
for path in (apk, site):
    print(hashlib.sha256(path.read_bytes()).hexdigest(), path.name)
