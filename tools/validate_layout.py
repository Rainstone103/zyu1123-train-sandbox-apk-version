#!/usr/bin/env python3
"""Basic structural validation for Train Sandbox AI contest layouts.

Usage:
    python tools/validate_layout.py layouts

This does not replace importing each file in 1.2.0.v016, but catches broken JSON,
bad paths, missing fields, and obviously invalid pose/board/route data.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

MIN_SIDE = 300
MAX_SIDE = 9600
MAX_VERSION = 7


def finite_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def check_pose(value: object, where: str, errors: list[str]) -> None:
    if not isinstance(value, dict):
        errors.append(f"{where}: pose must be an object")
        return
    for key in ("x", "y", "z", "h"):
        if not finite_number(value.get(key)):
            errors.append(f"{where}: pose.{key} must be a finite number")


def validate(path: Path, root: Path) -> list[str]:
    errors: list[str] = []
    relative = path.relative_to(root)
    parts = relative.parts
    if len(parts) != 3:
        errors.append(f"{relative}: path must be layouts/<vendor>/<model>/<file>.json")
    elif any(not p or p in {".", ".."} or any(ch in p for ch in '/\\:*?"<>|') for p in parts):
        errors.append(f"{relative}: invalid path component")

    try:
        layout = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001 - report the exact input problem
        return [f"{relative}: not valid UTF-8 JSON: {exc}"]

    if not isinstance(layout, dict):
        return [f"{relative}: top level must be an object"]
    if layout.get("app") != "train-sandbox":
        errors.append(f"{relative}: app must be 'train-sandbox'")
    version = layout.get("version")
    if not isinstance(version, int) or isinstance(version, bool) or not (1 <= version <= MAX_VERSION):
        errors.append(f"{relative}: version must be an integer from 1 to {MAX_VERSION}")
    if not isinstance(layout.get("name"), str) or not layout["name"].strip():
        errors.append(f"{relative}: name must be a non-empty string")

    board = layout.get("board")
    if not isinstance(board, dict):
        errors.append(f"{relative}: board must be an object")
    else:
        sides = [board.get(k) for k in ("west", "east", "south", "north")]
        if not all(finite_number(x) for x in sides):
            errors.append(f"{relative}: board west/east/south/north must be finite numbers")
        else:
            west, east, south, north = sides
            width, depth = east - west, north - south
            if not (west < east and south < north):
                errors.append(f"{relative}: board must satisfy west < east and south < north")
            if not (MIN_SIDE <= width <= MAX_SIDE and MIN_SIDE <= depth <= MAX_SIDE):
                errors.append(f"{relative}: board size {width:g} x {depth:g} must be between {MIN_SIDE} and {MAX_SIDE} mm")

    pieces = layout.get("pieces")
    scenery = layout.get("scenery")
    if not isinstance(pieces, list):
        errors.append(f"{relative}: pieces must be an array")
        pieces = []
    if not isinstance(scenery, list):
        errors.append(f"{relative}: scenery must be an array")
        scenery = []

    ids: set[str] = set()
    piece_ids: set[str] = set()
    for index, piece in enumerate(pieces):
        where = f"{relative}: pieces[{index}]"
        if not isinstance(piece, dict):
            errors.append(f"{where}: must be an object")
            continue
        ident, definition = piece.get("id"), piece.get("def")
        if not isinstance(ident, str) or not ident:
            errors.append(f"{where}: id must be a non-empty string")
        elif ident in ids:
            errors.append(f"{where}: duplicate id {ident!r}")
        else:
            ids.add(ident)
            piece_ids.add(ident)
        if not isinstance(definition, str) or not definition:
            errors.append(f"{where}: def must be a non-empty string")
        check_pose(piece.get("pose"), where, errors)

    for index, item in enumerate(scenery):
        where = f"{relative}: scenery[{index}]"
        if not isinstance(item, dict):
            errors.append(f"{where}: must be an object")
            continue
        ident, kind = item.get("id"), item.get("kind")
        if not isinstance(ident, str) or not ident:
            errors.append(f"{where}: id must be a non-empty string")
        elif ident in ids:
            errors.append(f"{where}: duplicate id {ident!r}")
        else:
            ids.add(ident)
        if not isinstance(kind, str) or not kind:
            errors.append(f"{where}: kind must be a non-empty string")
        check_pose(item.get("pose"), where, errors)

    trains = layout.get("trains", [])
    if trains is not None and not isinstance(trains, list):
        errors.append(f"{relative}: trains must be an array when present")
        trains = []
    for index, train in enumerate(trains or []):
        where = f"{relative}: trains[{index}]"
        if not isinstance(train, dict):
            errors.append(f"{where}: must be an object")
            continue
        if not isinstance(train.get("id"), int) or isinstance(train.get("id"), bool):
            errors.append(f"{where}: id must be an integer")
        if not finite_number(train.get("front")):
            errors.append(f"{where}: front must be a finite number")
        route = train.get("route")
        if not isinstance(route, list):
            errors.append(f"{where}: route must be an array")
            continue
        for seg_index, seg in enumerate(route):
            if not isinstance(seg, dict):
                errors.append(f"{where}: route[{seg_index}] must be an object")
                continue
            piece = seg.get("piece")
            if not isinstance(piece, str) or not piece:
                errors.append(f"{where}: route[{seg_index}].piece must be a string")
            elif piece not in piece_ids:
                errors.append(f"{where}: route[{seg_index}] references unknown piece {piece!r}")
            if not isinstance(seg.get("path"), int) or isinstance(seg.get("path"), bool):
                errors.append(f"{where}: route[{seg_index}].path must be an integer")
            if seg.get("dir") not in (-1, 1):
                errors.append(f"{where}: route[{seg_index}].dir must be 1 or -1")

    return errors


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "layouts").resolve()
    if not root.is_dir():
        print(f"error: not a directory: {root}", file=sys.stderr)
        return 2
    files = sorted(root.rglob("*.json"))
    if not files:
        print(f"no layout JSON files under {root}")
        return 0
    failed = 0
    for path in files:
        errors = validate(path, root)
        if errors:
            failed += 1
            print(f"FAIL {path.relative_to(root)}")
            for error in errors:
                print(f"  - {error}")
    print(f"\nchecked {len(files)} layout(s): {len(files) - failed} valid, {failed} invalid")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
