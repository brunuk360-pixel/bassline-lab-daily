"""Validate dated editorial room editions against the permanent recording catalogue."""
from datetime import date
from urllib.parse import urlparse
from discovery_assets import trusted_cover_url

def https(value):
    if not isinstance(value, str): return False
    try:
        p = urlparse(value)
        return p.scheme == "https" and bool(p.hostname) and not p.username and not p.password
    except ValueError:
        return False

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
