"""Regenerate optimized, same-origin social JPEGs from existing tour covers.

Usage (requires Pillow): python scripts/refresh-tour-share-images.py [tour.html ...]
With no arguments, refresh all known tour pages. For a new tour, pass its HTML path.
Original page covers are never modified.
"""
import io
import json
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from urllib.request import Request, urlopen

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://www.geziplatformuu.com"
MANIFEST = ROOT / "scripts/tour-share-images.json"
manifest = json.loads(MANIFEST.read_text())


class Covers(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_main = False
        self.after_cover = False
        self.first = None
        self.cover = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "main":
            self.in_main = True
        if not self.in_main:
            return
        if set(attrs.get("class", "").split()) & {"tour-detail-cover", "detail-hero"}:
            self.after_cover = True
        if tag == "img" and attrs.get("src"):
            self.first = self.first or attrs["src"]
            if self.after_cover:
                self.cover = self.cover or attrs["src"]

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False


for page in sys.argv[1:] or sorted(manifest):
    parser = Covers()
    parser.feed((ROOT / page).read_text())
    source = urljoin(ORIGIN + "/", parser.cover or parser.first or "")
    if source == ORIGIN + "/" or "logo" in urlsplit(source).path.lower():
        raise ValueError(f"{page}: tour cover not found")
    parsed = urlsplit(source)
    if parsed.netloc == urlsplit(ORIGIN).netloc:
        data = (ROOT / unquote(parsed.path.lstrip("/"))).read_bytes()
    else:
        with urlopen(Request(source, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as response:
            data = response.read()
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGBA")
    canvas = Image.new("RGB", image.size, "white")
    canvas.paste(image, mask=image.getchannel("A"))
    canvas.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
    file = f"/assets/tour-share/{Path(page).stem}.jpg"
    output = ROOT / file.lstrip("/")
    output.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output, quality=86, optimize=True, progressive=False)
    manifest[page] = {"path": file, "width": canvas.width, "height": canvas.height, "source": source}
    print(f"{page}: {canvas.width}x{canvas.height}, {output.stat().st_size} bytes")
MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n")
