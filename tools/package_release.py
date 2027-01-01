#!/usr/bin/env python3
"""Package every AI layout as {vendor}/{model}/{source filename}.json inside a ZIP.

Usage:
    python tools/package_release.py --output dist/train-sandbox-ai-layouts-<tag>.zip
"""
from __future__ import annotations

import argparse
import sys
import zipfile
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--layouts", default="layouts", help="layout root (default: layouts)")
    parser.add_argument("--output", required=True, help="output zip path")
    args = parser.parse_args()

    root = Path(args.layouts).resolve()
    if not root.is_dir():
        print(f"error: not a directory: {root}", file=sys.stderr)
        return 2
    files = sorted(root.rglob("*.json"))
    entries: list[tuple[Path, str]] = []
    for path in files:
        relative = path.relative_to(root)
        if len(relative.parts) != 3:
            print(f"error: {relative}: expected layouts/<vendor>/<model>/<file>.json", file=sys.stderr)
            return 1
        entries.append((path, relative.as_posix()))

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path, name in entries:
            archive.write(path, name)

    print(f"packed {len(entries)} layout(s) -> {output} ({output.stat().st_size} bytes)")
    for _, name in entries:
        print(f"  {name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
