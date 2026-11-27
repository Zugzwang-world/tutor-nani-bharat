# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright==1.64.0"]
# ///
"""Frame-stepped screen recorder: a web page (or a terminal replay) to an H.264 MP4 (generalised from the Innodata run's record_screens/record.py).

    uv run scripts/video/record_page.py timeline PAGE OUT.mp4 --seconds 10
    uv run scripts/video/record_page.py scroll   PAGE OUT.mp4 --seconds 8 --to "#results"
    uv run scripts/video/record_page.py clock    PAGE OUT.mp4 --seconds 6
    uv run scripts/video/record_page.py terminal CAST.json OUT.mp4 --seconds 12 --title "uv run thing"
    uv run scripts/video/record_page.py still    PAGE OUT.png

PAGE is a URL or a local HTML file. The modes:
  timeline  the page defines window.setT(t, duration); frame k is captured after setT(k / fps, duration).
            Deterministic for anything you can compute from t (a zoom, a chart reveal, CSS you drive yourself).
  scroll    scroll from where the page is to --to (CSS pixels, or a CSS selector) over --seconds, eased,
            holding --hold seconds at the start and the end.
  clock     a fake, paused clock (Playwright page.clock): each frame advances it by exactly 1/fps s, so JS
            timers, requestAnimationFrame and Date.now (three.js, framer-motion, canvas) run on a fixed
            timeline however long capture takes. CSS animations and video elements are not on that clock.
  terminal  replay a real terminal capture made with pty_cast.py, typed and sped up; loads xterm.js from
            cdn.jsdelivr.net (needs network) through terminal.html beside this script.
  still     one PNG.

Every frame is a CDP Page.captureScreenshot at exactly --size (default 1920x1080) and the PNGs are piped
straight into ffmpeg (libx264, yuv420p, BT.709, +faststart, no audio), so no frame files are written.
Playwright's recordVideo is not used: it records CSS pixels at 25 fps and ignores deviceScaleFactor.

The playwright pin must match the Chromium already in ~/Library/Caches/ms-playwright (1.64.0 = chromium
build 1248). Nothing here downloads a browser; if launch fails, fix the machine (machine/check.sh), do not
run `playwright install`. Bump the pin only together with the browser cache.
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.async_api import Page, async_playwright

HERE = Path(__file__).resolve().parent
GPU_ARGS = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]  # --gpu: WebGL on the Mac's GPU via ANGLE/Metal


def ease_cos(x: float) -> float:
    x = min(max(x, 0.0), 1.0)
    return 0.5 - 0.5 * math.cos(math.pi * x)


class Encoder:
    """PNG frames on stdin -> H.264 MP4."""

    def __init__(self, path: Path, fps: int, preset: str, crf: int):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path, self.fps, self.n = path, fps, 0
        vf = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
        cmd = ["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(fps), "-c:v", "png", "-i", "-",
               "-an", "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-vf", vf,
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-movflags", "+faststart", "-r", str(fps), str(path)]  # fmt: skip
        self.proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    def write(self, png: bytes, times: int = 1) -> None:
        for _ in range(times):
            self.proc.stdin.write(png)
            self.n += 1

    def close(self) -> None:
        self.proc.stdin.close()
        if self.proc.wait() != 0:
            sys.exit(f"record_page: ffmpeg failed for {self.path}")
        print(f"{self.path}: {self.n} frames, {self.n / self.fps:.1f} s")


class Shot:
    """One page, one encoder, one frame clock."""

    def __init__(self, page: Page, cdp, clip: dict, enc: Encoder | None, fps: int):
        self.page, self.cdp, self.clip, self.enc, self.fps = page, cdp, clip, enc, fps
        self.clock = False
        self._acc = 0.0

    @classmethod
    async def create(cls, page: Page, enc: Encoder | None, fps: int) -> "Shot":
        cdp = await page.context.new_cdp_session(page)
        vp, dpr = page.viewport_size, await page.evaluate("devicePixelRatio")
        return cls(page, cdp, {"x": 0, "y": 0, "width": vp["width"], "height": vp["height"], "scale": dpr}, enc, fps)

    async def capture(self) -> bytes:
        # The clip is in document coordinates: follow the scroll position.
        sx, sy = await self.page.evaluate("[scrollX, scrollY]")
        r = await self.cdp.send("Page.captureScreenshot",
                                {"format": "png", "fromSurface": True, "clip": dict(self.clip, x=sx, y=sy)})  # fmt: skip
        return base64.b64decode(r["data"])

    async def install_clock(self) -> None:
        """Fake, paused clock: from here on the page's timers and rAF run only on tick()."""
        await self.page.clock.install()
        now = await self.page.evaluate("Date.now()")
        await self.page.clock.pause_at(now + 50)
        self.clock = True
        await self.page.clock.run_for(100)

    async def tick(self) -> None:
        if self.clock:
            self._acc += 1000 / self.fps
            ms = int(self._acc)
            self._acc -= ms
            await self.page.clock.run_for(ms)
        else:  # two animation frames, so layout and paint have settled
            await self.page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

    async def frame(self) -> bytes:
        await self.tick()
        png = await self.capture()
        self.enc.write(png)
        return png

    async def hold(self, seconds: float, live: bool = True) -> None:
        n = round(seconds * self.fps)
        if not live and n:  # a still hold: one capture, repeated
            png = await self.frame()
            self.enc.write(png, n - 1)
            return
        for _ in range(n):
            await self.frame()


