"""Builds the unified kit covers: content/kits/NN.webp (1200x900).

    python tools/build_covers.py            all kits
    python tools/build_covers.py 03 12      only these kits
    python tools/build_covers.py --out DIR  draw into DIR, leave the site untouched

The title is the kit's title in data/kits.js, verbatim. The line under it comes from
tools/covers/taglines.json. In data/kits.js only "cover" and "coverRatio" are changed.
Needs: pip install playwright, and Google Chrome (or Microsoft Edge).
"""
import argparse
import base64
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "tools" / "covers"
KITS_JS = ROOT / "data" / "kits.js"
W, H = 1200, 900          # 4:3, the ratio of the library cards
MIN_TITLE = 84            # 84px here is about 11px on a 160px-wide card

PAGE = """<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
%(fonts)s
*{box-sizing:border-box;margin:0}
body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;position:relative;color:#fff;
  font-family:"Plex",sans-serif;text-align:center;background:#24489a url(%(bg)s) center/auto 102%%}
.logo{position:absolute;top:84px;left:50%%;height:236px;transform:translateX(-50%%)}
.text{position:absolute;top:356px;bottom:64px;left:70px;right:70px;
  display:flex;flex-direction:column;align-items:center;justify-content:center}
h1{font-weight:700;line-height:1.22;text-wrap:balance;max-width:100%%;text-shadow:0 2px 14px rgba(11,35,82,.45)}
p{font-weight:500;line-height:1.4;margin-top:16px;white-space:nowrap;text-shadow:0 2px 10px rgba(11,35,82,.45)}
</style><img class="logo" src="%(logo)s" alt=""><div class="text"><h1></h1><p></p></div>"""

# Largest title that fits: two lines when they can stay large, otherwise three.
FIT = """async ([title, line]) => {
  const h = document.querySelector('h1'), p = document.querySelector('p'), box = document.querySelector('.text');
  h.textContent = title; p.textContent = line; p.dir = 'auto'; p.style.display = line ? '' : 'none';
  await Promise.all([700, 500].map(w => document.fonts.load(w + ' 80px Plex', title + line + ' A1')));
  await document.fonts.ready;
  let ps = line.length <= 16 ? 76 : 58;
  p.style.fontSize = ps + 'px';
  while (p.scrollWidth > box.clientWidth && ps > 40) p.style.fontSize = --ps + 'px';
  const fits = (fs, max) => {
    h.style.fontSize = fs + 'px';
    const lines = Math.round(h.offsetHeight / (fs * 1.22));
    const used = h.offsetHeight + (line ? p.offsetHeight + 16 : 0);
    return lines <= max && h.scrollWidth <= box.clientWidth && used <= box.clientHeight ? lines : 0;
  };
  for (const [from, to, max] of [[128, 104, 2], [112, %d, 3]])
    for (let fs = from; fs >= to; fs -= 2) { const n = fits(fs, max); if (n) return { title: fs, line: ps, lines: n, ok: p.scrollWidth <= box.clientWidth }; }
  return { title: 0, line: ps, lines: 0, ok: false };
}""" % MIN_TITLE

TO_WEBP = """async src => { const i = new Image(); i.src = src; await i.decode();
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
  c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.88); }"""


def data_uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


def read_text(path):
    return path.read_bytes().decode("utf-8")   # keeps line endings as they are


def load_kits(src):
    return json.loads(src[src.index("AR.kits=") + 8:].strip().rstrip(";"))["kits"]


def set_cover(src, kit_id, rel):
    """Changes only cover and coverRatio inside one kit's block."""
    start = src.index(f'"id": "{kit_id}"')
    end = src.find('"id": "kit-', start + 5)
    end = len(src) if end < 0 else end
    block = src[start:end]
    block, a = re.subn(r'"cover": "[^"]*"', f'"cover": "{rel}"', block)
    block, b = re.subn(r'"coverRatio": [\d.]+', f'"coverRatio": {round(W / H, 3)}', block)
    if (a, b) != (1, 1):
        sys.exit(f"{kit_id}: cover/coverRatio not found exactly once")
    return src[:start] + block + src[end:]


def launch(pw):
    for channel in ("chrome", "msedge", None):
        try:
            return pw.chromium.launch(channel=channel) if channel else pw.chromium.launch()
        except Error:
            continue
    sys.exit("No Chrome, Edge or Playwright Chromium found")


def main():
    ap = argparse.ArgumentParser(description="Build the kit covers")
    ap.add_argument("kits", nargs="*", help="kit numbers, e.g. 03 12 (default: all)")
    ap.add_argument("--out", type=Path, help="write the images here and do not touch data/kits.js")
    args = ap.parse_args()

    src = read_text(KITS_JS)
    kits = {k["id"].split("-")[1]: k for k in load_kits(src)}
    wanted = [n.zfill(2) for n in args.kits] or list(kits)
    unknown = [n for n in wanted if n not in kits]
    if unknown:
        sys.exit("Unknown kit: " + ", ".join(unknown))
    lines = json.loads(read_text(ASSETS / "taglines.json"))
    fonts = "\n".join(re.findall(r'@font-face\{font-family:"Plex"[^}]*\}', read_text(ROOT / "index.html")))
    if not fonts:
        sys.exit("Plex font not found in index.html")
    out = args.out or ROOT / "content" / "kits"
    out.mkdir(parents=True, exist_ok=True)

    images = {}
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": W, "height": H})
        page.set_content(PAGE % {
            "fonts": fonts, "w": W, "h": H,
            "bg": data_uri(ASSETS / "background.webp", "image/webp"),
            "logo": data_uri(ASSETS / "logo.png", "image/png")}, wait_until="load")
        for n in wanted:
            fit = page.evaluate(FIT, [kits[n]["title"], lines.get(n, "")])
            if not fit["ok"]:
                sys.exit(f"{n}: the text does not fit; shorten its line in taglines.json")
            png = base64.b64encode(page.screenshot()).decode()
            images[n] = base64.b64decode(page.evaluate(TO_WEBP, "data:image/png;base64," + png).split(",")[1])
            print(f"{n}  title {fit['title']}px x{fit['lines']}  line {fit['line']}px  "
                  f"at 160px: {fit['title'] * 160 / W:.1f}px  {len(images[n]) // 1024} KB")
        browser.close()

    # Nothing is written until every requested cover has been drawn.
    for n, data in images.items():
        (out / f"{n}.webp").write_bytes(data)
        src = set_cover(src, kits[n]["id"], f"content/kits/{n}.webp")
    if not args.out:
        KITS_JS.write_bytes(src.encode("utf-8"))


if __name__ == "__main__":
    main()
