"""Retrieve or verify the exact offline inputs described in the character source lock.

Usage:
    python3 tools/build-character-assets-sources.py /outside/the/repository/characters
    python3 tools/build-character-assets-sources.py /outside/the/repository/characters --verify

Raw source files and authoring textures are never served to a game client. Archive
members have individual SHA-256 pins. Bounded range reads avoid fetching entire
collections that contain hundreds of unrelated assets.
"""

import argparse
import concurrent.futures
import hashlib
import json
import os
import struct
import tempfile
import time
import urllib.request
import zlib
from pathlib import Path

LOCK = Path(__file__).resolve().parents[1] / "web/assets/characters/source-lock.json"
CHUNK = 256 * 1024


def matches(path, entry):
    if not path.is_file() or path.stat().st_size != entry["bytes"]:
        return False
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest() == entry["sha256"]


def get(url, size, start=None):
    headers = {"User-Agent": "zombie-survival-character-build/1"}
    if start is not None:
        end = start + size - 1
        headers["Range"] = f"bytes={start}-{end}"
        url += ("&" if "?" in url else "?") + f"member={start}"
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=35) as result:
                if start is not None:
                    reported = result.headers.get("Content-Range", "").split("/")[0]
                    if result.status != 206 or reported != f"bytes {start}-{end}":
                        raise ValueError(f"Archive did not return requested bytes {start}-{end}")
                data = result.read(size + 1)
                if len(data) != size:
                    raise ValueError(f"Expected {size} bytes, received {len(data)}")
                return data
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def extract_member(span, entry):
    magic, _, flags, method, _, _, _, zipped, _, name_len, extra = struct.unpack_from("<4s5H3I2H", span)
    if magic != b"PK\x03\x04" or flags & 1:
        raise ValueError("Invalid or encrypted source archive member")
    name = span[30 : 30 + name_len].decode("utf8")
    if name != entry["member"]:
        raise ValueError(f"Upstream archive changed at {entry['member']}")
    begin = 30 + name_len + extra
    # Each selected pack writes the compressed length into its local header.
    # All members also have an independent uncompressed SHA-256 check.
    if flags & 8 or not zipped:
        raise ValueError("Source archive member no longer uses the pinned encoding")
    packed = span[begin : begin + zipped]
    if method == 8:
        return zlib.decompress(packed, -15)
    if method == 0:
        return packed
    raise ValueError(f"Unsupported ZIP compression method {method}")


def save(path, data, entry):
    if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
        raise ValueError(f"Source SHA-256 mismatch for {entry['member']}")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as dest:
        dest.write(data)
        temp = Path(dest.name)
    os.replace(temp, path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument(
        "--verify", action="store_true", help="Check every cached input without network access"
    )
    args = parser.parse_args()
    lock = json.loads(LOCK.read_text())
    missing = []
    total = 0
    for upstream in lock["upstreams"]:
        for entry in upstream["files"]:
            total += 1
            local = (
                Path(entry["path"])
                if upstream["type"] == "raw"
                else Path(upstream["folder"]) / entry["member"]
            )
            path = args.directory / local
            if not matches(path, entry):
                missing.append((upstream, entry, path))
    if args.verify and missing:
        raise SystemExit(
            "Missing or changed character inputs:\n" + "\n".join(str(x[2]) for x in missing)
        )
    if missing:
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
            jobs = []
            for upstream, entry, path in missing:
                if upstream["type"] == "raw":
                    jobs.append(
                        (
                            upstream,
                            entry,
                            path,
                            [pool.submit(get, upstream["root"] + entry["member"], entry["bytes"])],
                        )
                    )
                else:
                    start, span = entry["offset"], entry["span"]
                    chunks = [
                        pool.submit(get, upstream["url"], min(CHUNK, span - pos), start + pos)
                        for pos in range(0, span, CHUNK)
                    ]
                    jobs.append((upstream, entry, path, chunks))
            for upstream, entry, path, chunks in jobs:
                data = b"".join(chunk.result() for chunk in chunks)
                if upstream["type"] == "zip":
                    data = extract_member(data, entry)
                save(path, data, entry)
    print(f"Verified {total} pinned character authoring files in {args.directory}")


if __name__ == "__main__":
    main()
