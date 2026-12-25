#!/usr/bin/env python3
"""按帧截取一个确定性 WebGL 页面，产出 frames/00000.jpg ...

页面需暴露：
  window.__ready   -> true 表示场景就绪
  window.__seek(t) -> 把画面设到 t 秒（不使用 rAF / CSS transition）
  window.__total() -> 总帧数

用法：
  python3 render_frames.py --url http://127.0.0.1:8899/index.html --out frames --fps 20
  python3 render_frames.py --resume            # 断点续渲，跳过已有的大于 20KB 的帧
"""
import argparse
import os
import sys

from playwright.sync_api import sync_playwright

WARMUP_MS = 2200     # 进页面预热，否则首帧白
FRAME_WAIT_MS = 500  # 每帧 seek 后等待渲染完成


def find_chromium():
    for p in (
        os.environ.get("CHROMIUM_PATH"),
        "/usr/local/bin/chromium",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/google-chrome",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    ):
        if p and os.path.exists(p):
            return p
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8899/index.html")
    ap.add_argument("--out", default="frames")
    ap.add_argument("--fps", type=int, default=20)
    ap.add_argument("--width", type=int, default=1440)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--resume", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)

    with sync_playwright() as p:
        launch = {
            "args": [
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--use-gl=swiftshader",
                "--enable-unsafe-swiftshader",
                "--hide-scrollbars",
            ]
        }
        exe = find_chromium()
        if exe:
            launch["executable_path"] = exe
        browser = p.chromium.launch(**launch)
        page = browser.new_page(viewport={"width": args.width, "height": args.height})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(args.url, wait_until="networkidle")
        page.wait_for_function("window.__ready===true", timeout=60000)
        page.wait_for_timeout(WARMUP_MS)

        total = int(page.evaluate("window.__total()"))
        print(f"total frames: {total}")
        for i in range(total):
            path = os.path.join(args.out, f"{i:05d}.jpg")
            if args.resume and os.path.exists(path) and os.path.getsize(path) > 20000:
                continue
            page.evaluate(f"window.__seek({i / args.fps})")
            page.wait_for_timeout(FRAME_WAIT_MS)
            page.screenshot(path=path, type="jpeg", quality=92)
            if i % 20 == 0:
                print(f"frame {i}", flush=True)

        browser.close()

    if errors:
        print("PAGEERRORS:", errors, file=sys.stderr)
        return 1
    print("done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
