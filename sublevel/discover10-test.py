import copy
import unittest
from discover10 import validate_discover10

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

if __name__=="__main__": unittest.main()
