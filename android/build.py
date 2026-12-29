"""Package the Vite build in an offline Android WebView. See android/README.md."""
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

project = Path(__file__).resolve().parents[1]
dist = project / "dist"
env = os.environ
sdk = Path(env.get("ANDROID_HOME", "."))
tools = sdk / "build-tools" / env.get("BUILD_TOOLS_VERSION", "35.0.0")
api = Path(env.get("ANDROID_JAR", sdk / "platforms/android-35/android.jar"))
aapt = env.get("AAPT2", tools / "aapt2")
d8 = ["java","-Xmx512m","-cp",env["D8_JAR"],"com.android.tools.r8.D8"] if "D8_JAR" in env else [tools / "d8"]
sign = ["java","-Xmx256m","-jar",env["APKSIGNER_JAR"]] if "APKSIGNER_JAR" in env else [tools / "apksigner"]
apk = project / "release/Cripcrop.apk"
files = [p for p in dist.rglob("*") if p.is_file() and p.suffix != ".apk" and p.name not in ("sw.js", "cripcrop-garden.jpg")]
assert (dist / "index.html") in files, "Run npm run build first"
assert api.is_file(), "Set ANDROID_HOME or ANDROID_JAR"
keystore = Path(env["CRIPCROP_KEYSTORE"])
password = Path(env["CRIPCROP_PASSWORD_FILE"])
assert keystore.is_file() and password.is_file()
apk.parent.mkdir(exist_ok=True)

def run(*args):
    subprocess.run(args,check=True)

with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    res = work / "res/drawable-nodpi"
    res.mkdir(parents=True)
    shutil.copyfile(dist/"512.png",res/"launcher.png")
    run(aapt,"compile","--dir",work/"res","-o",work/"res.zip")
    unsigned = work / "unsigned.apk"
    run(aapt,"link","-o",unsigned,"-I",api,"--manifest",project/"android/AndroidManifest.xml",work/"res.zip")
    classes = work / "classes"
    classes.mkdir()
    run("javac","--release","8","-classpath",api,"-d",classes,project/"android/MainActivity.java")
    run(*d8,"--min-api","26","--lib",api,"--release","--output",work,*classes.rglob("*.class"))
    # Preserve aapt's aligned resources. Append only compressed entries.
    with zipfile.ZipFile(unsigned,"a",compression=zipfile.ZIP_DEFLATED) as output:
        output.write(work/"classes.dex","classes.dex")
        for file in files:
            output.write(file,"assets/"+file.relative_to(dist).as_posix())
    signed = work/"signed.apk"
    run(*sign,"sign","--ks",keystore,"--ks-pass","file:"+str(password),"--ks-key-alias","cripcrop","--out",signed,unsigned)
    run(*sign,"verify","--verbose","--print-certs",signed)
    with zipfile.ZipFile(signed) as package:
        assert package.testzip() is None
        for file in files:
            assert package.read("assets/"+file.relative_to(dist).as_posix()) == file.read_bytes()
        with signed.open("rb") as stream:
            for item in package.infolist():
                if item.compress_type == zipfile.ZIP_STORED:
                    stream.seek(item.header_offset+26)
                    size = sum(int.from_bytes(stream.read(2),"little") for _ in range(2))
                    assert (stream.tell()+size)%4 == 0, item.filename
    run(aapt,"dump","badging",signed)
    shutil.copyfile(signed,apk)
    shutil.copyfile(signed,dist/apk.name)
