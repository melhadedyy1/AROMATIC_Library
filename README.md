# أكاديمية أروماتك — AROMATIC Academy

Static training site for AROMATIC, served by GitHub Pages at `aromatic-library.com`.
It has three sections: **مكتبة المعرفة** (training-kit library with a built-in PDF reader),
**استوديو التعلّم** (video lessons and podcasts) and **اختبر معلوماتك** (readiness quiz).

The site is edited as a single self-contained HTML file (`أكاديمية أروماتك.html`, ~285 MB with every
PDF, video and podcast inlined). That file is not committed. Instead it is unpacked into the
layout below, so the home page is ~240 KB and each PDF, preview or video is fetched only when opened.

## Layout

```
.
├── index.html                  App shell: core router, base CSS, fonts
├── assets/
│   ├── css/                    Per-section styles (lazy-loaded)
│   └── js/                     Per-section scripts + vendor/pdf.js (lazy-loaded)
├── data/
│   ├── kits.js                 Categories + kits (title, pdf path, cover, sha256)
│   ├── pages.js                Page sizes + offsets into each kit's .pages file
│   ├── media.js                Courses: video lessons and podcast episodes
│   ├── quiz.js                 Readiness quiz
│   └── search.js               Search index
├── content/
│   ├── kits/NN.pdf             One PDF per kit
│   ├── kits/NN.webp            Kit cover, 1200x900 (built by tools/build_covers.py)
│   ├── kits/NN.pages           Pre-rendered WebP page previews (read with HTTP Range)
│   └── media/                  Lesson videos (.mp4), their covers (.webp) and podcasts (.mp3 / .m4a)
├── tools/
│   ├── build_covers.py         Draws the kit covers
│   ├── build_lesson_covers.py  Draws the video lesson covers
│   └── covers/                 Cover background, logo, taglines.json and course-colors.json
└── scripts/
    ├── unbundle.ps1            Unpacks the single-file HTML into this layout
    └── serve.ps1               Local preview server
```

## Publishing an update

1. Export the updated single-file `أكاديمية أروماتك.html`.
2. Unpack it over a clean checkout of this repo:

   ```powershell
   .\scripts\unbundle.ps1 -SourceHtml "C:\path\to\أكاديمية أروماتك.html" -OutDir .
   ```

   The script writes `index.html`, `assets/`, `data/` and `content/`, switches the app from
   embedded mode to hosted mode (files load from the server), and checks every PDF against the
   `sha256` in `data/kits.js`.
3. Review and push:

   ```powershell
   git status
   git add -A
   git commit -m "Update academy: <what changed>"
   git push
   ```

GitHub Pages serves the new version about a minute after the push.

GitHub rejects files over 100 MB. For long videos, use an unlisted YouTube link in
`data/media.js` (`type:'youtube'`) instead of a file.

## Kit covers

Every kit has the same cover: background, logo, the kit's title and one line under it.
The title is `title` in `data/kits.js`, verbatim. The line comes from `tools/covers/taglines.json`.

```powershell
pip install playwright              # once; draws with the installed Chrome or Edge
python tools\build_covers.py        # all kits
python tools\build_covers.py 03 12  # only these kits
```

The script writes `content/kits/NN.webp` and changes only `cover` and `coverRatio` in
`data/kits.js`. Run it after changing a title or a line, after adding a kit, and after
`unbundle.ps1`, which restores the covers stored in the single-file HTML.

## Lesson covers

Video lessons use the same background and logo, with the course name, the lesson title and its number.
The names come from `data/media.js`; each course's colour is in `tools/covers/course-colors.json`.

```powershell
python tools\build_lesson_covers.py           # all lessons
python tools\build_lesson_covers.py sales-l1  # only this lesson
```

The script writes `content/media/<lesson id>.webp` and changes only `poster` in `data/media.js`.
Run it after adding or renaming a lesson, and after `unbundle.ps1`.

## Home page microphone

The podcast card draws its microphone as inline SVG (`MIC` in `assets/js/home-art.js`), made for this site. The bars are listed from the microphone outward and each starts a little later, so the sound appears to leave it. Transform only, and it runs while the card is visible.

## Home page product stage

The library card shows four kits in rotation. The kit in the middle decides which products stand on the stage (`SCENES` in `assets/js/home-art.js`), and the light takes its colour from those products. Only use products that belong to the kit.

- Images: `assets/img/products/*.webp`, transparent cut-outs of AROMATIC's own product photos. Update the width and height in `SCENES` if a file changes.
- Motion: one timeline per turn (5 s, 3.4 s on touch), transform and opacity only. It runs while the card is visible, stops after two rounds, and is still with reduced motion.
- The cards light up one after the other in each turn, and the middle card keeps a halo.
- The reflection, shine and pointer tilt are off on touch screens.

## Home page hand

`assets/img/hand.webp` (and its contact shadow, `hand-shadow.webp`) is cut out from a photo by Thalia Karr on Unsplash,
free for commercial use under the [Unsplash License](https://unsplash.com/license):
https://unsplash.com/photos/person-holding-blue-card-with-white-background-V83aFY738OI. The sleeve is drawn.
The front cover carries a play button and a decorative progress bar (not the learner's progress).
The motion is in `assets/js/home-art.js`: it plays twice, then again on hover (or when scrolled back to on touch screens), and stays still with reduced motion.
Each cycle is one timeline started at once (`CYCLE`, `track()`), and on touch or low-power devices the other home art waits until the hand is done.

## Local preview

The site must be served over HTTP; opening `index.html` directly (`file://`) cannot fetch the kits.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\serve.ps1 -Port 8765
```

Then open http://localhost:8765/.
