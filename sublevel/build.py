"""Build the existing SUBLEVEL site without replacing its original HTML or scripts."""
import os
import pathlib
import re

keys = sorted(k for k in os.environ if k.startswith("CRATE_SITE_"))
data = "".join(os.environ[k] for k in keys).encode("utf-8")
assert len(data) == 1091253, "Unexpected original site size; refusing to publish"
for marker in (b"brand-stage", b"masthead-issue", b"crate-header-tools", b"SUBLEVEL"):
    assert marker in data, "Expected site marker missing"
css = r"""html body .shell header.top.home-masthead .brand-stage { padding-bottom:0!important; }
html body .shell header.top.home-masthead .brand-stage::after { content:none!important;display:none!important; }
html body .shell header.top.home-masthead > .masthead-issue { grid-area:2 / 1!important;align-self:end!important; position:relative!important; z-index:4!important; background:transparent!important; margin:0 8px 4px!important; }
@media(max-width:600px){html body .shell header.top.home-masthead > .masthead-issue { grid-template-columns:auto minmax(0,1fr) auto auto!important; margin:0 5px 4px!important;padding:0 3px!important; font-size:clamp(8px,2.15vw,12px)!important;letter-spacing:0!important; }html body .shell header.top.home-masthead > .masthead-issue > span,html body .shell header.top.home-masthead > .masthead-issue > button{padding-inline:3px!important;gap:3px!important;}}
html body .shell header.top > .crate-header-tools { min-height: 36px!important; padding: 2px 12px!important; gap: 6px!important; }
html body .shell header.top > .crate-header-tools > button, html body .shell header.top > .crate-header-tools .account-trigger { min-height: 28px!important; height: 28px!important; padding: 3px 8px!important; font-size: 10px!important; line-height: 1.2!important; gap: 4px!important; }
html body .shell header.top > .crate-header-tools > button svg, html body .shell header.top > .crate-header-tools .account-trigger svg { width: 14px!important; height: 14px!important; flex: 0 0 14px!important; }
html body .shell header.top > .crate-header-tools .account-trigger i { font-size: 9px!important; }
@media(min-width:601px){html body .shell header.top > .crate-header-tools { min-height: 40px!important; padding-inline: 20px!important; }html body .shell header.top > .crate-header-tools > button, html body .shell header.top > .crate-header-tools .account-trigger {height:32px!important;min-height:32px!important;font-size:11px!important; padding-inline:10px!important;} }

/* SUBLEVEL: cohesive geometric typography and crisp masthead */
:root {
  --sublevel-type: "Space Grotesk","DM Sans",Arial,sans-serif;
  --crate-heading: var(--sublevel-type);
  --crate-reading: var(--sublevel-type);
  --crate-meta: var(--sublevel-type);
  --sublevel-serif: var(--sublevel-type);
  --ed-title: var(--sublevel-type);
}
html body, html body :is(button,input,select,textarea),
html body .shell, html body #app, html body #app .night-home {
  font-family: var(--sublevel-type)!important;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
html body #app :is(h1,h2,h3,h4),
html body #app .night-home :is(.night-banner h1,.night-feature-copy h3),
html body #app .roomhead .roomcopy h1,
html body #app .subhero h2,
html body #app .ed-intro .ed-intro-title {
  font-family: var(--sublevel-type)!important;
  font-weight: 700!important;
  font-style: normal!important;
  letter-spacing: -.035em!important;
}
html body #app .night-home .night-banner h1 :is(em,span) {
  font-family: var(--sublevel-type)!important;
  font-style: normal!important;
  font-weight: 700!important;
}
html body #app :is(.genre-sleeve .genre-name,.motion-title,.sleeve-name,.home-mood-label,.tracktitle strong,.trackline b,.news-copy b,.night-tile b) {
  font-family: var(--sublevel-type)!important;
}
html body #app .genre-sleeve .genre-name {
  font-style: normal!important;
  font-weight: 700!important;
  letter-spacing: -.025em!important;
}
html body #app .night-home .night-label {
  font-family: var(--sublevel-type)!important;
  font-weight: 600!important;
  letter-spacing: .12em!important;
}
/* Artwork is a native-resolution raster background with the approved logo baked in.
   Brighten only this artwork, not its live interface text. No blur or zoom. */
html body .shell header.top .brand-stage {
  filter: brightness(1.16) saturate(1.05)!important;
  transform: none!important;
  image-rendering: auto!important;
}
html body .shell header.top .logo {
  transform: none!important;
  filter: none!important;
}
html body .shell header.top > .masthead-issue,
html body .shell header.top > .masthead-issue :is(span,button),
html body .shell header.top > .crate-header-tools :is(button,.account-trigger) {
  font-family: var(--sublevel-type)!important;
  font-weight: 600!important;
  filter: none!important;
  text-shadow: none!important;
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}
html body .shell header.top > .masthead-issue {
  backdrop-filter: none!important;
  font-variant-numeric: tabular-nums;
}
@media(max-width:600px) {
  html body .shell header.top.home-masthead > .masthead-issue {gap:3px!important;min-height:24px!important;white-space:nowrap!important;}
  html body .shell header.top.home-masthead > .masthead-issue button {font-size:inherit!important;min-height:24px!important;}
  html body .shell header.top.home-masthead > .masthead-issue svg {width:12px!important;height:12px!important;}
}

/* Editorial homepage: use imagery, spacing and hierarchy instead of card frames. */
html body #app .night-home .ed-quick-listen,
html body #app .night-home .ed-resume {display:none!important;}
html body #app .night-home .ed-lead {display:block!important;grid-template-columns:minmax(0,1fr)!important;margin:0 0 10px!important;gap:0!important;}
html body #app .night-home :is(.night-section,.motion-section,.ed-rotation,.press-news-panel,.news-list,.night-tools,.night-tool-group,.motion-highlights) {
  border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;
}
html body #app .night-home :is(.night-banner,.night-feature,.night-tile) {
  border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;
}
html body #app .night-home :is(.night-banner,.night-feature)::after {
  background:linear-gradient(90deg,#080e10ed 0%,#080e10a6 38%,#080e1010 85%),
    linear-gradient(0deg,#080e10 0%,transparent 25%,transparent 78%,#080e105e 100%)!important;
}
html body #app .night-home .night-banner {min-height:clamp(145px,34vw,230px)!important;}
html body #app .night-home .stream-listen .night-feature {min-height:clamp(96px,24vw,154px)!important;}
html body #app .night-home :is(.night-cta,.night-play) {border:0!important;box-shadow:none!important;background:transparent!important;backdrop-filter:none!important;color:#e9f4f0!important;}
html body #app .night-home > :is(.night-section,.motion-section) {margin:18px 0 0!important;padding:0!important;}
html body #app .night-home > .stream-listen {margin-top:0!important;}
html body #app .night-home .ed-record {border:0!important;background:transparent!important;box-shadow:none!important;padding:10px 0!important;}
html body #app .night-home .stream-moods .night-edits {gap:10px!important;}
html body #app .night-home .stream-moods .night-tile {border:0!important;border-radius:0!important;box-shadow:none!important;}
html body #app .night-home .stream-moods .night-tile::after {background:linear-gradient(0deg,#080e10 0%,#080e10a0 36%,transparent 85%)!important;}
html body #app .night-home :is(.news-item,.news-feature,.motion-highlight,.night-tool-group button) {
  border:0!important;border-radius:0!important;box-shadow:none!important;background-color:transparent!important;
}
html body #app .night-home :is(.night-tool-group button,.news-item):not(:last-child) {border-bottom:1px solid rgba(190,210,205,.11)!important;}
html body #app .night-home :is(.night-heading,.motion-title,.home-mood-label) {margin-bottom:9px!important;}
html body #app .night-home button:focus-visible {outline:2px solid #79c7b6!important;outline-offset:-2px;}
@media(min-width:761px){
  html body #app .night-home > :is(.night-section,.motion-section) {margin-top:24px!important;}
  html body #app .night-home > .stream-listen {margin-top:0!important;}
}
"""
patch = ('<style id="sublevel-banner-layout-v1">\n' + css + '</style>\n').encode()
assert b'id="sublevel-banner-layout-v1"' not in data
data, count = re.subn(br"</head\s*>", lambda m: patch + m.group(0), data, count=1, flags=re.I)
assert count == 1, "Missing HTML head"

