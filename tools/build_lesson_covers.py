"""Builds the unified lesson covers: content/media/<lesson id>.webp (1280x720).

    python tools/build_lesson_covers.py             all lessons
    python tools/build_lesson_covers.py sales-l1    only these lessons
    python tools/build_lesson_covers.py --out DIR   draw into DIR, leave the site untouched

Course and lesson names come from data/media.js. A title like "الدرس الأول: عنوان" is split:
the part before the colon goes on its own line. Each course's colour is in
tools/covers/course-colors.json. In data/media.js only the lessons' "poster" is changed.
Needs the same tools as build_covers.py.
"""
import argparse
import base64
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from build_covers import ASSETS, ROOT, TO_WEBP, data_uri, launch, read_text

MEDIA_JS = ROOT / "data" / "media.js"
W, H = 1280, 720
DEFAULT_COLOR = "#9CC8FF"

# The site draws the play button and the lesson name over the middle of the poster and crops
# it to 4:3 in "last watched". So the title is one line at the very top, clear of the button even
# on phones, and everything stays 168px away from the sides.
PAGE = """<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
%(fonts)s
*{box-sizing:border-box;margin:0}
body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;position:relative;color:#fff;font-family:"Plex",sans-serif;
  background:linear-gradient(270deg,rgba(11,35,82,.55),rgba(11,35,82,0) 75%%),url(%(bg)s) center/cover no-repeat}
.bar{position:absolute;inset:0 0 0 auto;width:14px;background:var(--c)}
.logo{position:absolute;left:168px;bottom:34px;height:104px}
.text{position:absolute;right:168px;top:46px;width:944px;display:flex;flex-direction:column;align-items:flex-start}
.course{font-weight:700;font-size:36px;color:var(--c);margin-top:12px}
h1{font-weight:700;line-height:1.22;text-wrap:balance;max-width:100%%}
.no{font-weight:500;font-size:34px;margin-top:2px;opacity:.92}
</style><img class="logo" src="%(logo)s" alt=""><div class="text"><h1></h1><span class="course"></span><span class="no"></span></div>
<b class="bar"></b>"""

DRAW = """async ([course, title, no, color]) => {
  const $ = s => document.querySelector(s), h = $('h1');
  document.body.style.setProperty('--c', color);
  $('.course').textContent = course; h.textContent = title;
  $('.no').textContent = no; $('.no').style.display = no ? '' : 'none';
  await Promise.all([700, 500].map(w => document.fonts.load(w + ' 80px Plex', course + title + no + ' A1')));
  await document.fonts.ready;
  for (const lines of [1, 2])
    for (let fs = 80; fs >= 62; fs -= 2) {
      h.style.fontSize = fs + 'px';
      if (Math.round(h.offsetHeight / (fs * 1.22)) <= lines && h.scrollWidth <= 944) return fs;
    }
  return 0;
}"""

READ = "src => { const w = {}; new Function('window', 'AR', src)(w, w.AR = {}); return w.AR.media.paths; }"


def split_title(title):
    no, sep, rest = title.partition(":")
    if not (sep and no.startswith("الدرس")):
        no, rest = "", title
    # A lone tatweel used as a dash is drawn like a dot by this font.
    return no.strip(), re.sub(r"\s+ـ\s+", "\u00a0– ", rest.strip())


def set_poster(src, lesson_id, rel):
    """Changes only the poster of one lesson."""
    start = src.index(f"id:'{lesson_id}'", src.index("AR.media="))
    end = src.find("{id:'", start)
    end = len(src) if end < 0 else end
    block, n = re.subn(r"poster:'[^']*'", f"poster:'{rel}'", src[start:end])
    if n != 1:
        sys.exit(f"{lesson_id}: poster not found exactly once")
    return src[:start] + block + src[end:]


def main():
    ap = argparse.ArgumentParser(description="Build the lesson covers")
    ap.add_argument("lessons", nargs="*", help="lesson ids, e.g. amazing-l1 (default: all)")
    ap.add_argument("--out", type=Path, help="write the images here and do not touch data/media.js")
    args = ap.parse_args()

    src = read_text(MEDIA_JS)
    colors = json.loads(read_text(ASSETS / "course-colors.json"))
    fonts = "\n".join(re.findall(r'@font-face\{font-family:"Plex"[^}]*\}', read_text(ROOT / "index.html")))
    if not fonts:
        sys.exit("Plex font not found in index.html")
    out = args.out or ROOT / "content" / "media"
    out.mkdir(parents=True, exist_ok=True)

    images = {}
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": W, "height": H})
        lessons = {l["id"]: (p, l) for p in page.evaluate(READ, src) for l in p.get("lessons") or []}
        unknown = [i for i in args.lessons if i not in lessons]
        if unknown:
            sys.exit("Unknown lesson: " + ", ".join(unknown))
        page.set_content(PAGE % {
            "fonts": fonts, "w": W, "h": H,
            "bg": data_uri(ASSETS / "background.webp", "image/webp"),
            "logo": data_uri(ASSETS / "logo.png", "image/png")}, wait_until="load")
        for i in args.lessons or lessons:
            course, lesson = lessons[i]
            no, title = split_title(lesson["title"])
            size = page.evaluate(DRAW, [course["title"], title, no, colors.get(course["id"], DEFAULT_COLOR)])
            if not size:
                sys.exit(f"{i}: the title is too long for the cover")
            png = base64.b64encode(page.screenshot()).decode()
            images[i] = base64.b64decode(page.evaluate(TO_WEBP, "data:image/png;base64," + png).split(",")[1])
            print(f"{i}  title {size}px  {len(images[i]) // 1024} KB")
        browser.close()

    # Nothing is written until every requested cover has been drawn.
    for i, data in images.items():
        (out / f"{i}.webp").write_bytes(data)
        src = set_poster(src, i, f"content/media/{i}.webp")
    if not args.out:
        MEDIA_JS.write_bytes(src.encode("utf-8"))


if __name__ == "__main__":
    main()
