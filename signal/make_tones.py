"""Makes the small grey pictures that signal/ turns into dots.

Run it from the portfolio folder after adding pictures to projects.js:
    python signal/make_tones.py
Needs Node, and Pillow (pip install pillow). Videos also need ffmpeg or
opencv-python; without them a video simply plays without dots.
Pictures that are already done are skipped.
"""
import hashlib, io, json, os, re, shutil, subprocess, tempfile, urllib.request
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "signal", "tones")
INDEX = os.path.join(ROOT, "signal", "tones.js")

LIST = """const w={};new Function('window',require('fs').readFileSync('projects.js','utf8'))(w);
const s=new Set();for(const p of w.PROJECTS){for(const g of [p.hero,...(p.gallery||[]),p.media]){const u=g&&(g.src||g);if(u)s.add(u)}}
console.log(JSON.stringify([...s]))"""


def first_frame(data, url):
    with tempfile.TemporaryDirectory() as d:
        src, png = os.path.join(d, "v.mp4"), os.path.join(d, "f.png")
        with open(src, "wb") as f:
            f.write(data)
        if shutil.which("ffmpeg"):
            subprocess.run(["ffmpeg", "-v", "error", "-ss", "1", "-i", src, "-frames:v", "1", png])
        if not os.path.exists(png):
            import cv2
            v = cv2.VideoCapture(src)
            v.set(cv2.CAP_PROP_POS_MSEC, 1000)
            ok, frame = v.read()
            v.release()
            if ok:
                cv2.imwrite(png, frame)
        return Image.open(png).convert("RGB")


def main():
    urls = json.loads(subprocess.check_output(["node", "-e", LIST], cwd=ROOT, text=True, encoding="utf-8"))
    done = {}
    if os.path.exists(INDEX):
        done = json.loads(re.search(r"= (\{.*\});", open(INDEX, encoding="utf-8").read(), re.S).group(1))
    table = {}
    for url in urls:
        if url in done and os.path.exists(os.path.join(OUT, done[url][0])):
            table[url] = done[url]
            continue
        try:
            if re.match("https?:", url):
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                data = urllib.request.urlopen(req, timeout=120).read()
            else:
                data = open(os.path.join(ROOT, url), "rb").read()
            video = re.search(r"\.(mp4|webm|mov|m4v)$", url, re.I)
            im = first_frame(data, url) if video else Image.open(io.BytesIO(data)).convert("RGB")
            ratio = round(im.width / im.height, 4)
            im.thumbnail((360, 360), Image.LANCZOS)
            im = ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=1)
            name = hashlib.md5(url.encode()).hexdigest()[:10] + ".webp"
            im.save(os.path.join(OUT, name), quality=62, method=6)
            table[url] = [name, ratio]
        except Exception as e:
            print("skipped", url, e)
    with open(INDEX, "w", encoding="utf-8") as f:
        f.write("/* Made by make_tones.py: picture -> [tone file, width / height] */\nexport const TONES = " + json.dumps(table, indent=0) + ";\n")
    print(len(table), "of", len(urls), "pictures ready")


main()