# Add the magazine reader without modifying existing navigation or article copy.
import json
from magazine_images import assets
try:
    photo_index=assets(data)
except Exception as exc:
    print("Magazine source images unavailable:",type(exc).__name__)
    photo_index={}
root=pathlib.Path(__file__).resolve().parent
mag_css=(root/"magazine.css").read_text(encoding="utf-8")
mag_js=(root/"magazine.js").read_text(encoding="utf-8")
photo_json=json.dumps(photo_index,ensure_ascii=True).replace("<",r"\u003c")
mag_patch=('<style id="sublevel-magazine">'+mag_css+'</style>').encode("utf-8")
data, n=re.subn(br"</head\s*>",lambda m:mag_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
reader=('<script>window.__sublevelMagazineImages='+photo_json+';</script><script>'+mag_js+'</script>').encode("utf-8")
data,n=re.subn(br"</body\s*>",lambda m:reader+m.group(0),data,count=1,flags=re.I)
assert n==1


# Editorial UX upgrades: layer on the existing site, preserving data and interactions.
editorial_css=(root/"editorial.css").read_text(encoding="utf-8")
editorial_js=(root/"editorial.js").read_text(encoding="utf-8")
editorial_patch=('<style id="sublevel-editorial-v2">'+editorial_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:editorial_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
editorial_script=('<script>'+editorial_js+'</script>').encode("utf-8")
data,n=re.subn(br"</body\s*>",lambda m:editorial_script+m.group(0),data,count=1,flags=re.I)
assert n==1


from section_photos import install_photos
section_css=install_photos("crate-public")
section_patch=('<style id="sublevel-section-photography">'+section_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:section_patch+m.group(0),data,count=1,flags=re.I)
assert n==1


# Chosen record design, applied last to override legacy card dimensions.
record_css=(root/"record-feature.css").read_text(encoding="utf-8")
assert b"ed-record" in data
record_patch=('<style id="sublevel-record-concept-02">'+record_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:record_patch+m.group(0),data,count=1,flags=re.I)
assert n==1


# Final shared visual system, after all older section overrides.
coherence_css=(root/"coherence.css").read_text(encoding="utf-8")
coherence_patch=('<style id="sublevel-coherent-edition">'+coherence_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:coherence_patch+m.group(0),data,count=1,flags=re.I)
assert n==1


# Track dossier enhancements, preserving the underlying track controls and data.
dossier_css=(root/"track-dossier.css").read_text(encoding="utf-8")
dossier_js=(root/"track-dossier.js").read_text(encoding="utf-8")
dossier_patch=('<style id="sublevel-track-dossiers">'+dossier_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:dossier_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
dossier_script=('<script>'+dossier_js+'</script>').encode("utf-8")
data,n=re.subn(br"</body\s*>",lambda m:dossier_script+m.group(0),data,count=1,flags=re.I)
assert n==1


# Source-linked editorial research, independent of original track data.
research_css=(root/"research-edition.css").read_text(encoding="utf-8")
research_js=(root/"research-edition.js").read_text(encoding="utf-8")
research_patch=('<style id="sublevel-research-edition">'+research_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:research_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
research_script=('<script>'+research_js+'</script>').encode("utf-8")
data,n=re.subn(br"</body\s*>",lambda m:research_script+m.group(0),data,count=1,flags=re.I)
assert n==1


# Connected discovery rooms: curated release sources, artwork and on-device library.
from discovery_assets import load_discovery,fill_embed_covers,fill_chart_covers
import shutil
import subprocess
import sys
subprocess.run([sys.executable,str(root/"artwork-test.py")],check=True)
subprocess.run([sys.executable,str(root/"unsigned"/"test_backup_operator.py")],check=True)
discovery=load_discovery(root)
from discover10 import validate_discover10, validate_discover10_separation
subprocess.run([sys.executable,str(root/"discover10-test.py")],check=True)
validate_discover10(discovery)
chart_feed=json.loads((root/"charts.json").read_text(encoding="utf-8"))
validate_discover10_separation(discovery, chart_feed)
assert len(discovery["items"])>=10
ids=[row[0] for row in discovery["items"]]
assert len(ids)==len(set(ids)), "Duplicate discovery IDs"
assert all(row[6].startswith("https://") for row in discovery["items"])
from datetime import date
import re
from urllib.parse import quote
native_sources=discovery.get("reviewedNativeEmbeds",[])
native_seen=set()
for item in native_sources:
    assert item["title"].strip() and item["artist"].strip()
    expected="https://music.youtube.com/search?q="+quote(item["artist"]+" "+item["title"],safe="~!*'()")
    assert item["originalUrl"]==expected and expected not in native_seen,"Invalid or duplicate native track identity"
    native_seen.add(expected)
    assert re.fullmatch(r"https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}",item["source"]),"Invalid native reviewed video"
    assert item["evidence"].strip() and date.fromisoformat(item["checked"])
print("Reviewed native editorial video sources:",len(native_sources))
# The catalogue is derived from the browser audit of the original genre rows.
# Do not substitute results from another remix, artist or search identity.
native_catalogue=discovery.get("nativeCatalogue",[])
native_catalogue_urls=set()
for row in native_catalogue:
    assert all(row[k].strip() for k in ("genre","title","artist"))
    expected="https://music.youtube.com/search?q="+quote(row["artist"]+" "+row["title"],safe="~!*'()")
    assert row["originalUrl"]==expected and expected not in native_catalogue_urls
    native_catalogue_urls.add(expected)
from discovery_assets import enrich_native_apple
enrich_native_apple(discovery)

for key,fact in discovery.get("releaseFacts",{}).items():
    row=next((r for r in discovery["items"] if r[0]==key),None)
    assert row and (fact["title"],fact["artist"],fact["source"])==(row[1],row[2],row[6]),"Release fact identity mismatch"
    assert fact["source"].startswith("https://") and date.fromisoformat(fact["checked"])
    assert 1<=len(fact["tracks"])<=80
    assert all(len(t)==2 and t[0].strip() and re.fullmatch(r"\d+:[0-5]\d",t[1]) for t in fact["tracks"]),"Invalid source track duration"
print("Source-reviewed release tracklists:",len(discovery.get("releaseFacts",{})))
for key, story in discovery.get("dailyEditorial",{}).items():
    row=next((r for r in discovery["items"] if r[0]==key),None)
    assert row and (story["title"],story["artist"],story["releaseSource"])==(row[1],row[2],row[6]),"Daily editorial identity mismatch"
    assert all(story[k].strip() for k in ("artistContext","releaseContext","listenFor"))
    assert story["artistSource"].startswith("https://") and date.fromisoformat(story["checked"])
print("Source-reviewed Daily Dig stories:",len(discovery.get("dailyEditorial",{})))
upcoming=discovery.get("upcomingReleases",[])
upcoming_ids=set()
for item in upcoming:
    assert item["id"] not in upcoming_ids and item["id"] not in ids, "Duplicate or mixed upcoming release"
    upcoming_ids.add(item["id"])
    assert all(item[k].strip() for k in ("id","title","artist","genre"))
    assert date.fromisoformat(item["date"]) and date.fromisoformat(item["checked"])
    assert re.fullmatch(r"https://[a-z0-9-]+\.bandcamp\.com/(?:album|track)/[a-z0-9-]+",item["url"]), "Unverified pre-order source format"
print("Source-reviewed upcoming releases:",len(upcoming))



assert all(set(profile[3]).issubset(ids) for profile in discovery["profiles"])
assert all(edge["from"] in ids and edge["to"] in ids and edge["type"] in ("Sample","Remix") and edge["source"].startswith("https://") for edge in discovery.get("connections",[])), "Invalid discovery relationship"
print("Discovery relationships validated:",len(discovery.get("connections",[])))
for event in discovery.get("events",[]):
    assert len(event) in (3,4) and date.fromisoformat(event[0])
    if event[2]:
        record=next((r for r in discovery["items"] if r[0]==event[2]),None)
        assert record and record[1]==event[1],"Archive release identity mismatch"
    else:
        assert len(event)==4 and event[3].startswith("https://"),"Archive event requires an independent source"

discovery_css=(root/"discovery.css").read_text(encoding="utf-8")
discovery_js=(root/"discovery.js").read_text(encoding="utf-8")
listening_js=(root/"listening-state.js").read_text(encoding="utf-8")
if shutil.which("node"):
    subprocess.run(["node","--check",str(root/"discovery.js")],check=True)
    print("Discovery JavaScript syntax validated.")
    subprocess.run(["node",str(root/"discovery-test.cjs")],check=True)
    subprocess.run(["node","--check",str(root/"listening-state.js")],check=True)
    subprocess.run(["node",str(root/"listening-test.cjs")],check=True)
    subprocess.run(["node",str(root/"library-test.cjs")],check=True)
discovery_json=json.dumps(discovery,ensure_ascii=True).replace("<",r"\u003c")
discovery_patch=('<style id="sublevel-discovery">'+discovery_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:discovery_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
from embed_sources import resolve_embeds
embeds=resolve_embeds(discovery)
fill_embed_covers(discovery,embeds)
video_index=json.loads((root/"video-library.json").read_text(encoding="utf-8"))
for artist,title,video,label in video_index["videos"]:
    assert artist and title and re.fullmatch(r"[A-Za-z0-9_-]{11}",video)
discovery["videoLibrary"]=video_index["videos"]
discovery["archiveTracks"]=video_index["archive"]
print("Additional YouTube recordings:",len(discovery["videoLibrary"]))
discovery_json=json.dumps(discovery,ensure_ascii=True).replace("<",r"\u003c")
embed_json=json.dumps(embeds,ensure_ascii=True).replace("<",r"\u003c")
player_js=(root/"player.js").read_text(encoding="utf-8")
metrics_js=(root/"track-metrics.js").read_text(encoding="utf-8")
metrics_seen=set()
for row in discovery.get("trackMetrics",[]):
    identity=(row["title"].strip().casefold(),row["artist"].strip().casefold())
    assert all(identity) and identity not in metrics_seen
    metrics_seen.add(identity)
    assert row["bpm"] is None or isinstance(row["bpm"],(int,float)) and 20<=row["bpm"]<=300
    assert row["key"] is None or re.fullmatch(r"[A-G][♯♭#b]? (?:major|minor)",row["key"])
    assert row["source"].startswith("https://") and row["method"] in ("catalogue estimate","measured")
    assert date.fromisoformat(row["checked"])
print("Reviewed BPM/key records:",len(metrics_seen))

player_css=(root/"player.css").read_text(encoding="utf-8")
if shutil.which("node"):
    subprocess.run(["node","--check",str(root/"player.js")],check=True)
    subprocess.run(["node","--check",str(root/"track-metrics.js")],check=True)
    subprocess.run(["node",str(root/"player-test.cjs")],check=True)
data,n=re.subn(br"</head\s*>",lambda m:('<style id="sublevel-player">'+player_css+'</style>').encode("utf-8")+m.group(0),data,count=1,flags=re.I)
assert n==1
discovery_script=('<script>window.__slDiscovery='+discovery_json+';window.__slEmbeds='+embed_json+';</script><script>'+metrics_js+'</script><script>'+player_js+'</script><script>'+listening_js+'</script><script>'+discovery_js+'</script>').encode("utf-8")
data,n=re.subn(br"</body\s*>",lambda m:discovery_script+m.group(0),data,count=1,flags=re.I)
assert n==1
print("Discovery catalogue validated:",len(ids),"entries;",len(discovery["profiles"]),"artist profiles.")


# Final visual navigation pass; preserve the existing editorial content and actions.
edition_css=(root/"edition-navigation.css").read_text(encoding="utf-8")
edition_js=(root/"edition-navigation.js").read_text(encoding="utf-8")
if shutil.which("node"):
    for script in ("edition-navigation.js","track-dossier.js","research-edition.js"):
        subprocess.run(["node","--check",str(root/script)],check=True)
edition_patch=('<style id="sublevel-edition-navigation">'+edition_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:edition_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
data,n=re.subn(br"</body\s*>",lambda m:('<script>'+edition_js+'</script>').encode("utf-8")+m.group(0),data,count=1,flags=re.I)
assert n==1
print("Editorial contents navigation and compact magazine strip included.")

# Link the verified, separately hosted community beta. No credentials or
# shared-account assumptions in the magazine's static HTML.
unsigned_css=(root/"unsigned-entry.css").read_text(encoding="utf-8")
unsigned_js=(root/"unsigned-entry.js").read_text(encoding="utf-8")
if shutil.which("node"):
    subprocess.run(["node","--check",str(root/"unsigned-entry.js")],check=True)
    subprocess.run(["node",str(root/"unsigned-entry-test.cjs")],check=True)
unsigned_patch=('<style id="sublevel-unsigned-entry">'+unsigned_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:unsigned_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
data,n=re.subn(br"</body\s*>",lambda m:('<script>'+unsigned_js+'</script>').encode("utf-8")+m.group(0),data,count=1,flags=re.I)
assert n==1
print("Unsigned beta entry included; community accounts remain separate.")

# Source-dated chart data is separate from editorial picks.
from datetime import date
assert date.fromisoformat(chart_feed["checked"])
chart_ids=set()
for chart in chart_feed["charts"]:
    assert chart["id"] not in chart_ids
    chart_ids.add(chart["id"])
    assert chart["status"] in ("verified","snapshot","weekly")
    if chart["status"]=="weekly":
        assert date.fromisoformat(chart["through"])<=date.fromisoformat(chart["published"])<=date.fromisoformat(chart["checked"])
    assert chart["url"].startswith("https://")
    assert date.fromisoformat(chart["checked"])
    if chart.get("through"):
        assert date.fromisoformat(chart["from"])<=date.fromisoformat(chart["through"])
    assert [r["rank"] for r in chart["rows"]]==list(range(1,11)), "Chart must include exactly ranks 1–10"
    assert len({(r["title"].casefold(),r["artist"].casefold()) for r in chart["rows"]})==10
    assert all(r["title"].strip() and r["artist"].strip() and all(r.get(k,"https://").startswith("https://") for k in ("url","art")) for r in chart["rows"])
for source in chart_feed["sources"]:
    assert source[1].startswith("https://")
    assert len(source)==2 or source[2] in chart_ids
fill_chart_covers(chart_feed)
validate_discover10_separation(discovery, chart_feed)
chart_css=(root/"charts.css").read_text(encoding="utf-8")
chart_js=(root/"charts.js").read_text(encoding="utf-8")
if shutil.which("node"):
    subprocess.run(["node","--check",str(root/"charts.js")],check=True)
    subprocess.run(["node",str(root/"charts-test.cjs")],check=True)
chart_patch=('<style id="sublevel-charts">'+chart_css+'</style>').encode("utf-8")
data,n=re.subn(br"</head\s*>",lambda m:chart_patch+m.group(0),data,count=1,flags=re.I)
assert n==1
chart_json=json.dumps(chart_feed,ensure_ascii=True).replace("<",r"\u003c")
chart_script=('<script>window.__slCharts='+chart_json+';</script><script>'+chart_js+'</script>').encode("utf-8")
data,n=re.subn(br"</body\s*>",lambda m:chart_script+m.group(0),data,count=1,flags=re.I)
assert n==1
print("Chart feed validated:",len(chart_feed["charts"]),"complete snapshots;",len(chart_feed["sources"]),"source entries.")
# Keep the original native genre content and supply missing editorial tabs.
genre_tabs_js=(root/"genre-tabs.js").read_text(encoding="utf-8")
genre_tabs_css=(root/"genre-tabs.css").read_text(encoding="utf-8")
if shutil.which("node"):
    subprocess.run(["node","--check",str(root/"genre-tabs.js")],check=True)
data,n=re.subn(br"</head\s*>",lambda m:('<style id="sublevel-genre-tabs">'+genre_tabs_css+'</style>').encode("utf-8")+m.group(0),data,count=1,flags=re.I)
assert n==1
data,n=re.subn(br"</body\s*>",lambda m:('<script>'+genre_tabs_js+'</script>').encode("utf-8")+m.group(0),data,count=1,flags=re.I)
assert n==1
print("Unified genre tabs included.")


mobile_css=(root/"mobile-qa.css").read_text(encoding="utf-8")
data,n=re.subn(br"</head\s*>",lambda m:('<style id="sublevel-mobile-qa">'+mobile_css+'</style>').encode("utf-8")+m.group(0),data,count=1,flags=re.I)
assert n==1

output = pathlib.Path("crate-public/index.html")
output.parent.mkdir(parents=True, exist_ok=True)
output.write_bytes(data)
(output.parent/"record-concept-02.html").write_bytes(data)
print("Published SUBLEVEL discovery edition.")

# Diagnostic browser QA. Keep the deployment available if the build image
# cannot run Chromium; log an explicit failure instead of claiming a pass.
if shutil.which("npm") and shutil.which("node"):
    try:
        qa_dir="/tmp/sublevel-qa"
        subprocess.run(["npm","install","--prefix",qa_dir,"--no-save","--ignore-scripts","--no-audit","--no-fund","puppeteer-core@23.8.0","@sparticuz/chromium@131.0.1"],check=True,timeout=90)
        qa=subprocess.run(["node",str(root/"browser-qa.cjs"),str(output.parent.resolve())],timeout=300)
        print("Browser QA diagnostic exit:",qa.returncode)
    except (OSError,subprocess.SubprocessError) as exc:
        print("Browser QA could not complete:",type(exc).__name__)
else:
    print("Browser QA unavailable: Node/npm missing.")
