"""Makes the small pictures and the label art of the cartridges.

Run it from the portfolio folder after adding pictures to projects.js:
    python console/make_art.py
Needs Node, Pillow and numpy (pip install pillow numpy). Videos also need ffmpeg.
Work that is already done is skipped; add --art to redo every label.

A project without a recipe below still gets a label: its first picture.
"""
import hashlib, io, json, os, re, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(ROOT, "console")
W, H = 1200, 900  # label art

LIST = """const w={};new Function('window',require('fs').readFileSync('projects.js','utf8'))(w);
console.log(JSON.stringify(w.PROJECTS.map((p,i)=>[p.id||'p'+i,[...new Set([p.hero,...(p.gallery||[]),p.media].map(g=>g&&(g.src||g)).filter(Boolean))]])))"""


# ------------------------------ ways to print ------------------------------
def crop(im, x=0.5, y=0.5, zoom=1.0, size=(W, H)):
    """Fill the label, centred on x, y (0 to 1)."""
    r = size[0] / size[1]
    w = min(im.width, im.height * r) / zoom
    h = w / r
    l = min(max(im.width * x - w / 2, 0), im.width - w)
    t = min(max(im.height * y - h / 2, 0), im.height - h)
    return im.resize(size, Image.LANCZOS, (max(l, 0), max(t, 0), min(l + w, im.width), min(t + h, im.height)))


def screen(im, cell=9, angle=45, lines=False, light=True, cut=2, gamma=1.0):
    """Turn a photo into one ink. The result is a mask: white is where ink goes."""
    g = ImageOps.autocontrast(im.convert("L"), cutoff=cut)
    v = (np.asarray(g, float) / 255) ** gamma
    if not light:
        v = 1 - v
    k = 2
    v = np.asarray(Image.fromarray((v * 255).astype("uint8")).resize((im.width * k, im.height * k), Image.BICUBIC), float) / 255
    yy, xx = np.mgrid[0:v.shape[0], 0:v.shape[1]] / k
    a = np.deg2rad(angle)
    p, q = (xx * np.cos(a) + yy * np.sin(a)) / cell, (yy * np.cos(a) - xx * np.sin(a)) / cell
    if lines:
        d = np.abs(q % 1 - 0.5) * 2
    else:
        d = (np.cos(p * 2 * np.pi) + np.cos(q * 2 * np.pi)) / 4 + 0.5
        d = 0.5 - np.arcsin(np.clip((0.5 - d) * 2, -1, 1)) / np.pi  # even steps from light to dark
    m = np.clip((v * 1.04 - 0.02 - d) * 7 + 0.5, 0, 1)
    return Image.fromarray((m * 255).astype("uint8")).resize(im.size, Image.LANCZOS)


# --------------------------------- recipes ---------------------------------
# each gets open(n), which loads picture n of the project, and returns the label art
def murakami(open):
    return crop(open(1), 0.5, 0.42)


def evangelion(open):
    return screen(crop(open(3), 0.4, 0.2, 1.05), 11, 20, lines=True, gamma=1.15)


def starwars(open):
    return screen(crop(open(4), 0.5, 0.42, 1.05), 9, 45, gamma=1.1)


def wonsoju(open):
    return screen(crop(open(3), 0.5, 0.3), 9, 45, light=False, gamma=0.9)


def cube(open):
    return crop(open(3), 0.46, 0.5)


def pici(open):
    return crop(open(1).crop((30, 30, 1742, 1170)), 0.5, 0.5)


def chinatang(open):
    return crop(open(0), 0.5, 0.5)


def pirata(open):
    out, w = Image.new("RGB", (W, H)), W // 3
    for k, n in enumerate([1, 0, 4]):
        out.paste(crop(open(n), 0.5, 0.42, 1, (w, H)), (k * w, 0))
    return out


def prayground(open):
    return crop(open(2), 0.4, 0.42)


def nuts(open):
    im = open(0)
    return screen(crop(im.crop((0, int(im.height * 0.225), im.width, int(im.height * 0.62))), 0.5, 0.5, 1.14), 10, 60)


def fire16(open):
    return crop(open(2), 0.5, 0.48, 1.42)


RECIPES = {
    "murakami": murakami, "evangelion": evangelion, "starwars": starwars, "wonsoju": wonsoju,
    "casetify-cube": cube, "pici-truck": pici, "chinatang-ar": chinatang, "pirata": pirata,
    "prayground": prayground, "nuts": nuts, "fire16": fire16,
}


# ---------------------------------- files ----------------------------------
cache = {}


def fetch(url):
    if url in cache:
        return cache[url]
    if re.match("https?:", url):
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        data = urllib.request.urlopen(req, timeout=120).read()
    else:
        with open(os.path.join(ROOT, url), "rb") as f:
            data = f.read()
    if re.search(r"\.(mp4|webm|mov|m4v)$", url, re.I):
        with tempfile.TemporaryDirectory() as d:
            src, png = os.path.join(d, "v.mp4"), os.path.join(d, "f.png")
            with open(src, "wb") as f:
                f.write(data)
            subprocess.run(["ffmpeg", "-v", "error", "-ss", "1", "-i", src, "-frames:v", "1", png])
            im = Image.open(png).convert("RGB")
    else:
        im = Image.open(io.BytesIO(data)).convert("RGB")
    cache[url] = im
    return im


def main():
    projects = json.loads(subprocess.check_output(["node", "-e", LIST], cwd=ROOT, text=True, encoding="utf-8"))
    for d in ("pics", "art"):
        os.makedirs(os.path.join(HERE, d), exist_ok=True)
    index, done = os.path.join(HERE, "pics.js"), {}
    if os.path.exists(index):
        with open(index, encoding="utf-8") as f:
            done = json.loads(re.search(r"PICS = (\{.*?\});", f.read(), re.S).group(1))

    def preview(url):
        if url in done and os.path.exists(os.path.join(HERE, "pics", done[url][0])):
            return done[url]
        try:
            im = fetch(url).copy()
            ratio = round(im.width / im.height, 4)
            im.thumbnail((640, 640), Image.LANCZOS)
            name = hashlib.md5(url.encode()).hexdigest()[:10] + ".webp"
            im.save(os.path.join(HERE, "pics", name), quality=74, method=6)
            return [name, ratio]
        except Exception as e:
            print("skipped", url, e)

    urls = [u for _, items in projects for u in items]
    with ThreadPoolExecutor(8) as pool:
        table = {u: r for u, r in zip(urls, pool.map(preview, urls)) if r}

    art = []
    for pid, items in projects:
        still = [u for u in items if not re.search(r"\.(mp4|webm|mov|m4v)$", u, re.I)] or items
        path = os.path.join(HERE, "art", pid + ".webp")
        try:
            if "--art" in sys.argv or not os.path.exists(path):
                RECIPES.get(pid, lambda o: crop(fetch(still[0])))(lambda n: fetch(items[n])).save(path, quality=84, method=6)
            art.append(pid)
        except Exception as e:
            print("no label art for", pid, e)

    with open(index, "w", encoding="utf-8") as f:
        f.write("/* Made by make_art.py. PICS: picture -> [small file, width / height] */\nexport const PICS = "
                + json.dumps(table, indent=0) + ";\nexport const ART = " + json.dumps(art) + ";\n")
    print(len(table), "of", len(set(urls)), "pictures,", len(art), "labels")


main()
