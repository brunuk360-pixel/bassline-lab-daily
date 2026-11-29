/* One editorial tab contract across all native genre rooms. Preserve native handlers/content. */
(()=>{
"use strict";
const app=document.getElementById("app"),D=window.__slDiscovery;
if(!app||!D)return;
const norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const standard=[["discover10","Discover · 10"],["top10","Top 10"],["newreleases","New releases"],["abletontips","Ableton tips"],["bassculture","Bass culture"]];
const aliases={discover:"discover10",archivepicks:"top10",topten:"top10",newmusic:"newreleases",latestreleases:"newreleases",productiontips:"abletontips",production:"abletontips",ableton:"abletontips",culture:"bassculture",sceneculture:"bassculture"};
const key=b=>aliases[norm(b.textContent)]||norm(b.textContent);
const notes={
 "drumbass":["Program a broken kick/snare pattern, then shape bass movement around the snare. Keep the sub in mono and audition it with the drums.","Listen to the relationship between breakbeats, sub-bass and the dancefloor; compare liquid, jungle and heavier styles.","drum|d&b|jungle|neurofunk|techstep"],
 "ukgarage":["Use a two-step drum pattern, Groove Pool swing on hats and a short syncopated bass line. Compare straight and swung versions.","Explore how shuffled percussion, vocal chops and bassline movement distinguish garage from straight four-on-the-floor house.","garage|uk bass|bassline"],
 "house":["Start with a four-on-the-floor kick, offbeat hats and a short chord stab. Use subtle velocity changes and sidechain compression.","Compare the role of repetition, groove and vocal samples across deep, soulful and club-oriented house.","house"],
 "techhouse":["Build a rolling percussion loop with space for a short bass motif; automate small changes over eight or sixteen bars.","Focus on long-form club arrangements and the interplay between minimal hooks and percussion.","tech house"],
 "techno":["Use a repeating synth pulse, automate filter cutoff slowly and compare dry percussion with a restrained send reverb.","Explore the contrast between hypnotic repetition, machine-like percussion and evolving texture.","techno"],
 "trance":["Layer an arpeggio with a sustained pad, automate a high-pass filter during the build, and preserve headroom for the drop.","Listen for tension and release through melody, rising texture and extended club arrangements.","trance"],
 "dubstep":["Write a half-time drum groove, use a clean sub and automate a separate mid-bass patch. Check phase in mono.","Compare spacious 140 BPM sound-system music with more aggressive bass-driven approaches.","dubstep|140"],
 "breakbeatbigbeat":["Chop a drum loop in Simpler, rearrange its slices and audition different swing settings before adding bass.","Explore how sampled breaks and syncopation drive breakbeat and big beat records.","breakbeat|big beat|breaks"],
 "hiphop":["Slice a sample you have permission to use, lay a pocketed kick/snare groove and vary hat velocity. Leave space for a vocal.","Listen for how sampling, rhythm and wordplay interact with production and performance.","hip hop|hip-hop"],
 "grime":["Try a sparse half-time 140 BPM beat with sharp percussion, a simple sub and short synth stabs. Leave room for MCs.","Explore the interaction of pirate-radio-style sets, MC performances and stripped-back instrumentals.","grime"],
 "rb":["Build a soft chord progression with a Rhodes-style instrument, offset percussion slightly and leave space for vocal phrases.","Compare vocal phrasing, harmony and rhythmic feel across contemporary R&B.","r&b|rhythm and blues"],
 "soul":["Record or program a warm keyboard progression, vary note timing and use gentle compression rather than quantising every note.","Focus on expressive vocals, live-feeling rhythm sections and harmonic movement.","soul"],
 "funkdisco":["Program a syncopated bass line and muted chord stabs; adjust note length and velocity until the groove locks with the kick.","Compare bass-led funk grooves and extended disco arrangements.","funk|disco"],
 "rock":["Record guitar and bass on separate tracks, balance against the drums and use EQ to make room for the vocal.","Explore how guitar texture, riffs and live-band dynamics shape rock recordings.","rock"],
 "indiealternative":["Layer a clean guitar or synth motif with contrasting texture and use automation to shape verse-to-chorus dynamics.","Listen for unconventional arrangements, distinctive timbres and independent production approaches.","indie|alternative"],
 "metal":["Double-track a guitar part, pan the takes, and use high-pass EQ carefully to leave space for bass and kick.","Compare riff structure, changes in intensity and the interaction between drums and guitars.","metal"],
 "pop":["Build a clear verse/chorus arrangement, layer the hook sparingly and compare vocal levels against the instrumental.","Study memorable hooks, melodic repetition and contrasts between sections.","pop"],
 "afrobeats":["Use interlocking percussion, a melodic bass motif and short chord accents; experiment with syncopation rather than filling every beat.","Listen to the relationship between percussion, melodic patterns and vocal phrasing.","afrobeats|afrobeat"],
 "reggaedub":["Place chord chops on offbeats and automate a return-track delay or spring-style reverb. Keep feedback levels under control.","Explore sound-system bass, rhythmic space and creative use of echo and mixing.","reggae|dub(?!step)"],
 "triphopdowntempo":["Slow a breakbeat, add a textured pad and experiment with saturation and long, low-level delay sends.","Compare spacious arrangements, smoky textures and slower grooves across trip-hop and downtempo.","trip-hop|downtempo|ambient"]
};
const make=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const button=(txt,fn,cls)=>{const b=make("button",cls,txt);b.type="button";b.addEventListener("click",fn);return b};
let detailId=0;
// Use the genre room's native track structure for editorial and catalogue records.
function catalogueCard(r,records,rank,discover=false){
 const api=window.SUBLEVELDiscover10,player=window.SUBLEVELPlayer;
 const row=make("article","track sl-catalogue-card"+(discover?" sl-discover-row":""));row.dataset.recordId=r.id;
 const line=make("div","trackline");
 if(rank)line.append(make("span","sl-chart-native-rank",String(rank).padStart(2,"0")));
 const cover=make("div","cover sl-chart-native-cover");
 const missing=()=>cover.classList.add("sl-chart-cover-unavailable");
 if(r.art){
  const img=make("img");img.src=r.art;img.alt="";img.loading="lazy";
  img.addEventListener("error",()=>{img.remove();missing()},{once:true});cover.append(img)
 }else missing();
 const copy=make("div","tracktitle");
 copy.append(make("strong",null,r.title),make("small",null,r.artist));
 window.SUBLEVELMetrics?.append(copy,r.title,r.artist,{date:r.date,album:!discover&&/\/album\//.test(r.url)});
 let play;
 if(player?.available(r)||discover){
  play=button("▶",()=>player?.play(r,records),"play sl-discover-play");
  if(player?.available(r))play.dataset.slNativePlay="true";
  play.setAttribute("aria-label",(play.dataset.slNativePlay?"Play ":"Find playback for ")+r.title+(play.dataset.slNativePlay?" here":""))
 }else{
  play=make("a","play","↗");play.href=r.url;play.target="_blank";play.rel="noopener noreferrer";
  play.setAttribute("aria-label","Open release for "+r.title)
 }
 const queue=button("+",()=>{
  player?.addNext(r);queue.textContent="✓";queue.setAttribute("aria-label","Queued: "+r.title)
 },"iconbtn");
 queue.setAttribute("aria-label","Queue next: "+r.title);
 const detail=make("div","sl-discover-detail");detail.id="sl-catalogue-detail-"+(++detailId);detail.hidden=true;
 const expand=button("⌄",()=>{
  detail.hidden=!detail.hidden;
  expand.setAttribute("aria-expanded",String(!detail.hidden));
  expand.textContent=detail.hidden?"⌄":"⌃";
  if(detail.hidden||detail.childElementCount)return;
  const dossier=api.dossier(r.id);if(dossier)detail.append(dossier);
  const actions=make("div","sl-d-actions");
  actions.append(button("Listening room",()=>api.details(r.id,records.map(record=>record.id)),"sl-d-button"));
  const save=api.save(r.id);if(save)actions.append(save);
  detail.append(actions)
 },"iconbtn expandarrow");
 expand.setAttribute("aria-controls",detail.id);
 expand.setAttribute("aria-expanded","false");
 expand.setAttribute("aria-label","Track details for "+r.title);
 line.append(cover,copy,play,queue,expand);row.append(line,detail);
 return row
}
let extra=null,previous=[],room="",tabBar=null;
const title=()=>app.querySelector(".roomhead .roomcopy h1")?.textContent.trim()||app.querySelector(".roomhead h1")?.textContent.trim()||"";
function clear(){
 if(!extra)return;
 extra.remove();extra=null;delete app.dataset.slGenreExtra;
 for(const [b,cls,selected,pressed] of previous){if(!b.isConnected)continue;b.className=cls;for(const [attr,val] of [["aria-selected",selected],["aria-pressed",pressed]]){if(val===null)b.removeAttribute(attr);else b.setAttribute(attr,val)}}
 previous=[];
}
function show(b,id,name,tabs){
 clear();
 previous=[...tabs.querySelectorAll("button")].map(n=>[n,n.className,n.getAttribute("aria-selected"),n.getAttribute("aria-pressed")]);
 for(const [n] of previous){n.classList.remove("active","on","selected","current");n.setAttribute("aria-pressed",String(n===b))}
 b.classList.add("active");app.dataset.slGenreExtra=id;
 const panel=make("section","sl-genre-extra");panel.dataset.genre=name;panel.dataset.section=id;panel.setAttribute("aria-label",name+" "+b.textContent);
 const info=notes[norm(name)]||["Build a short loop, compare timing and balance, then arrange contrasting sections.","Listen closely to groove, arrangement and production choices.","^$"];
 const header=make("header","sl-genre-editorial");const photo=make("img");photo.src="section-art/"+(id==="abletontips"?"warehouse":id==="bassculture"?"underground":"genres")+".jpg";photo.alt="";photo.addEventListener("error",()=>photo.remove(),{once:true});
 const copy=make("div");copy.append(make("span","sl-genre-kicker","SUBLEVEL / "+name.toUpperCase()),make("h2",null,b.textContent));header.append(photo,copy);panel.append(header);
 if(id==="abletontips"){
  panel.append(make("h3",null,"Production exercise"),make("p",null,info[0]),make("p","sl-genre-muted","Original practice exercise, not a reconstruction or measured analysis of a published track."));
  const a=make("a","sl-genre-source","Ableton Live manual ↗");a.href="https://www.ableton.com/en/live-manual/";a.target="_blank";a.rel="noopener noreferrer";panel.append(a)
 }else if(id==="bassculture"){
  panel.append(make("h3",null,"Inside the scene"),make("p",null,info[1]),make("p","sl-genre-muted","An editorial listening prompt for this genre."));
 }else if(id==="newreleases"){
  const re=new RegExp(info[2],"i"),matches=D.items.filter(r=>r[3]&&(["New release","Reissue","Remix","Remix album"].includes(r[5])&&re.test(r[4])||r[5]==="Discovery track"&&r[4]===name)).sort((a,b)=>b[3].localeCompare(a[3]));
  panel.append(make("p","sl-genre-muted","Four weeks of source-dated releases. Open a week to browse its records."));
  const api=window.SUBLEVELDiscover10;
  const records=matches.map(([id])=>api.record(id)).filter(Boolean);
  panel.classList.add("sl-genre-release-list");
  const rowFor=(r,list)=>catalogueCard(r,list);
  if(window.SUBLEVELReleaseWeeks)panel.append(window.SUBLEVELReleaseWeeks(records,rowFor,false,true));else records.forEach(r=>panel.append(rowFor(r,records)));
 }
 if(id!=="newreleases"){
  const re=new RegExp(info[2],"i"),api=window.SUBLEVELDiscover10;
  const picks=D.items.filter(r=>re.test(r[4])&&D.artwork?.[r[0]]).slice(0,2).map(([id])=>api.record(id)).filter(Boolean);
  if(picks.length){
   const list=make("div","tracks");
   for(const r of picks)list.append(catalogueCard(r,picks));
   panel.append(make("h3",null,"Listening reference"),list)
  }
 }
 panel.append(button("← Back to Discover 10",()=>{const d=[...tabs.querySelectorAll("button")].find(n=>key(n)==="discover10");if(d)d.click()},"sl-genre-back"));
 tabs.after(panel);extra=panel;
}
app.addEventListener("click",e=>{const b=e.target.closest?.(".tabs button");if(!b||b.closest(".tabs")!==tabBar)return;if(key(b)==="newreleases"&&!b.dataset.slGenreExtraTab&&notes[norm(title())]){e.preventDefault();e.stopImmediatePropagation();show(b,"newreleases",title(),b.closest(".tabs"));return}if(!b.dataset.slGenreExtraTab)clear()},true);
const genrePalettes={"drumbass":["#112c2a","#c6ed75"],"ukgarage":["#38203e","#dda2ef"],"house":["#3b3022","#f0c68c"],"techhouse":["#302f23","#79c9b7"],"techno":["#252b3a","#9eb7fa"],"trance":["#30263e","#bca5ff"],"dubstep":["#392a22","#ffb277"],"breakbeatbigbeat":["#342c20","#e8cc81"],"hiphop":["#3a2a24","#edb28a"],"grime":["#25352b","#b9da91"],"rb":["#392538","#efa8cd"],"soul":["#3d2e25","#eac18c"],"funkdisco":["#402d35","#ffb0c9"],"rock":["#382b28","#efaa94"],"indiealternative":["#2c3430","#b7d2a9"],"metal":["#362526","#f5a5a0"],"pop":["#392c42","#e8bafa"],"afrobeats":["#3d3220","#f2cd76"],"reggaedub":["#253627","#e4d28b"],"triphopdowntempo":["#29313b","#a9c8de"]};
// Keep original credited scene assets where discoverable; a local licensed
// editorial photograph is a visible fallback, never substituted as record art.
const sceneFallback={
 drumbass:"warehouse",ukgarage:"underground",house:"afterhours",techhouse:"underground",techno:"warehouse",trance:"genres",dubstep:"warehouse",breakbeatbigbeat:"underground",hiphop:"late-drive",grime:"late-drive",rb:"afterhours",soul:"afterhours",funkdisco:"genres",rock:"warehouse",indiealternative:"late-drive",metal:"warehouse",pop:"genres",afrobeats:"genres",reggaedub:"afterhours",triphopdowntempo:"late-drive"
};
const sceneCredits={genres:["Pixels and Blue Skies","https://unsplash.com/photos/MN_P-C0CXb4"],underground:["Emmanuel Black","https://unsplash.com/photos/vuZOquKODGs"],warehouse:["Colton Sturgeon","https://unsplash.com/photos/YViBSFfKubI"],afterhours:["Ramin Talebi","https://unsplash.com/photos/2_KldkmLkzQ"],"late-drive":["MChe Lee","https://unsplash.com/photos/DHwy7bYDmhk"]};
const dedicatedScenes={rock:["scene-rock","Adam Gritco","https://unsplash.com/photos/A33Dif_TpII"],hiphop:["scene-hiphop","David Vilches","https://unsplash.com/photos/iSWb2dnkEW4"],indiealternative:["scene-indie","Brooke Balentine","https://unsplash.com/photos/Wx66pPYvdjk"]};
function nativeScene(head){
 const valid=raw=>{if(!raw||typeof raw!=="string")return null;try{const u=new URL(raw,document.baseURI);return (u.protocol==="https:"&&!u.username&&!u.password)||u.origin===location.origin||/^data:image\/(?:jpeg|png|webp);base64,/.test(raw)?raw:null}catch{return null}};
 // Original hero may use a CSS background, pseudo-element or a scene image.
 const nodes=[head,...head.querySelectorAll(":scope > :not(.roomcopy)")];
 for(const n of nodes){
  if(n.matches("img")&&valid(n.getAttribute("src")))return valid(n.getAttribute("src"));
  for(const pseudo of [null,"::before","::after"]){
   const value=getComputedStyle(n,pseudo).backgroundImage;
   const match=value.match(/url\(["']?(.*?)["']?\)/);
   if(match&&valid(match[1]))return valid(match[1])
  }
  for(const img of n.querySelectorAll("img"))if(!img.closest(".roomcopy")&&valid(img.getAttribute("src")))return valid(img.getAttribute("src"))
 }
 return null
}
function decorateGenre(name){
 const head=app.querySelector(".roomhead"),copy=head?.querySelector(".roomcopy"),h=copy?.querySelector("h1");
 if(!head||!copy||!h)return;
 const k=norm(name),p=genrePalettes[k];if(!p)return;
 app.style.setProperty("--sl-genre-panel",p[0]);
 app.style.setProperty("--sl-genre-accent",p[1]);
 if(head.dataset.slGenreTheme===k&&head.querySelector(".sl-genre-scene"))return;
 // Reusing a native header must not retain a previous genre's artwork.
 head.querySelectorAll(".sl-genre-scene,.sl-genre-banner-credit").forEach(n=>n.remove());
 head.classList.remove("sl-genre-angled");
 // Read the original public visual layer before applying our scoped CSS.
 const original=nativeScene(head),fallback=sceneFallback[k]||"genres";
 head.classList.add("sl-genre-angled");head.dataset.slGenreTheme=k;
 head.style.setProperty("--sl-genre-panel",p[0]);head.style.setProperty("--sl-genre-accent",p[1]);
 app.style.setProperty("--sl-genre-accent",p[1]);
 let kicker=copy.querySelector(".sl-genre-banner-kicker");
 if(!kicker){kicker=make("div","sl-genre-banner-kicker");h.before(kicker)}
 kicker.textContent="SUBLEVEL / "+name.toUpperCase();
 const photo=make("img","sl-genre-scene");photo.alt="";photo.decoding="async";
 const credit=make("a","sl-genre-banner-credit");credit.target="_blank";credit.rel="noopener noreferrer";credit.hidden=true;
 const useFallback=()=>{if(photo.dataset.sceneOrigin==="fallback")return;photo.dataset.sceneOrigin="fallback";photo.src="section-art/"+fallback+".jpg";credit.href=sceneCredits[fallback][1];credit.textContent="Banner photo: "+sceneCredits[fallback][0]+" ↗";credit.hidden=false};
 photo.addEventListener("error",useFallback);
 head.prepend(photo);head.append(credit);
 const dedicated=dedicatedScenes[k];
 if(dedicated){photo.dataset.sceneOrigin="dedicated";credit.href=dedicated[2];credit.textContent="Banner photo: "+dedicated[1]+" ↗";credit.hidden=false;photo.src="section-art/"+dedicated[0]+".jpg"}
 else if(original){photo.dataset.sceneOrigin="original";photo.src=original}else useFallback();
}
// The daily feed references permanent catalogue records. Build fresh nodes;
// never reuse the previous slot's cover, link, details or event handlers.
// Route random discovery through today's real list, not the frozen original.
app.addEventListener("click",event=>{
 const b=event.target.closest?.(".room-actions button");
 if(!b||(!app.dataset.slDiscoverDaily||app.dataset.slOriginalTracks)||!/^random$/i.test(b.textContent.trim()))return;
 const edition=chooseEdition(title()),api=window.SUBLEVELDiscover10;
 if(!edition||!api)return;
 const ids=edition.ids;if(!ids.length)return;
 event.preventDefault();event.stopImmediatePropagation();
 const id=ids[Math.floor(Math.random()*ids.length)];api.details(id,ids)
},true);
const editionChoices=name=>[D.discover10?.rooms?.[name],...(D.discover10?.archive?.[name]||[])].filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date));
const archiveSelection=new Map();
function chooseEdition(name){const choices=editionChoices(name);return choices.find(e=>e.date===archiveSelection.get(name))||choices[0]}
const featuredStart="2026-11-30",residentGenre="Drum & Bass";
function londonWeek(){
 const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const monday=new Date(day+"T00:00:00Z");
 monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
 return monday.toISOString().slice(0,10)
}
function featuredGenres(feed,week){
 // A date seed gives every visitor the same draw throughout the edition.
 const score=name=>{
  let hash=2166136261;
  for(const character of week+"|"+name)hash=Math.imul(hash^character.codePointAt(0),16777619);
  hash=Math.imul(hash^(hash>>>16),0x45d9f3b);
  return (hash^(hash>>>16))>>>0
 };
 const native=new Set(D.nativeCatalogue.map(r=>r.genre));
 const candidates=[...native].filter(name=>name!==residentGenre&&feed.rooms?.[name]?.ids?.length===10);
 candidates.sort((a,b)=>score(a)-score(b)||a.localeCompare(b));
 return [residentGenre,...candidates.slice(0,2)]
}
function weeklyDirectory(){
 const feed=D.discover10,api=window.SUBLEVELDiscover10;
 // The native directory can use different wrappers across legacy layouts.
 // Mount as a full-width sibling after its cards, not inside a guessed wrapper.
 const onDirectory=document.querySelector(".bottom button.active")?.dataset.navLabel==="Genres"&&!app.querySelector(".roomhead")&&!!app.querySelector(".genre,.filters");
 if(!feed||!api||!onDirectory){app.querySelector(".sl-weekly-genres")?.remove();app.querySelector(".sl-featured-genres")?.remove();return}
 const host=app,week=londonWeek();
 const existing=host.querySelector(".sl-weekly-genres");
 if(existing?.dataset.week===week)return;
 existing?.remove();host.querySelector(".sl-featured-genres")?.remove();
 const weeks=Object.keys(feed.weeks||{}).sort().reverse();
 const section=make("section","sl-weekly-genres");section.dataset.week=week;
 const active=feed.weeks?.[week]||[];
 const shelf=make("div","sl-weekly-shelf"),results=make("div","sl-weekly-results");
 function showGenre(name,date){
  const edition=editionChoices(name).find(e=>e.date===date);
  results.replaceChildren();
  if(!edition)return;
  const records=edition.ids.map(api.record).filter(Boolean);
  results.append(make("h3",null,name+" · "+edition.date),make("p","sl-discover-date","Editorial Discover 10"));
  const list=make("div","tracks");
  records.forEach((r,i)=>list.append(catalogueCard(r,records,i+1)));
  results.append(list)
 }
 for(const name of active){const e=editionChoices(name)[0];if(e)shelf.append(button(name+" ↗",()=>showGenre(name,e.date),"sl-weekly-genre"))}
 if(shelf.childElementCount)section.append(make("h2",null,"Guest genres"),shelf);
 const history=make("details","sl-discover-archive");history.append(make("summary",null,"Previous genre editions"));
 const genres=[...new Set([...Object.keys(feed.rooms||{}),...Object.keys(feed.archive||{}),...weeks.flatMap(w=>feed.weeks[w])])].filter(n=>editionChoices(n).length).sort();
 const label=make("label",null,"Genre"),genre=make("select"),dateLabel=make("label",null,"Edition date"),date=make("select");
 genre.setAttribute("aria-label","Archived genre");date.setAttribute("aria-label","Archived edition date");
 genres.forEach(n=>{const opt=make("option",null,n);opt.value=n;genre.append(opt)});
 const refresh=()=>{date.replaceChildren();for(const e of editionChoices(genre.value)){const opt=make("option",null,e.date);opt.value=e.date;date.append(opt)}};
 genre.addEventListener("change",refresh);refresh();label.append(genre);dateLabel.append(date);
 const view=button("View edition",()=>showGenre(genre.value,date.value),"sl-genre-back");view.disabled=!genres.length;
 history.append(label,dateLabel,view);section.append(history,results);
 if(week>=featuredStart){
  const featured=make("section","sl-featured-genres");
  featured.setAttribute("aria-label","Featured genres");
  const lineup=make("div","sl-weekly-shelf");
  const openGenre=name=>{
   const card=()=>[...host.querySelectorAll(".genre")].find(n=>norm(n.querySelector(".genre-name")?.textContent)===norm(name));
   if(card()){card().click();return}
   [...host.querySelectorAll(".filters button")].find(n=>n.textContent.trim()==="All")?.click();
   requestAnimationFrame(()=>card()?.click())
  };
  for(const name of featuredGenres(feed,week)){
   const tile=button(name,()=>openGenre(name),"sl-weekly-genre");tile.dataset.genre=name;lineup.append(tile)
  }
  const archiveLink=button("Previous genre editions",()=>{
   history.open=true;history.querySelector("summary").focus({preventScroll:true});history.scrollIntoView({block:"start"})
  },"sl-genre-back");
  featured.append(make("h2",null,"Featured genres"),lineup,archiveLink);
  const firstCard=host.querySelector(".genre");
  const grid=firstCard?.parentElement;
  if(grid&&grid!==host)grid.before(featured);else if(firstCard)firstCard.before(featured);else host.prepend(featured)
 }
 const credit=make("a","sl-genre-source","Scene photography credits ↗");credit.href="photo-credits.html";credit.target="_blank";credit.rel="noopener noreferrer";section.append(credit);host.append(section)
}
function clearDiscover(){
 app.querySelector(".sl-discover-daily")?.remove();
 delete app.dataset.slDiscoverDaily;
 delete app.dataset.slOriginalTracks;
}
function mountDiscover(name,tabs){
 const edition=chooseEdition(name),api=window.SUBLEVELDiscover10;
 const discover=[...tabs.querySelectorAll("button")].find(b=>key(b)==="discover10");
 const active=discover?.matches(".active,.on,.selected,.current,[aria-selected=true],[aria-pressed=true]")&&!app.dataset.slGenreExtra&&app.dataset.slChartMode!=="top";
 const old=app.querySelector(".sl-discover-daily");
 if(!active||!edition||!api){clearDiscover();return}
 const records=edition.ids.map(api.record);
 if(records.length!==10||records.some(r=>!r?.art)){clearDiscover();return}
 const signature=name+"|"+edition.date+"|"+edition.ids.join("|");
 if(old?.dataset.signature===signature&&old.previousElementSibling===tabs){app.dataset.slDiscoverDaily="true";return}
 clearDiscover();
 const panel=make("section","sl-discover-daily");panel.dataset.signature=signature;panel.setAttribute("aria-label",name+" Discover 10");
 const view=make("div","sl-discover-view");
 const overview=make("p","sl-discover-date","Editorial discovery · Updated "+edition.date+" · 10 tracks");
 const originalTracks=[...tabs.parentElement.children].find(n=>n.matches(".tracks"));
 view.append(overview);
 if(originalTracks){
  const original=button("Original track list",()=>{
   const show=!app.dataset.slOriginalTracks;
   if(show)app.dataset.slOriginalTracks="true";else delete app.dataset.slOriginalTracks;
   original.setAttribute("aria-pressed",String(show));
   overview.textContent=show?"Original track list":"Editorial discovery · Updated "+edition.date+" · 10 tracks";
   original.textContent=show?"Back to Discover 10":"Original track list";
  },"sl-d-button sl-discover-original");
  original.setAttribute("aria-pressed","false");view.append(original);
 }
 panel.append(view);
 const list=make("div","tracks sl-discover-list");
 records.forEach((r,i)=>list.append(catalogueCard(r,records,i+1,true)));
 panel.append(list);
 const history=make("details","sl-discover-archive");history.append(make("summary",null,"Previous Discover 10 editions"));
 const dates=editionChoices(name);
 const label=make("label",null,"Edition date");const select=make("select");select.setAttribute("aria-label",name+" Discover 10 edition date");
 for(const e of dates){const opt=make("option",null,e.date+(e===dates[0]?" · Latest":""));opt.value=e.date;select.append(opt)}
 select.value=edition.date;select.addEventListener("change",()=>{archiveSelection.set(name,select.value);mountDiscover(name,tabs);const next=app.querySelector(".sl-discover-archive");if(next)next.open=true});
 label.append(select);history.append(label,make("p","sl-discover-date",dates.length===1?"Earlier dates will appear here after the next successful daily refresh.":"Browse previously published selections; artwork and saved tracks remain linked to the original recordings."));
 panel.append(history);tabs.after(panel);app.dataset.slDiscoverDaily="true";
}
function styleGenreCards(){
 for(const card of app.querySelectorAll(".genre.genre-sleeve")){
  const name=card.querySelector(".genre-name")?.textContent.trim(),k=norm(name),palette=genrePalettes[k];
  if(!palette)continue;
  if(card.dataset.slSleeveTheme===k)continue;
  card.dataset.slSleeveTheme=k;card.style.setProperty("--sl-sleeve-ink",palette[0]);card.style.setProperty("--sl-sleeve-accent",palette[1]);
  const dedicated=dedicatedScenes[k],photo=card.querySelector(".scene-photo");
  // Replace the three verified scene-specific photographs. The remaining
  // original unique images receive the same restrained editorial crop.
  if(dedicated&&photo){
   const src="section-art/"+dedicated[0]+".jpg";
   if(photo.tagName==="IMG"){const original=photo.getAttribute("src");photo.addEventListener("error",()=>{if(original)photo.src=original},{once:true});photo.src=src}
   else photo.style.setProperty("background-image",'url("'+src+'")',"important");
   card.dataset.slSleeveCredit=dedicated[1]
  }
 }
}
function mountStyleReleases(name,tabs){
 const style=tabs.closest(".style-page");
 const header=[...style?.querySelectorAll(".style-feature > h2")||[]].find(h=>h.textContent==="New releases");
 const placeholder=header?.nextElementSibling;
 if(!placeholder?.matches("p")||style.querySelector(".sl-genre-release-list"))return;
 const key=norm(name),api=window.SUBLEVELDiscover10;
 const records=D.items.filter(([, , ,date,genre,tag])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&["New release","Reissue","Remix","Remix album","Discovery track"].includes(tag)&&
  genre.split("/").some(part=>norm(part).replace(/(?:drumandbass|drumbass|db)$/,"")===key)
 ).map(([id])=>api.record(id)).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date));
 if(!records.length)return;
 const weeks=window.SUBLEVELReleaseWeeks(records,(r,list)=>catalogueCard(r,list),false,true);
 weeks.classList.add("sl-genre-release-list");
 placeholder.replaceWith(weeks)
}
function mount(){
 styleGenreCards();weeklyDirectory();
 const name=title(),tabs=app.querySelector(".roomhead")&&app.querySelector(".tabs");
 if(name&&tabs)decorateGenre(name);else{app.style.removeProperty("--sl-genre-accent");app.style.removeProperty("--sl-genre-panel")}
 if(!name||!tabs){clear();clearDiscover();room="";tabBar=null;return}
 if(name!==room||tabs!==tabBar){clear();room=name;tabBar=tabs}
 const all=[...tabs.querySelectorAll("button")];
 for(const [id,label] of standard){
  let b=all.find(n=>key(n)===id);
  if(b){if(id!=="discover10"&&b.textContent.trim()!==label)b.textContent=label;continue}
  if(!["newreleases","abletontips","bassculture"].includes(id))continue;
  b=button(label,()=>show(b,id,name,tabs),"");b.dataset.slGenreExtraTab=id;tabs.append(b);all.push(b)
 }
 // Same five core tab order, without deleting extra native sections.
 let previous=null;
 for(const [id] of standard){const b=all.find(n=>key(n)===id);if(!b)continue;if(previous&&previous.nextElementSibling!==b)previous.after(b);previous=b}
 tabs.classList.add("sl-unified-genre-tabs");mountDiscover(name,tabs);mountStyleReleases(name,tabs)
}
let pending=false;const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;mount()})}};
new MutationObserver(schedule).observe(app,{childList:true,subtree:true});schedule();
})();
