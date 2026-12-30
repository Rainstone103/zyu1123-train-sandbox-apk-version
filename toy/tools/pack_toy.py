#!/usr/bin/env python3
"""Pack the Vite output into the zip that Toy CLI uploads."""

from __future__ import annotations

import sys
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = (ROOT / "toy-version.txt").read_text(encoding="utf-8").strip()
OUT = ROOT / f"train-sandbox-toy-v{VERSION}.zip"


def main() -> int:
    if not (DIST / "index.html").is_file():
        print("dist/index.html is missing; run `npm run build:toy` first", file=sys.stderr)
        return 1
    files = [
        path
        for path in sorted(DIST.rglob("*"))
        if path.is_file() and path.suffix != ".map" and path.name not in {".DS_Store", "Thumbs.db"}
    ]
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in files:
            archive.write(path, path.relative_to(DIST).as_posix())
    size = OUT.stat().st_size
    print(f"{OUT.name}: {len(files)} files, {size / 1024:.1f} KiB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
