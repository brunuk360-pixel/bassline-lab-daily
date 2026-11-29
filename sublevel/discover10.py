"""Validate dated editorial room editions against the permanent recording catalogue."""
from datetime import date
import re
import unicodedata
from urllib.parse import parse_qs, urlparse
from discovery_assets import trusted_cover_url

def https(value):
    if not isinstance(value, str): return False
    try:
        p = urlparse(value)
        return p.scheme == "https" and bool(p.hostname) and not p.username and not p.password
    except ValueError:
        return False

def recording_keys(title, artist, urls=()):
    """Compare recording identity across editorial and third-party catalogues."""
    def normal(value):
        return "".join(c for c in unicodedata.normalize("NFKD", value.casefold()) if c.isalnum())

    # Ignore generic mix labels. Keep named remixes and live versions distinct.
    title = re.sub(r"\s*(?:\b(?:original mix|extended mix|radio edit)\)?|\(extended\))$", "", title, flags=re.I)
    artist = re.sub(r"\b(?:and|feat(?:uring)?|ft)\b", " ", artist, flags=re.I)
    names = ("name", normal(title), normal(artist))
    keys = {names} if names[1] and names[2] else set()
    for value in urls:
        if not value or not isinstance(value, str):
            continue
        page = urlparse(value)
        if page.scheme != "https":
            continue
        query = parse_qs(page.query)
        host = page.hostname or ""
        path = page.path.rstrip("/")
        if host == "music.apple.com" and len(query.get("i", [])) == 1 and query["i"][0].isdigit():
            keys.add(("apple", query["i"][0]))
        elif host == "open.spotify.com" and re.fullmatch(r"/track/[A-Za-z0-9]{22}", path):
            keys.add(("spotify", path.rsplit("/", 1)[1]))
        elif host in ("youtube.com", "www.youtube.com", "music.youtube.com", "youtu.be"):
            video = (query.get("v") or [""])[0] if path == "/watch" else path.lstrip("/") if host == "youtu.be" else ""
            if re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
                keys.add(("youtube", video))
        elif host.endswith(".bandcamp.com") and path.startswith("/track/"):
            keys.add(("bandcamp", host + path))
    return keys


def discover10_collisions(data, charts):
    """Only current editorial picks are compared. Historical archives stay intact."""
    chart_keys = {}
    for chart in charts.get("charts", []):
        for row in chart["rows"]:
            for key in recording_keys(row["title"], row["artist"],
                                      [row.get(f) for f in ("url", "embedUrl", "alternateEmbedUrl", "artSource")]):
                chart_keys.setdefault(key, chart["id"])

    records = {row[0]: row for row in data["items"]}
    seen = {}
    overlaps = []
    for genre, edition in data.get("discover10", {}).get("rooms", {}).items():
        for ident in edition["ids"]:
            row = records[ident]
            urls = [row[6]]
            for field in ("reviewedEmbeds", "reviewedVideos", "reviewedArtwork"):
                urls.append(data.get(field, {}).get(ident, {}).get("source"))
            keys = recording_keys(row[1], row[2], urls)
            matches = sorted({chart_keys[key] for key in keys if key in chart_keys})
            repeats = sorted({seen[key] for key in keys if key in seen})
            if matches or repeats:
                overlaps.append((genre, ident, matches, repeats))
            for key in keys:
                seen.setdefault(key, ident)
    return overlaps


def validate_discover10_separation(data, charts):
    overlaps = discover10_collisions(data, charts)
    assert not overlaps, f"Discover 10 overlaps current editions or Top 10: {overlaps}"

