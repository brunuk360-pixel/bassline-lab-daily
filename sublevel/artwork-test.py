import io,json,unittest
from unittest.mock import patch
from discovery_assets import spotify_thumbnail
class Response(io.BytesIO):
    def __init__(self,data,mime):
        super().__init__(data);self.headers={"Content-Type":mime}
class ArtworkTests(unittest.TestCase):
    source="https://open.spotify.com/track/5XDOInNwslPcQM8xv2rUkL"
    def meta(self,title="Raindance",art="https://i.scdn.co/image/abc123"):
        return Response(json.dumps({"provider_name":"Spotify","title":title,"thumbnail_url":art}).encode(),"application/json")
    def test_exact_title_and_provider(self):
        with patch("discovery_assets.urlopen",side_effect=[self.meta(),Response(b"image bytes 123456789","image/jpeg")]):
            self.assertEqual(spotify_thumbnail(self.source,"RAINDANCE"),"https://i.scdn.co/image/abc123")
    def test_mismatch_never_fetches_image(self):
        with patch("discovery_assets.urlopen",return_value=self.meta("Raindance - Remix")) as fetch:
            self.assertEqual(spotify_thumbnail(self.source,"RAINDANCE"),"")
            self.assertEqual(fetch.call_count,1)
    def test_untrusted_host(self):
        with patch("discovery_assets.urlopen",return_value=self.meta(art="https://i.scdn.co.evil.test/image/abc")) as fetch:
            self.assertEqual(spotify_thumbnail(self.source,"RAINDANCE"),"")
            self.assertEqual(fetch.call_count,1)
    def test_no_generic_search_sources(self):
        with patch("discovery_assets.urlopen") as fetch:
            self.assertEqual(spotify_thumbnail("https://open.spotify.com/search/raindance","RAINDANCE"),"")
            fetch.assert_not_called()
from embed_sources import Page,identity
from html import escape
class BandcampIdentityTests(unittest.TestCase):
    def props(self,kind,ident):
        return '<meta name="bc-page-properties" content="'+escape(json.dumps({"item_type":kind,"item_id":ident}),quote=True)+'">'
    def check(self,markup,kind="album"):
        page=Page();page.feed(markup)
        return identity(page,"https://artist.bandcamp.com/"+kind+"/release")
    def test_album(self):
        self.assertEqual(self.check(self.props("a",12345)),("album","12345"))
    def test_track(self):
        self.assertEqual(self.check(self.props("t",456),"track"),("track","456"))
    def test_wrong_kind(self):
        self.assertIsNone(self.check(self.props("t",123)))
    def test_conflict(self):
        self.assertIsNone(self.check(self.props("a",123)+'<meta property="og:video" content="https://bandcamp.com/EmbeddedPlayer/album=456/size=large/">'))
    def test_agreement(self):
        self.assertEqual(self.check(self.props("a",123)+'<meta property="og:video" content="https://bandcamp.com/EmbeddedPlayer/album=123/size=large/">'),("album","123"))
    def test_invalid(self):
        for value in (0,-1,"abc","123/track=4",True,None):
            self.assertIsNone(self.check(self.props("a",value)))
    def test_legacy(self):
        self.assertEqual(self.check('<div data-tralbum="'+escape(json.dumps({"current":{"item_type":"a","id":987}}),quote=True)+'"></div>'),("album","987"))
from discovery_assets import apply_reviewed_covers,cover_manifest,trusted_cover_url
class CoverManifestTests(unittest.TestCase):
    def setUp(self):
        self.url="https://artist.bandcamp.com/album/record"
        self.art="https://f4.bcbits.com/img/a123_16.jpg"
        self.data={"items":[["record","Record","Artist","2026-11-27","Techno","New release",self.url]],"artwork":{},"artworkSources":{},"reviewedArtwork":{"record":{"title":"Record","artist":"Artist","releaseUrl":self.url,"art":self.art,"source":self.url}}}
    def test_survives_failed_lookup(self):
        apply_reviewed_covers(self.data)
        self.assertEqual(self.data["artwork"]["record"],self.art)
        self.assertEqual(cover_manifest(self.data),self.data["reviewedArtwork"])
    def test_changed_identity_rejected(self):
        for field,value in (("title","Other mix"),("artist","Other artist"),("releaseUrl","https://artist.bandcamp.com/album/other")):
            self.setUp()
            self.data["reviewedArtwork"]["record"][field]=value
            apply_reviewed_covers(self.data)
            self.assertEqual(self.data["artwork"],{})
    def test_reviewed_priority(self):
        self.data["artwork"]["record"]="https://f4.bcbits.com/img/a999_16.jpg"
        apply_reviewed_covers(self.data)
        self.assertEqual(self.data["artwork"]["record"],self.art)
    def test_reject_spoofed_hosts(self):
        for url in ("http://i.scdn.co/image/abc","https://evilcoverartarchive.org/a","https://i.scdn.co.evil.test/a","https://bad@i.scdn.co/image/abc"):
            self.assertFalse(trusted_cover_url(url))
        self.assertTrue(trusted_cover_url("https://i.scdn.co/image/abc"))
