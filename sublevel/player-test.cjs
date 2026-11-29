"use strict";
const a=require("node:assert/strict"),P=require("./player.js");
a.match(P.frame(P.fromURL("https://soundcloud.com/artist/track")).src,/^https:\/\/w\.soundcloud\.com\/player\//);
a.equal(P.frame(P.fromURL("https://youtu.be/ZYCm2cUjU7Y")).src,"https://www.youtube-nocookie.com/embed/ZYCm2cUjU7Y?playsinline=1");
a.equal(new URL(P.frame(P.fromURL("https://youtu.be/ZYCm2cUjU7Y"),true).src).searchParams.get("autoplay"),"1");
a.equal(new URL(P.frame(P.fromURL("https://soundcloud.com/artist/track"),true).src).searchParams.get("auto_play"),"true");
a.equal(new URL(P.frame(P.fromURL("https://soundcloud.com/artist/track")).src).searchParams.get("auto_play"),"false");
a.match(P.frame(P.fromURL("https://open.spotify.com/track/2ZWmmrWUgDBcPSLihBMvhg")).src,/^https:\/\/open.spotify.com\/embed\/track\//);
a.match(P.frame({provider:"bandcamp",kind:"album",id:"12345"}).src,/^https:\/\/bandcamp.com\/EmbeddedPlayer\/album=12345\//);
for(const url of ["javascript:alert(1)","https://soundcloud.com.evil.test/a/b","https://open.spotify.com/search/test","https://youtube.com/watch?v=bad","https://user@soundcloud.com/a/b","http://soundcloud.com/a/b","https://soundcloud.com:123/a/b"])a.equal(P.fromURL(url),null);
a.equal(P.frame({provider:"bandcamp",kind:"track",id:"1/evil"}),null);
const apple="https://music.apple.com/gb/album/bindweed-limonata-mix/6818548338";
a.equal(P.frame(P.fromURL(apple)).src,"https://embed.music.apple.com/gb/album/bindweed-limonata-mix/6818548338");
a.equal(P.frame(P.fromURL(apple+"?i=6818548340&uo=4")).src,"https://embed.music.apple.com/gb/album/bindweed-limonata-mix/6818548338?i=6818548340");
a.equal(P.fromURL("https://music.apple.com/gb/search?term=dusky"),null);
a.equal(P.fromURL("https://music.apple.com.evil.test/gb/album/a/123"),null);
a.equal(P.fromURL(apple+"?i=not-a-track"),null);
a.equal(P.frame({provider:"apple",kind:"album",id:"1",source:apple}),null);
const r={id:"a",title:"Test",artist:"Artist",url:"https://example.org/track"};
a.equal(P.clean([r,r,{...r,id:"b",url:"javascript:alert(1)"}]).length,1);
console.log("Player tests passed: exact provider URLs, hostile URLs rejected, duplicate-free queue.");

const queue=[r,{...r,id:"b",title:"B"},{...r,id:"c",title:"C"},{...r,id:"d",title:"D"}];
let edit=P.editQueue(queue,0,"c","up");a.deepEqual(edit.items.map(r=>r.id),["a","c","b","d"]);a.equal(edit.index,0);
edit=P.editQueue(queue,2,"a","remove");a.deepEqual(edit.items.map(r=>r.id),["b","c","d"]);a.equal(edit.index,1);
edit=P.editQueue(queue,0,"a","remove");a.equal(edit.items.length,4);
edit=P.editQueue(queue,0,"b","up");a.deepEqual(edit.items.map(r=>r.id),["a","b","c","d"]);
a.equal(P.fromURL(apple+"?i=6818548340&i=6818548341"),null);
a.equal(P.fromURL(apple+"?i="),null);
console.log("Player queue editing preserves the current selection and rejects ambiguous Apple identities.");

const choices=P.playerChoices({url:"https://example.org/release",embedUrl:"https://www.youtube.com/watch?v=z95GDkzjezY",alternateEmbedUrl:apple+"?i=6818548340"});a.equal(choices.length,2);a.equal(choices[0].provider,"youtube");a.equal(choices[1].provider,"apple");a.equal(P.playerChoices({url:"https://youtu.be/z95GDkzjezY",embedUrl:"https://www.youtube.com/watch?v=z95GDkzjezY"}).length,1);
console.log("Official provider choices preserve order and remove duplicate players.");

for(const url of ["https://www.youtube.com/watch?v=z95GDkzjezY&v=ZYCm2cUjU7Y","https://youtu.be/z95GDkzjezY?v=ZYCm2cUjU7Y","https://www.youtube.com/results?search_query=test"])a.equal(P.fromURL(url),null);
console.log("Ambiguous YouTube IDs rejected.");

const yt="https://www.youtube.com/watch?v=z95GDkzjezY",sp="https://open.spotify.com/track/2ZWmmrWUgDBcPSLihBMvhg",ap=apple+"?i=6818548340";
for(const sources of [
 {url:yt,embedUrl:ap,alternateEmbedUrl:sp},
 {url:sp,embedUrl:ap,alternateEmbedUrl:yt},
 {url:ap,embedUrl:sp,alternateEmbedUrl:yt},
 {url:"https://example.org/release",embedUrl:yt,alternateEmbedUrl:ap}
]){
 const options=P.playerChoices(sources,P.fromURL(sp));
 a.deepEqual(options.map(e=>e.provider),["youtube","spotify","apple"]);
 a.equal(new Set(options.map(e=>P.frame(e).src)).size,options.length);
}
const search="https://music.youtube.com/search?q=artist+track";
a.deepEqual(P.playerChoices({url:search,embedUrl:ap,alternateEmbedUrl:sp}).map(e=>e.provider),["spotify","apple"]);
a.deepEqual(P.playerChoices({url:sp,embedUrl:ap}).map(e=>e.provider),["spotify","apple"]);
a.deepEqual(P.playerChoices({url:search,embedUrl:ap}).map(e=>e.provider),["apple"]);
a.deepEqual(P.playerChoices({url:search,embedUrl:"https://soundcloud.com/example/track",alternateEmbedUrl:ap}).map(e=>e.provider),["apple","soundcloud"]);
console.log("Player priority is YouTube, Spotify, then Apple Music, independent of source field.");
