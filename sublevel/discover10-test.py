import copy
import unittest
from discover10 import validate_daily_transition, validate_discover10, validate_discover10_separation

def fixture():
    ids = [f"track-{i}" for i in range(11)]
    items = [[id, f"Title {i}", f"Artist {i}", "2026-01-01", "House", "Discovery track", f"https://example.bandcamp.com/track/{id}", "Listening note"] for i,id in enumerate(ids)]
    art = {id: f"https://f4.bcbits.com/img/{i}.jpg" for i,id in enumerate(ids)}
    reviews = {row[0]: {"title": row[1], "artist": row[2], "releaseUrl": row[6], "art": art[row[0]], "source": row[6]} for row in items}
    return {"nativeCatalogue": [{"genre": "House"}], "items":items, "artwork":art, "reviewedArtwork":reviews, "discover10":{"version":1,"rooms":{"House":{"date":"2026-01-01","ids":ids[:10]}}}}

class Discover10Tests(unittest.TestCase):
    def test_valid_rotation_keeps_previous_record(self):
        d=fixture()
        validate_discover10(d)
        old=d["items"][0].copy()
        d["discover10"]["rooms"]["House"]["ids"]= [r[0] for r in d["items"][1:]]
        validate_discover10(d)
        self.assertEqual(d["items"][0],old)
    def test_daily_transition_preserves_recording_data_and_archive(self):
        previous = fixture()
        previous["trackMetrics"] = [{"title": "Title 0", "bpm": 120}]
        previous["trackDetails"] = {"track-0": {"duration": "3:12"}}
        candidate = copy.deepcopy(previous)
        old = candidate["discover10"]["rooms"]["House"]
        candidate["discover10"]["archive"] = {"House": [old]}
        new_ids = []
        for row in previous["items"][:10]:
            new = [f"new-{row[0]}", f"New {row[1]}", *row[2:]]
            new[6] += "-new"
            key = new[0]
            cover = previous["reviewedArtwork"][row[0]]["art"].replace(".jpg", "-new.jpg")
            candidate["items"].append(new)
            candidate["artwork"][key] = cover
            candidate["reviewedArtwork"][key] = {
                "title": new[1], "artist": new[2], "releaseUrl": new[6], "art": cover, "source": new[6],
            }
            new_ids.append(key)
        candidate["discover10"]["rooms"]["House"] = {"date": "2026-01-02", "ids": new_ids}
        validate_daily_transition(previous, candidate)
        for field in ("archive", "trackDetails", "trackMetrics", "reviewedArtwork"):
            broken = copy.deepcopy(candidate)
            if field == "archive":
                del broken["discover10"]["archive"]
            else:
                del broken[field]
            with self.subTest(field=field), self.assertRaises(AssertionError):
                validate_daily_transition(previous, broken)
        candidate["discover10"]["rooms"]["House"]["ids"][0] = "track-0"
        with self.assertRaisesRegex(AssertionError, "already featured"):
            validate_daily_transition(previous, candidate)

    def test_current_picks_exclude_chart_recordings(self):
        d = fixture()
        charts = {"charts": [{"id": "house", "rows": [
            {"title": "TITLE 0 (Original Mix)", "artist": "artist 0"},
        ]}]}
        with self.assertRaisesRegex(AssertionError, "Top 10"):
            validate_discover10_separation(d, charts)
        d["discover10"]["archive"] = {"House": [copy.deepcopy(d["discover10"]["rooms"]["House"])]}
        d["discover10"]["rooms"]["House"] = {"date": "2026-01-02", "ids": [r[0] for r in d["items"][1:]]}
        validate_discover10_separation(d, charts)

    def test_provider_identity_and_cross_genre_repeats_are_detected(self):
        d = fixture()
        d["reviewedEmbeds"] = {"track-0": {"source": "https://music.apple.com/gb/album/item/123?i=456"}}
        charts = {"charts": [{"id": "another-room", "rows": [
            {"title": "Different store title", "artist": "Different credit",
             "embedUrl": "https://music.apple.com/us/album/other/789?i=456"},
        ]}]}
        with self.assertRaisesRegex(AssertionError, "another-room"):
            validate_discover10_separation(d, charts)
        d["discover10"]["rooms"]["Soul"] = copy.deepcopy(d["discover10"]["rooms"]["House"])
        with self.assertRaisesRegex(AssertionError, "Soul"):
            validate_discover10_separation(d, {})

    def test_reject_stale_cover(self):
        d=fixture()
        d["reviewedArtwork"]["track-0"]=copy.deepcopy(d["reviewedArtwork"]["track-1"])
        with self.assertRaises(AssertionError): validate_discover10(d)
    def test_reject_incomplete(self):
        d=fixture()
        d["discover10"]["rooms"]["House"]["ids"].pop()
        with self.assertRaises(AssertionError): validate_discover10(d)
    def test_reject_duplicate(self):
        d=fixture()
        d["discover10"]["rooms"]["House"]["ids"][0]="track-1"
        with self.assertRaises(AssertionError): validate_discover10(d)
    def test_reject_missing_artwork(self):
        d=fixture()
        del d["artwork"]["track-0"]
        with self.assertRaises(AssertionError): validate_discover10(d)
    def test_legacy_room_preserved(self):
        d=fixture()
        del d["discover10"]
        self.assertEqual(validate_discover10(d)["rooms"],{})

    def test_archived_edition_retains_record_ids(self):
        d=fixture()
        d["discover10"]["archive"]={"House":[{"date":"2026-01-01","ids":[r[0] for r in d["items"][:10]]}]}
        d["discover10"]["rooms"]["House"]={"date":"2026-01-02","ids":[r[0] for r in d["items"][1:]]}
        validate_discover10(d)
        self.assertIn("track-0",d["discover10"]["archive"]["House"][0]["ids"])
    def test_reject_duplicate_archive_dates(self):
        d=fixture()
        old=copy.deepcopy(d["discover10"]["rooms"]["House"])
        d["discover10"]["archive"]={"House":[old,old]}
        with self.assertRaises(AssertionError): validate_discover10(d)
    def test_weekly_guest_genre_retained(self):
        d=fixture()
        d["discover10"]["weeks"]={"2026-01-05":["Deep House"],"2026-01-12":["Acid House"]}
        edition=d["discover10"]["rooms"].pop("House")
        edition["date"]="2026-01-05"
        d["discover10"]["archive"]={"Deep House":[edition]}
        for row in d["items"]: row[4]="Deep House"
        validate_discover10(d)

if __name__=="__main__": unittest.main()
