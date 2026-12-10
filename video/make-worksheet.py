"""Makes the worksheet picture the video uploads (video-out/worksheet-photo.jpg).

There is no real photograph of a printed worksheet in the repo, so this prints the app's own sample worksheet
(src/lib/samples.ts, SAMPLE_EN) onto an A4 sheet and "photographs" it: a slightly rotated, slightly tilted sheet on a desk,
a soft shadow, a little sensor noise. It is a render of the sample text, not a real camera shot.
To use a real photo instead, put it at video-out/worksheet-photo.jpg (or pass its path to capture-ui.py) and skip this script.

    python video/make-worksheet.py
"""
import html
import os
import pathlib
import re

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "video-out"
CHROME = os.environ.get("CHROME_PATH", "C:/Users/AzComp/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe")


def sample_questions():
    """Read SAMPLE_EN from src/lib/samples.ts, so the sheet always matches the sample the app offers."""
    src = (ROOT / "src" / "lib" / "samples.ts").read_text(encoding="utf-8")
    block = src.split("export const SAMPLE_EN")[1].split("export const SAMPLE_AZ")[0]
    title = re.search(r'title: "([^"]+)"', block).group(1)
    qs = []
    for m in re.finditer(r'\{ id: ids\[\d\], type: "(\w+)", prompt: "([^"]+)"(?:, choices: \[([^\]]*)\])?', block):
        kind, prompt, choices = m.group(1), m.group(2), m.group(3)
        qs.append((kind, prompt, re.findall(r'"([^"]*)"', choices) if choices else []))
    return title, qs


def sheet_html(title, qs):
    items = []
    for i, (kind, prompt, choices) in enumerate(qs, 1):
        if kind == "choice":
            opts = "".join(f"<span class=o>{'ABCD'[j]})&nbsp;{html.escape(c)}</span>" for j, c in enumerate(choices))
            items.append(f"<li><p>{html.escape(prompt)}</p><div class=opts>{opts}</div></li>")
        else:
            items.append(f"<li><p>{html.escape(prompt)}</p><div class=line>Answer: <i></i></div></li>")
    return f"""<!doctype html><meta charset=utf-8><style>
* {{ box-sizing:border-box; margin:0; padding:0 }}
body {{ width:1240px; height:1754px; background:#fdfdfb; color:#1b1b1b; font-family:'Times New Roman',Times,serif; padding:96px 110px; }}
.top {{ display:flex; justify-content:space-between; font-size:26px; border-bottom:2px solid #1b1b1b; padding-bottom:12px; }}
h1 {{ font-size:50px; margin:40px 0 6px; font-weight:700; }}
.sub {{ font-size:26px; margin-bottom:34px; }}
.who {{ display:flex; gap:60px; font-size:26px; margin-bottom:40px; }}
.who i {{ display:inline-block; border-bottom:1.5px solid #1b1b1b; width:260px; }}
ol {{ padding-left:44px; font-size:30px; }}
li {{ margin-bottom:38px; padding-left:8px; }}
li p {{ margin-bottom:12px; }}
.opts {{ display:flex; gap:44px; font-size:28px; }}
.line {{ font-size:28px; }}
.line i {{ display:inline-block; border-bottom:1.5px solid #1b1b1b; width:300px; }}
</style>
<div class=top><span>Mathematics</span><span>Grade 6</span></div>
<h1>{html.escape(title.split(',')[0])}</h1><div class=sub>Worksheet, 8 questions. Circle one letter or write the answer.</div>
<div class=who><span>Name: <i></i></span><span>Date: <i></i></span></div>
<ol>{''.join(items)}</ol>"""


def main():
    OUT.mkdir(exist_ok=True)
    title, qs = sample_questions()
    assert len(qs) == 8, qs
    tmp = OUT / "worksheet.html"
    tmp.write_text(sheet_html(title, qs), encoding="utf-8")
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME)
        page = b.new_page(viewport={"width": 1240, "height": 1754})
        page.goto(tmp.as_uri())
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "worksheet-flat.png"))
        b.close()

    sheet = cv2.imread(str(OUT / "worksheet-flat.png"))
    h, w = sheet.shape[:2]
    cw, ch = 1800, 2250                                           # 4:5 portrait phone photo
    desk = np.full((ch, cw, 3), (92, 112, 128), np.uint8)         # BGR: a flat grey-brown desk
    rng = np.random.default_rng(7)
    grain = rng.normal(0, 3.0, (ch, cw, 1)).astype(np.float32)
    # the corners of the sheet where a phone held slightly off-axis would put them
    src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    dst = np.float32([[168, 150], [1630, 112], [1682, 2092], [128, 2150]])
    M = cv2.getPerspectiveTransform(src, dst)
    page_px = cv2.warpPerspective(sheet, M, (cw, ch), flags=cv2.INTER_AREA)
    mask = cv2.warpPerspective(np.full((h, w), 255, np.uint8), M, (cw, ch))
    shadow = cv2.GaussianBlur(np.roll(np.roll(mask, 26, axis=0), 18, axis=1), (0, 0), 22).astype(np.float32) / 255.0
    out = desk.astype(np.float32) * (1 - 0.38 * shadow[..., None])
    m3 = (mask.astype(np.float32) / 255.0)[..., None]
    out = out * (1 - m3) + page_px.astype(np.float32) * m3
    # light falls off a little towards one corner, as in a photo taken indoors
    yy, xx = np.mgrid[0:ch, 0:cw].astype(np.float32)
    fall = 1.0 - 0.10 * ((xx / cw) * 0.6 + (yy / ch) * 0.4)
    out = np.clip(out * fall[..., None] + grain, 0, 255).astype(np.uint8)
    cv2.imwrite(str(OUT / "worksheet-photo.jpg"), out, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print("worksheet ->", OUT / "worksheet-photo.jpg", out.shape, (OUT / "worksheet-photo.jpg").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
