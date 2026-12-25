#!/usr/bin/env python3
"""把多文件 ESM 页面打包成单个离线 HTML（file:// 直接打开、无外链）。

前提：页面用 three 的 ESM 版本，入口为 <script type="module" src="js/app.js">。
原理：three（ESM）单独换成 UMD 版内联；业务模块按依赖顺序剥掉 import/export 后
拼进同一个 <script>，依赖靠全局顺序保证。

用法：
  python3 build_offline.py --web web --out offline.html --three three.min.js

注意：
  - 需要一份 three UMD 版（r150 及更早才有 UMD）：
    curl -sL https://unpkg.com/three@0.150.1/build/three.min.js -o three.min.js
  - 只支持"业务模块之间用相对路径 import 常量/函数"这种简单依赖，不支持循环依赖。
"""
import argparse
import os
import re

MODULE_RE = re.compile(r'<script\s+type="module"\s+src="([^"]+)"\s*></script>')
IMPORT_RE = re.compile(r"^\s*import\s+[^;]+;\s*$", re.M)
EXPORT_DEFAULT_RE = re.compile(r"^\s*export\s+default\s+", re.M)
EXPORT_DECL_RE = re.compile(r"^\s*export\s+(const|let|var|function|class)\s+", re.M)
EXPORT_LIST_RE = re.compile(r"^\s*export\s*\{[^}]*\};?\s*$", re.M)


def strip_module(src: str) -> str:
    src = IMPORT_RE.sub("", src)
    src = EXPORT_DEFAULT_RE.sub("", src)
    src = EXPORT_DECL_RE.sub(lambda m: m.group(1) + " ", src)
    src = EXPORT_LIST_RE.sub("", src)
    return src


def collect(web: str, entry: str, seen=None):
    """按依赖顺序收集模块源码（先依赖，后入口）。"""
    seen = seen if seen is not None else []
    rel = entry.lstrip("./")
    path = os.path.normpath(os.path.join(web, rel))
    if path in seen:
        return seen
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    for m in re.finditer(r"""^\s*import\s+[^'"]*['"](\.[^'"]+)['"]""", src, re.M):
        collect(web, os.path.normpath(os.path.join(os.path.dirname(rel), m.group(1))), seen)
    seen.append(path)
    return seen


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--web", default="web")
    ap.add_argument("--out", default="offline.html")
    ap.add_argument("--three", default="three.min.js", help="three UMD 文件路径")
    args = ap.parse_args()

    with open(os.path.join(args.web, "index.html"), "r", encoding="utf-8") as f:
        html = f.read()

    m = MODULE_RE.search(html)
    if not m:
        raise SystemExit('index.html 里没找到 <script type="module" src=...>')
    entry = m.group(1)

    if not os.path.exists(args.three):
        raise SystemExit(f"缺少 {args.three}（three UMD 版），先下载再重试")

    with open(args.three, "r", encoding="utf-8") as f:
        three_js = f.read()

    parts = []
    for path in collect(args.web, entry):
        with open(path, "r", encoding="utf-8") as f:
            parts.append(
                f"/* ---- {os.path.relpath(path, args.web)} ---- */\n" + strip_module(f.read())
            )

    bundle = '"use strict";\n' + three_js + "\n" + "\n".join(parts)
    inline = "<script>\n" + bundle + "\n</script>"

    html = html[: m.start()] + inline + html[m.end():]
    with open(args.out, "w", encoding="utf-8") as f:
        f.write(html)

    size = os.path.getsize(args.out)
    left = len(re.findall(r'src="(?!data:)', html)) + len(re.findall(r'href="http', html))
    print(f"written {os.path.abspath(args.out)} {size // 1024} KB, external refs: {left}")


if __name__ == "__main__":
    main()