from discovery_assets import exact_store_title
class StoreTitleTests(unittest.TestCase):
    def test_exact_and_format(self):
        self.assertTrue(exact_store_title("IONIO EP","IONIO EP","album"))
        self.assertTrue(exact_store_title("IONIO - EP","IONIO EP","album"))
        self.assertTrue(exact_store_title("PIMP - EP","PIMP","album"))
    def test_not_a_different_mix(self):
        self.assertFalse(exact_store_title("Bindweed","Bindweed (Limonata Mix)","album"))
        self.assertFalse(exact_store_title("Track - Radio Edit","Track - Extended Mix","song"))
        self.assertFalse(exact_store_title("Track - Single","Track","song"))
from discovery_assets import load_release_covers,get_art
from embed_sources import apple_identity
class ReleaseCoverFetchTests(unittest.TestCase):
    def test_retained_cover_skips_network(self):
        row=["record","Record","Artist","2026-11-27","Techno","New release","https://artist.bandcamp.com/album/record"]
        art="https://f4.bcbits.com/img/a123_16.jpg"
        data={"items":[row],"reviewedArtwork":{"record":{"title":row[1],"artist":row[2],"releaseUrl":row[6],"art":art,"source":row[6]}}}
        with patch("discovery_assets.get_art") as fetch:
            load_release_covers(data)
            fetch.assert_not_called()
        self.assertEqual(data["artwork"]["record"],art)
    def test_changed_release_redirect_rejected(self):
        from unittest.mock import MagicMock
        response=MagicMock()
        response.__enter__.return_value=response
        response.geturl.return_value="https://artist.bandcamp.com/album/different"
        with patch("discovery_assets.urlopen",return_value=response) as fetch:
            self.assertEqual(get_art("https://artist.bandcamp.com/album/record"),"")
            self.assertEqual(fetch.call_count,1)
    def test_exact_artwork_requires_image_response(self):
        from unittest.mock import MagicMock
        response=MagicMock()
        response.__enter__.return_value=response
        response.geturl.return_value="https://artist.bandcamp.com/album/record"
        response.read.return_value=b'<meta property="og:image" content="https://f4.bcbits.com/img/a123_16.jpg">'
        invalid=Response(b"not image content","text/html")
        with patch("discovery_assets.urlopen",side_effect=[response,invalid]):
            self.assertEqual(get_art(response.geturl.return_value),"")
    def test_apple_identity_matches_expected_kind(self):
        base="https://music.apple.com/gb/album/test/123456"
        self.assertEqual(apple_identity(base+"?uo=4","album")["id"],"123456")
        self.assertEqual(apple_identity(base+"?i=654321","track")["id"],"654321")
        for url,kind in [(base,"track"),(base+"?i=654321","album"),(base+"?i=654321&i=123","track"),(base+"?i=","album"),("https://music.apple.com.evil.test/gb/album/test/123","album")]:
            self.assertIsNone(apple_identity(url,kind))