async def settle(page: Page, ms: int) -> None:
    await page.wait_for_load_state("networkidle")
    # Images that have started loading (lazy ones below the fold never do), at most 8 s.
    await page.evaluate(
        """Promise.race([new Promise(r => setTimeout(r, 8000)), Promise.all([...document.images]
             .filter(i => !i.complete && (i.loading !== 'lazy' || i.getBoundingClientRect().top < innerHeight))
             .map(i => new Promise(r => { i.addEventListener('load', r); i.addEventListener('error', r); })))])"""
    )
    await page.wait_for_timeout(ms)


def as_url(page: str) -> str:
    p = Path(page)
    return p.resolve().as_uri() if p.exists() else page


async def run(a: argparse.Namespace) -> None:
    w, h = (int(x) for x in a.size.lower().split("x"))
    view = {"viewport": {"width": round(w / a.dpr), "height": round(h / a.dpr)}, "device_scale_factor": a.dpr}
    out = Path(a.out)
    async with async_playwright() as p:
        try:
            browser = await p.chromium.launch(args=GPU_ARGS if a.gpu else [])
        except Exception as e:  # never download a browser here
            sys.exit(f"record_page: Chromium would not start ({str(e).splitlines()[0]}). "
                     "The playwright pin in this script must match ~/Library/Caches/ms-playwright; run machine/check.sh")  # fmt: skip
        ctx = await browser.new_context(**view)
        page = await ctx.new_page()
        if a.mode == "terminal":
            await page.goto((HERE / "terminal.html").as_uri(), wait_until="networkidle")
        else:
            await page.goto(as_url(a.page), wait_until="networkidle")
        await settle(page, a.wait_ms)
        if a.css:
            await page.add_style_tag(content=Path(a.css).read_text())
        shot = await Shot.create(page, None if a.mode == "still" else Encoder(out, a.fps, a.preset, a.crf), a.fps)
        n = max(1, round(a.seconds * a.fps))

        if a.mode == "still":
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(await shot.capture())
            print(f"{out}: {w}x{h} png")
        elif a.mode == "timeline":
            has = await page.evaluate("typeof window.setT === 'function'")
            if not has:
                sys.exit("record_page: timeline mode needs the page to define window.setT(t, duration)")
            for k in range(n):
                await page.evaluate(f"setT({k / a.fps:.5f}, {a.seconds})")
                await shot.frame()
            shot.enc.close()
        elif a.mode == "scroll":
            y0 = await page.evaluate("scrollY")
            if a.to is None:
                y1 = await page.evaluate("document.documentElement.scrollHeight - innerHeight")
            elif a.to.lstrip("-").replace(".", "", 1).isdigit():
                y1 = float(a.to)
            else:
                y1 = await page.evaluate(f"document.querySelector({json.dumps(a.to)}).getBoundingClientRect().top + scrollY - 14")
            await shot.hold(a.hold, live=False)
            for k in range(1, n + 1):
                await page.evaluate(f"scrollTo(0, {y0 + (y1 - y0) * ease_cos(k / n):.2f})")
                await shot.frame()
            await shot.hold(a.hold, live=False)
            shot.enc.close()
        elif a.mode == "clock":
            await shot.install_clock()
            for _ in range(n):
                await shot.frame()
            shot.enc.close()
        elif a.mode == "terminal":
            cast = json.loads(Path(a.page).read_text())
            type_start, type_end = 0.15, 0.8  # the command is typed in 0.65 s
            tail = 3.0  # the last output stays on screen this long
            end_at = max(cast["events"][-1][0] if cast["events"] else 0, cast["duration"])
            speed = max(1, math.ceil(end_at / max(1.0, a.seconds - tail - type_end)))
            opts = {"speed": speed, "title": a.title or cast["command"], "rows": a.rows,
                    "typeStart": type_start, "typeEnd": type_end}  # fmt: skip
            await page.evaluate("([c, o]) => kitTerm.init(c, o)", [cast, opts])
            for k in range(n):
                await page.evaluate(f"kitTerm.seek({k / a.fps:.5f})")
                await shot.frame()
            print(f"replay: {cast['duration']:.1f} s of real output at x{speed}")
            shot.enc.close()
        await browser.close()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("mode", choices=["timeline", "scroll", "clock", "terminal", "still"])
    ap.add_argument("page", help="URL or local HTML file (terminal mode: the cast JSON)")
    ap.add_argument("out")
    ap.add_argument("--seconds", type=float, default=8.0)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", default="1920x1080", help="output size in device pixels")
    ap.add_argument("--dpr", type=float, default=1.0, help="device pixel ratio; viewport = size / dpr (4/3 gives 1440x810 CSS pixels at 1920x1080)")
    ap.add_argument("--wait-ms", type=int, default=800, help="settle time after load")
    ap.add_argument("--to", help="scroll: end position, CSS pixels or a selector (default: the page bottom)")
    ap.add_argument("--hold", type=float, default=0.5, help="scroll: seconds held at each end")
    ap.add_argument("--css", help="a CSS file to inject (hide a banner, fill a pane)")
    ap.add_argument("--title", help="terminal: window title")
    ap.add_argument("--rows", type=int, help="terminal: fewer rows than captured")
    ap.add_argument("--gpu", action="store_true", help="WebGL on the GPU (ANGLE/Metal)")
    ap.add_argument("--preset", default="medium")
    ap.add_argument("--crf", type=int, default=20)
    a = ap.parse_args()
    if not shutil.which("ffmpeg"):
        sys.exit("record_page: needs ffmpeg on PATH")
    asyncio.run(run(a))


if __name__ == "__main__":
    main()