def validate_discover10(data):
    feed = data.get("discover10", {"version": 1, "rooms": {}})
    assert isinstance(feed, dict) and feed.get("version") == 1
    rooms = feed["rooms"]
    assert isinstance(rooms, dict)
    genres = {r["genre"] for r in data["nativeCatalogue"]}
    rows = {r[0]: r for r in data["items"]}
    # Extra genres are introduced in dated weekly editions, not by mutating
    # the original navigation catalogue. Retired genres remain in the archive.
    weeks = feed.get("weeks", {})
    assert isinstance(weeks, dict)
    weekly_genres = set()
    for day, names in weeks.items():
        start = date.fromisoformat(day)
        assert start.weekday() == 0 and start <= date.today(), "Invalid weekly edition date"
        assert isinstance(names, list) and len(names) == len(set(names)), "Duplicate weekly genre"
        assert all(isinstance(n, str) and n.strip() and n not in genres for n in names), "Invalid guest genre"
        weekly_genres.update(names)
    archive = feed.get("archive", {})
    assert isinstance(archive, dict)
    allowed = genres | weekly_genres
    assert set(rooms) <= allowed and set(archive) <= allowed, "Unknown Discover 10 room"
    editions = list(rooms.items())
    for genre, entries in archive.items():
        assert isinstance(entries, list)
        dates = [e["date"] for e in entries]
        assert len(dates) == len(set(dates)), "Duplicate archive date"
        if genre in rooms:
            assert all(day < rooms[genre]["date"] for day in dates), "Archive must precede latest edition"
        editions.extend((genre, e) for e in entries)
    for genre, edition in editions:
        stamp = date.fromisoformat(edition["date"])
        assert stamp <= date.today(), "Future Discover 10 edition"
        ids = edition["ids"]
        assert isinstance(ids, list) and len(ids) == 10 and len(set(ids)) == 10, "Discover 10 must contain ten unique stable IDs"
        identities = set()
        for id in ids:
            assert id in rows, "Missing permanent recording"
            row = rows[id]
            # Reuse established track IDs instead of duplicating historical saves.
            # Older catalogue tags/subgenres need an explicit exact recording review.
            review = feed.get("recordings", {}).get(id, {})
            if row[4] != genre or row[5] != "Discovery track":
                assert (review.get("title"), review.get("artist"), review.get("url"), review.get("genre"), review.get("kind")) == (row[1], row[2], row[6], genre, "track"), "Existing record requires exact reviewed room membership"
            identity = (row[1].strip().casefold(), row[2].strip().casefold())
            assert all(identity) and identity not in identities, "Duplicate recording"
            identities.add(identity)
            assert https(row[6]) and row[7].strip(), "Missing release evidence or editorial note"
            cover = data.get("reviewedArtwork", {}).get(id, {})
            assert (cover.get("title"), cover.get("artist"), cover.get("releaseUrl")) == (row[1], row[2], row[6]), "Cover recording identity mismatch"
            assert trusted_cover_url(cover.get("art", "")) and https(cover.get("source")), "No verified cover"
            assert data.get("artwork", {}).get(id) == cover["art"], "Cover not resolved"
    print("Discover 10 validated:", len(rooms), "dated rooms;", len(genres-set(rooms)), "legacy rooms;", len(editions)-len(rooms), "archived editions", flush=True)
    return feed


def validate_daily_transition(previous, candidate):
    """Check that a daily data update preserves published records and editions."""
    previous_rows = {row[0]: row for row in previous["items"]}
    next_rows = {row[0]: row for row in candidate["items"]}
    assert len(next_rows) == len(candidate["items"]), "Duplicate recording ID"
    for key, row in previous_rows.items():
        assert next_rows.get(key) == row, f"Permanent recording changed: {key}"
    for field in ("reviewedArtwork", "reviewedEmbeds", "reviewedVideos",
                  "releaseFacts", "dailyEditorial", "trackDetails", "chartTrackDetails", "research"):
        entries = candidate.get(field, {})
        for key, value in previous.get(field, {}).items():
            assert entries.get(key) == value, f"Published {field} changed: {key}"
    for field in ("profiles", "connections", "nativeCatalogue", "trackMetrics", "labelCatalogue", "events"):
        for value in previous.get(field, []):
            assert value in candidate.get(field, []), f"Published {field} item removed"

    old_feed = previous.get("discover10", {})
    new_feed = candidate.get("discover10", {})
    old_rooms = old_feed.get("rooms", {})
    new_rooms = new_feed.get("rooms", {})
    core = {row["genre"] for row in previous["nativeCatalogue"]}
    assert (set(old_rooms) & core) <= set(new_rooms), "A core room was removed"
    for day, names in old_feed.get("weeks", {}).items():
        assert new_feed.get("weeks", {}).get(day) == names, f"Guest edition history changed: {day}"
    old_archive = old_feed.get("archive", {})
    new_archive = new_feed.get("archive", {})
    for genre, editions in old_archive.items():
        for edition in editions:
            assert edition in new_archive.get(genre, []), f"Archive changed: {genre} {edition['date']}"
    for genre, old in old_rooms.items():
        new = new_rooms.get(genre)
        if new == old:
            continue
        assert old in new_archive.get(genre, []), f"Previous edition missing from archive: {genre}"
        if new is None:
            continue
        assert new["date"] > old["date"], f"Edition date did not advance: {genre}"
        previous_ids = {key for edition in [old, *old_archive.get(genre, [])] for key in edition["ids"]}
        assert previous_ids.isdisjoint(new["ids"]), f"An already featured recording was reused: {genre}"
        previous_titles = {(previous_rows[key][1].casefold().strip(), previous_rows[key][2].casefold().strip())
                           for key in previous_ids}
        for key in new["ids"]:
            row = next_rows[key]
            assert (row[1].casefold().strip(), row[2].casefold().strip()) not in previous_titles, (
                f"An already featured recording was filed under a different ID: {genre} {key}"
            )
    return validate_discover10(candidate)


if __name__ == "__main__":
    import argparse
    import json
    from pathlib import Path
    from discovery_assets import apply_reviewed_covers

    parser = argparse.ArgumentParser(description=validate_daily_transition.__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--charts", type=Path, default=Path(__file__).with_name("charts.json"))
    args = parser.parse_args()
    previous = json.loads(args.previous.read_text(encoding="utf-8"))
    candidate = json.loads(args.candidate.read_text(encoding="utf-8"))
    candidate["artwork"] = {}
    candidate["artworkSources"] = {}
    apply_reviewed_covers(candidate)
    validate_daily_transition(previous, candidate)
    validate_discover10_separation(candidate, json.loads(args.charts.read_text(encoding="utf-8")))
