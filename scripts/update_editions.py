"""Import a complete edition from an optional HTTPS source, then rebuild editions.json.

The normal daily magazine publisher writes editions/YYYY-MM-DD.html directly
using the connected GitHub app. This script only indexes already published
editions unless MAGAZINE_SOURCE_URL_TEMPLATE (or workflow_dispatch URL) is set.
It must never generate a fake magazine just to make an issue date appear.
"""
from datetime import datetime, date
from zoneinfo import ZoneInfo
import json
import os
from pathlib import Path
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ED = ROOT / "editions"
ED.mkdir(parents=True, exist_ok=True)

issue_date = os.environ.get("INPUT_DATE") or datetime.now(ZoneInfo("Europe/London")).date().isoformat()
date.fromisoformat(issue_date)
source = os.environ.get("INPUT_URL") or os.environ.get("SOURCE_TEMPLATE", "").replace("{date}", issue_date)

if source:
    parsed = urllib.parse.urlparse(source)
    if parsed.scheme != "https" or not parsed.hostname:
        raise SystemExit("Edition source must be a full HTTPS URL")
    destination = ED / (issue_date + ".html")
    if not destination.exists():
        req = urllib.request.Request(source, headers={"User-Agent": "BasslineLabPublisher/2.0"})
        with urllib.request.urlopen(req, timeout=45) as response:
            content = response.read(25_000_001)
        if not content or len(content) > 25_000_000:
            raise SystemExit("Source HTML is empty or exceeds 25 MB")
        head = content[:30000].lower()
        if b"<html" not in head and b"<!doctype html" not in head:
            raise SystemExit("Source URL did not return a valid full HTML magazine")
        destination.write_bytes(content)
        print(f"Imported edition: {destination.name} ({len(content):,} bytes)")
    else:
        print(f"Edition already present: {destination.name} (no overwrite)")
else:
    print("No source URL configured. Indexing editions uploaded directly by the daily publisher.")

entries = []
for file in sorted(ED.glob("????-??-??.html"), reverse=True):
    try:
        date.fromisoformat(file.stem)
    except ValueError:
        continue
    if not file.stat().st_size:
        print(f"Skipping empty edition: {file.name}")
        continue
    entries.append({
        "date": file.stem,
        "title": f"Bassline Lab • {file.stem}",
        "file": f"editions/{file.name}",
    })

index_path = ROOT / "editions.json"
index_content = json.dumps({"editions": entries}, indent=2, ensure_ascii=False) + "\n"
if not index_path.exists() or index_path.read_text(encoding="utf-8") != index_content:
    index_path.write_text(index_content, encoding="utf-8")
    print("Edition index refreshed.")
else:
    print("Edition index already matches published files.")
print(f"Indexed {len(entries)} complete edition(s); latest: {entries[0]['date'] if entries else 'none'}")
