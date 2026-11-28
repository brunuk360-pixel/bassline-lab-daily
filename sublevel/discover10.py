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
    assert set(rooms) <= genres, "Unknown Discover 10 room"
    for genre, edition in rooms.items():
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
    print("Discover 10 validated:", len(rooms), "dated rooms;", len(genres)-len(rooms), "legacy rooms", flush=True)
    return feed