from discovery_assets import chart_apple_jobs,enrich_chart_apple
class ChartEnrichmentTests(unittest.TestCase):
    def feed(self):
        rows=[{"rank":1,"title":"Track","artist":"Artist","url":"https://example.com/track"},{"rank":2,"title":"Other (Extended Mix)","artist":"Artist","url":"https://example.com/other"},{"rank":3,"title":"Unknown","artist":"Unknown Artist"}]
        return {"checked":"2026-11-28","charts":[{"id":"one","rows":rows},{"id":"two","rows":[dict(rows[0])]}]}
    def test_bounded_deduplicated_selection(self):
        feed=self.feed()
        self.assertEqual(len(chart_apple_jobs(feed,1)),1)
        self.assertEqual(set(chart_apple_jobs(feed,20)),{("Artist","Track","song"),("Artist","Other (Extended Mix)","song")})
    def test_cursor_rotates_unresolved_candidates(self):
        feed=self.feed()
        first=chart_apple_jobs(feed,1)
        feed["lookupCursor"]=1
        second=chart_apple_jobs(feed,1)
        self.assertNotEqual(first,second)
        feed["lookupCursor"]=2
        self.assertEqual(chart_apple_jobs(feed,1),first)
        feed["lookupCursor"]=-1
        self.assertEqual(chart_apple_jobs(feed,1),first)
    def test_editorial_priority_respects_bound_and_exact_identity(self):
        feed=self.feed()
        feed["charts"][1]["rows"].append({"rank":2,"title":"Third track","artist":"Third artist"})
        feed["lookupPriority"]=["two"]
        selected=chart_apple_jobs(feed,2)
        self.assertEqual(set(selected),{("Artist","Track","song"),("Third artist","Third track","song")})
        self.assertEqual(len(selected),2)
    def test_exact_identity_applied_without_overwriting(self):
        feed=self.feed()
        feed["charts"][0]["rows"][0]["embedUrl"]="https://open.spotify.com/track/5XDOInNwslPcQM8xv2rUkL"
        art="https://is1-ssl.mzstatic.com/image/thumb/test/400x400bb.jpg"
        player="https://music.apple.com/gb/album/track/123?i=456"
        with patch("discovery_assets.apple_cover",side_effect=lambda s:(art,player) if s[1]=="Track" else ("","")):
            enrich_chart_apple(feed)
        one,two=feed["charts"]
        self.assertEqual(one["rows"][0]["art"],art)
        self.assertTrue(one["rows"][0]["embedUrl"].startswith("https://open.spotify.com/"))
        self.assertEqual(two["rows"][0]["embedUrl"],player)
        self.assertNotIn("art",one["rows"][1])
    def test_wrong_source_kind_rejected(self):
        feed=self.feed()
        with patch("discovery_assets.apple_cover",return_value=("https://is1-ssl.mzstatic.com/test.jpg","https://music.apple.com/gb/album/track/123")):
            enrich_chart_apple(feed)
        self.assertTrue(all(not r.get("art") and not r.get("embedUrl") for c in feed["charts"] for r in c["rows"]))
from discovery_assets import enrich_native_apple
class NativeDiscoverCoverTests(unittest.TestCase):
    art="https://is1-ssl.mzstatic.com/image/thumb/test/400x400bb.jpg"
    source="https://music.apple.com/gb/album/track/123?i=456"
    def fixture(self):
        rows=[{"title":"Track "+str(i),"artist":"Artist "+str(i),"genre":"Techno" if i<3 else "House","originalUrl":"https://music.youtube.com/search?q="+str(i)} for i in range(6)]
        return {"nativeCatalogue":rows,"discoverCoverPriority":["Techno"],"reviewedNativeEmbeds":[dict(rows[0])],"reviewedNativeApple":[{**rows[1],"source":self.source}],"discoverNativeCovers":{}}
    def test_priority_covers_include_video_and_apple_rows_within_budget(self):
        data=self.fixture()
        with patch("discovery_assets.apple_cover",return_value=(self.art,self.source)) as fetch,patch("discovery_assets.time.sleep"),patch("builtins.print") as logs:
            enrich_native_apple(data,limit=4)
        self.assertEqual(fetch.call_count,4)
        self.assertEqual(set(c.args[0][1] for c in fetch.call_args_list[:2]),{"Track 0","Track 1"})
        self.assertEqual(sum(str(c.args[0]).startswith("SUBLEVEL_DISCOVER_COVER ") for c in logs.call_args_list),2)
        self.assertEqual(len([m for m in data["reviewedNativeApple"] if m["originalUrl"]==data["nativeCatalogue"][1]["originalUrl"]]),1)
    def test_retained_exact_cover_skips_priority_and_invalid_cover_not_logged(self):
        data=self.fixture()
        row=data["nativeCatalogue"][0]
        data["discoverNativeCovers"][row["originalUrl"]]={**row,"art":self.art,"source":self.source}
        with patch("discovery_assets.apple_cover",return_value=("https://invalid.example/art.jpg",self.source)) as fetch,patch("discovery_assets.time.sleep"),patch("builtins.print") as logs:
            enrich_native_apple(data,limit=4)
        self.assertEqual(fetch.call_count,4)
        self.assertNotIn("Track 0",[c.args[0][1] for c in fetch.call_args_list])
        self.assertFalse(any(str(c.args[0]).startswith("SUBLEVEL_DISCOVER_COVER ") for c in logs.call_args_list))
if __name__=="__main__":unittest.main()
