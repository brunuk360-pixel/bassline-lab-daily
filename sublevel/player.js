/* Official providers only. No audio extraction or simulated playback. */
(function(root){
"use strict";
function urlOf(value){try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port?u:null}catch{return null}}
function fromURL(value){
 const u=urlOf(value);if(!u)return null;const h=u.hostname,p=u.pathname.replace(/\/$/,"");
 if(["soundcloud.com","www.soundcloud.com"].includes(h)&&/^\/[\w.-]+\/[\w.-]+$/.test(p))return {provider:"soundcloud",source:u.origin+p};
 if(["youtube.com","www.youtube.com","music.youtube.com","youtu.be"].includes(h)){
  const ids=u.searchParams.getAll("v");
  const id=h==="youtu.be"&&ids.length===0?p.slice(1):h!=="youtu.be"&&p==="/watch"&&ids.length===1?ids[0]:"";
  if(/^[A-Za-z0-9_-]{11}$/.test(id||""))return {provider:"youtube",id,source:"https://www.youtube.com/watch?v="+id};
 }
 if(h==="music.apple.com"){
  const m=p.match(/^\/[a-z]{2}\/album\/[A-Za-z0-9%._~-]+\/([1-9][0-9]{0,19})$/);
  const ids=u.searchParams.getAll("i"),track=ids[0];
  if(m&&!u.hash&&ids.length<=1&&(!ids.length||/^[1-9][0-9]{0,19}$/.test(track)))return {provider:"apple",kind:track?"track":"album",id:track||m[1],source:u.origin+p+(track?"?i="+track:"")};
 }
 if(h==="open.spotify.com"){const m=p.match(/^\/(track|album|playlist)\/([A-Za-z0-9]{22})$/);if(m)return {provider:"spotify",kind:m[1],id:m[2],source:u.origin+p}}
 return null
}
function frame(e,start=false){
 if(!e)return null;
 if(e.provider==="soundcloud"){const sc=fromURL(e.source);if(sc?.provider==="soundcloud")return {src:"https://w.soundcloud.com/player/?url="+encodeURIComponent(sc.source)+"&auto_play="+String(start)+"&visual=false",height:166,name:"SoundCloud"}}
 if(e.provider==="youtube"&&/^[A-Za-z0-9_-]{11}$/.test(e.id||""))return {src:"https://www.youtube-nocookie.com/embed/"+e.id+"?playsinline=1"+(start?"&autoplay=1":""),height:210,name:"YouTube"};
 if(e.provider==="spotify"&&/^(track|album|playlist)$/.test(e.kind||"")&&/^[A-Za-z0-9]{22}$/.test(e.id||""))return {src:"https://open.spotify.com/embed/"+e.kind+"/"+e.id,height:e.kind==="track"?152:352,name:"Spotify"};
 if(e.provider==="apple"){
  const a=fromURL(e.source);
  if(a?.provider==="apple"&&a.kind===e.kind&&a.id===e.id)return {src:a.source.replace("https://music.apple.com/","https://embed.music.apple.com/"),height:a.kind==="track"?175:450,name:"Apple Music"};
 }
 if(e.provider==="bandcamp"&&/^(album|track)$/.test(e.kind||"")&&/^\d{1,12}$/.test(e.id||""))return {src:"https://bandcamp.com/EmbeddedPlayer/"+e.kind+"="+e.id+"/size=large/bgcol=101b1c/linkcol=79c9b7/tracklist=false/artwork=small/transparent=true/",height:120,name:"Bandcamp"};
 return null
}
function clean(items){const seen=new Set();return (Array.isArray(items)?items:[]).filter(r=>r&&typeof r.id==="string"&&typeof r.title==="string"&&typeof r.artist==="string"&&urlOf(r.url)&&!seen.has(r.id)&&seen.add(r.id)).slice(0,200)}
function editQueue(list,currentIndex,target,operation){
 const items=clean(list),current=items[currentIndex];
 const i=items.findIndex(r=>r.id===target);
 if(i<0||!current||i===currentIndex)return {items,index:currentIndex};
 if(operation==="remove")items.splice(i,1);
 else if(operation==="up"||operation==="down"){
  const j=i+(operation==="up"?-1:1);
  if(j>=0&&j<items.length&&j!==currentIndex)[items[i],items[j]]=[items[j],items[i]];
 }
 return {items,index:items.findIndex(r=>r.id===current.id)}
}
const providerPriority={youtube:0,spotify:1,apple:2};
function playerChoices(r,reviewed){
 const choices=[fromURL(r?.youtubeUrl),reviewed,fromURL(r?.embedUrl),fromURL(r?.alternateEmbedUrl),r?.embedSpec?.provider==="bandcamp"&&/^https:\/\/[a-z0-9-]+\.bandcamp\.com\/track\/[\w.-]+\/?$/.test(r.embedSpec.source)&&r.embedSpec.kind==="track"?r.embedSpec:null,fromURL(r?.url)].filter(e=>e&&frame(e));
 const used=new Set();
 // Keep the original order within each provider rank.
 const unique=choices.filter(e=>{const k=frame(e).src;if(used.has(k))return false;used.add(k);return true});
 return unique.sort((a,b)=>(providerPriority[a.provider]??3)-(providerPriority[b.provider]??3));
}
const api={fromURL,frame,clean,editQueue,playerChoices};
if(typeof module==="object"&&module.exports){module.exports=api;return}
if(!root.document)return;
const doc=root.document,embeds=root.__slEmbeds||{},data=root.__slDiscovery;
const records=(data?.items||[]).map(([id,title,artist,date,genre,tag,url])=>({id,title,artist,url,art:data.artwork?.[id]||""}));
const byId=id=>records.find(r=>r.id===id);
const make=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
function button(txt,fn,cls="sl-p-button"){const b=make("button",cls,txt);b.type="button";b.addEventListener("click",fn);return b}
const videoLibrary=data?.videoLibrary||[];
const lookupKey=(artist,title)=>JSON.stringify([artist,title].map(s=>String(s||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase()));
const library=new Map(videoLibrary.map(([a,t,id,label])=>[lookupKey(a,t),{id,label}]));
function choices(r){
 const direct=fromURL(r.url),v=data?.reviewedVideos?.[r.id];
 const video=v?.title===r.title&&v.artist===r.artist?fromURL(v.source):null;
 const entries=playerChoices({...r,url:direct?.kind==="album"||direct?.kind==="playlist"?"":r.url},embeds[r.id]);
 if(video?.provider==="youtube"&&frame(video))return [video,...entries.filter(e=>frame(e).src!==frame(video).src)];
 if(entries.some(e=>e.provider==="youtube"))return entries;
 const match=library.get(lookupKey(r.artist,r.title));
 if(match){const yt=fromURL("https://www.youtube.com/watch?v="+match.id);if(yt&&frame(yt))return [{...yt,recordingLabel:match.label},...entries]}
 return catalogueChoices(r,entries)
}
let videoIndex, indexedCharts;
function catalogueChoices(r,entries){
 const key=m=>JSON.stringify([m.artist,m.title].map(x=>String(x||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase()));
 if(!r.artist||!r.title)return entries;
 if(!videoIndex||indexedCharts!==root.__slCharts){
  videoIndex=new Map();indexedCharts=root.__slCharts;
  function add(m,e){
   if(e?.provider!=="youtube"||!frame(e))return;
   const k=key(m);
   if(!videoIndex.has(k))videoIndex.set(k,new Map());
   videoIndex.get(k).set(e.id,e);
  }
  for(const m of records){
   add(m,embeds[m.id]);add(m,fromURL(m.url));
   const v=data?.reviewedVideos?.[m.id];
   if(v&&key(v)===key(m))add(m,fromURL(v.source));
  }
  for(const m of data?.reviewedNativeEmbeds||[])add(m,fromURL(m.source));
  for(const c of indexedCharts?.charts||[])for(const m of c.rows)
   for(const url of [m.youtubeUrl,m.embedUrl,m.alternateEmbedUrl,m.url])add(m.playTitle?{...m,title:m.playTitle}:m,fromURL(url));
 }
 const videos=videoIndex.get(key(r));
 return videos?.size===1?[...videos.values(),...entries]:entries
}
function source(r){return choices(r)[0]||null}
function available(r){return !!frame(source(r))}
let youtubeSearch;
let items=[],index=-1,panel,host,title,meta,previous,next,original,queueList,queueDetails,notice,compactButton,playableButton,providerButtons,providerLink,activeID=null,activeProvider=null,playableOnly=false,compact=false,closeWatcher,spotifyController,spotifyAPI,playerRevision=0,playRequested=false;
const key="sublevel.player.queue.v1";
function persist(){try{localStorage.setItem(key,JSON.stringify({items,index,playableOnly,compact}))}catch{}}
try{const saved=JSON.parse(localStorage.getItem(key)||"null");items=clean(saved?.items).map(r=>byId(r.id)||r);index=items.length?Math.max(0,Math.min(items.length-1,Number.isInteger(saved?.index)?saved.index:0)):-1;playableOnly=saved?.playableOnly===true||saved?.skipExternal===true;compact=saved?.compact===true}catch{}
function build(){
 if(panel)return;
 panel=make("section","sl-player");panel.hidden=true;panel.setAttribute("aria-label","SUBLEVEL music player");
 const head=make("div","sl-p-head"),copy=make("div","sl-p-copy");
 copy.append(make("span","sl-p-kicker","SUBLEVEL / LISTEN"),title=make("strong"),meta=make("small"));
 previous=button("‹",()=>step(-1));previous.setAttribute("aria-label","Previous selection");
 next=button("›",()=>step(1));next.setAttribute("aria-label","Next selection");
 const close=button("×",stop);close.setAttribute("aria-label","Stop and close player");
 compactButton=button("−",()=>setCompact(!compact));head.append(copy,previous,next,compactButton,close);
 host=make("div","sl-p-frame");notice=make("p","sl-p-notice");notice.setAttribute("role","status");
 original=make("a","sl-p-link","Open original release ↗");original.target="_blank";original.rel="noopener noreferrer";
 queueDetails=make("details","sl-p-queue");queueDetails.open=false;playableButton=button("Skip external-only: off",()=>{playableOnly=!playableOnly;refreshControls();persist()});const options=make("div","sl-p-options");const shuffle=button("Shuffle upcoming",()=>{for(let i=items.length-1;i>index+1;i--){const j=index+1+Math.floor(Math.random()*(i-index));[items[i],items[j]]=[items[j],items[i]]}redrawQueue();refreshControls();persist()});options.append(shuffle,playableButton);queueDetails.append(make("summary",null,"Listening queue"),options,queueList=make("div","sl-p-list"));

 providerButtons=make("div","sl-p-providers");providerButtons.setAttribute("aria-label","Available music players");providerLink=make("a","sl-p-link sl-p-provider-link");providerLink.target="_blank";providerLink.rel="noopener noreferrer";providerLink.hidden=true;const links=make("div","sl-p-links");youtubeSearch=make("a","sl-p-link","Find on YouTube ↗");youtubeSearch.target="_blank";youtubeSearch.rel="noopener noreferrer";links.append(youtubeSearch,original,providerLink);panel.append(head,host,providerButtons,notice,links,queueDetails);doc.body.append(panel);applyCompact();
 if(typeof ResizeObserver==="function")new ResizeObserver(()=>doc.documentElement.style.setProperty("--sl-player-space",panel.hidden?"0px":Math.ceil(panel.getBoundingClientRect().height)+"px")).observe(panel)
}
function syncCloseWatcher(){
 if(panel.hidden||compact){closeWatcher?.destroy();closeWatcher=null;return}
 if(closeWatcher||typeof root.CloseWatcher!=="function")return;
 closeWatcher=new root.CloseWatcher();
 closeWatcher.addEventListener("close",minimize,{once:true})
}
function applyCompact(){
 const restoreFocus=compact&&panel.contains(doc.activeElement)&&!compactButton.parentElement.contains(doc.activeElement);
 panel.classList.toggle("sl-p-compact",compact);
 compactButton.textContent=compact?"+":"−";
 compactButton.setAttribute("aria-expanded",String(!compact));
 compactButton.setAttribute("aria-label",compact?"Expand player":"Minimize player");
 // Keep the provider mounted and sized so playback and queue survive.
 host.inert=compact;host.setAttribute("aria-hidden",String(compact));
 if(compact)queueDetails.open=false;
 if(restoreFocus)compactButton.focus({preventScroll:true});
 syncCloseWatcher()
}
function setCompact(value){compact=value;applyCompact();persist()}
function minimize(){
 if(!panel||panel.hidden||compact)return false;
 setCompact(true);return true
}


function queueEdit(id,op){
 const updated=editQueue(items,index,id,op);items=updated.items;index=updated.index;
 refreshQueue();persist();
}
function refreshQueue(){
 if(!panel||panel.hidden||index<0)return;
 const r=items[index],spec=frame(activeID===r.id?activeProvider:source(r));
 meta.textContent=r.artist+" · "+(index+1)+"/"+items.length+(spec?" · "+spec.name:" · External only");
 redrawQueue();refreshControls();
}
function redrawQueue(){
 queueList.replaceChildren();
 items.forEach((r,i)=>{
  const row=make("div","sl-p-queue-row"),b=button((i+1)+". "+r.title+" — "+r.artist+(available(r)?"":" · external only"),()=>select(i,true),"sl-p-button sl-p-queue-select");
  if(i===index){b.setAttribute("aria-current","true");row.classList.add("sl-p-queue-current")}
  row.append(b);
  if(i!==index){
   const controls=make("div","sl-p-queue-tools");
   for(const [op,symbol,label,disabled] of [["up","↑","Move up",i===0||i-1===index],["down","↓","Move down",i===items.length-1||i+1===index],["remove","×","Remove",false]]){
    const btn=button(symbol,()=>queueEdit(r.id,op),"sl-p-button sl-p-queue-edit");btn.disabled=disabled;btn.setAttribute("aria-label",label+" "+r.title);btn.title=label;controls.append(btn)
   }
   row.append(controls)
  }
  queueList.append(row)
 });
 queueDetails.firstElementChild.textContent="Listening queue · "+items.length+" selections"
}
function adjacent(d){for(let i=index+d;i>=0&&i<items.length;i+=d)if(!playableOnly||available(items[i]))return i;return -1}
function refreshControls(){previous.disabled=adjacent(-1)<0;next.disabled=adjacent(1)<0;playableButton.textContent="Skip external-only: "+(playableOnly?"on":"off");playableButton.setAttribute("aria-pressed",String(playableOnly))}
function clearProvider(){
 ++playerRevision;
 spotifyController?.destroy();spotifyController=null;
 host.replaceChildren();playRequested=false
}
function spotifyEmbedAPI(){
 if(spotifyAPI)return spotifyAPI;
 spotifyAPI=new Promise(resolve=>{
  const script=make("script");
  const timeout=setTimeout(()=>resolve(null),1800);
  const finish=api=>{clearTimeout(timeout);resolve(api)};
  root.onSpotifyIframeApiReady=finish;
  script.src="https://open.spotify.com/embed/iframe-api/v1";
  script.async=true;script.addEventListener("error",()=>finish(null),{once:true});
  doc.head.append(script)
 });
 return spotifyAPI
}
function appendFrame(r,spec){
 const f=make("iframe","sl-p-embed");
 f.src=spec.src;f.title=spec.name+" player — "+r.title;f.height=String(spec.height);
 f.allow="autoplay; encrypted-media; fullscreen; picture-in-picture";
 f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";
 host.append(f)
}
async function playSpotify(r,e,spec,revision){
 const api=await spotifyEmbedAPI();
 if(revision!==playerRevision)return;
 if(!api){appendFrame(r,spec);return}
 const mount=make("div");host.append(mount);
 try{
  api.createController(mount,{uri:"spotify:"+e.kind+":"+e.id,width:"100%",height:spec.height},controller=>{
   if(revision!==playerRevision){controller.destroy();return}
   spotifyController=controller;
   const iframe=host.querySelector("iframe");
   if(iframe){iframe.classList.add("sl-p-embed");iframe.title=spec.name+" player — "+r.title}
   controller.addListener("ready",()=>{if(revision===playerRevision)controller.play()});
   controller.addListener("playback_started",()=>{if(revision===playerRevision)notice.textContent=""})
  })
 }catch{host.replaceChildren();appendFrame(r,spec)}
}
function renderProvider(r,e,start=false){
 const spec=frame(e,start);
 clearProvider();activeID=r.id;activeProvider=e;playRequested=start;
 original.href=r.url;original.textContent=urlOf(r.url)?.hostname==="music.youtube.com"&&urlOf(r.url)?.pathname==="/search"?"Search YouTube Music ↗":"Open original release ↗";
 if(e?.source&&e.source!==r.url){providerLink.href=e.source;providerLink.textContent="Open "+(spec?.name||"provider")+" ↗";providerLink.hidden=false}else{providerLink.hidden=true;providerLink.removeAttribute("href")}
 if(spec){
  if(e.provider==="spotify"&&start)playSpotify(r,e,spec,playerRevision);
  else appendFrame(r,spec);
  notice.textContent=spec.name==="Apple Music"?"Press play to preview. Full tracks require eligible Apple Music access.":start&&["youtube","spotify","soundcloud"].includes(e.provider)?"If playback doesn’t start, press Play in the "+spec.name+" player.":"Press Play in the "+spec.name+" player."
 }
 else notice.textContent="No verified in-site source yet. You can search for this recording using the link below, or choose the next record.";
 if(e?.recordingLabel)notice.textContent=e.recordingLabel+" · "+notice.textContent;
 const options=choices(r);
 youtubeSearch.href="https://www.youtube.com/results?search_query="+encodeURIComponent(r.artist+" "+r.title);
 youtubeSearch.hidden=options.some(m=>m.provider==="youtube")||original.textContent.startsWith("Search YouTube");
 providerButtons.replaceChildren();providerButtons.hidden=options.length<2;
 for(const item of options){const selected=frame(item).src===frame(e)?.src;const b=button(frame(item).name,()=>{if(!selected){renderProvider(r,item,true);refreshQueue()}},"sl-p-button sl-p-provider");b.setAttribute("aria-pressed",String(selected));providerButtons.append(b)}
}
function select(i,start=false){
 if(i<0||i>=items.length)return;build();index=i;const r=items[i];panel.hidden=false;doc.body.classList.add("sl-player-open");
 title.textContent=r.title;applyCompact();
 if(activeID!==r.id||(start&&!playRequested))renderProvider(r,activeID===r.id?activeProvider:source(r),start);
 else if(start)spotifyController?.play();
 refreshQueue();persist()
}
function play(r,list=[r]){if(!r)return;compact=false;if(queueDetails)queueDetails.open=false;items=clean(list);if(!items.some(x=>x.id===r.id))items=clean([r,...items]);select(items.findIndex(x=>x.id===r.id),true)}
function step(d){const i=adjacent(d);if(i>=0)select(i,true)}
function stop(){if(!panel)return;queueDetails.open=false;clearProvider();activeID=null;activeProvider=null;panel.hidden=true;syncCloseWatcher();doc.body.classList.remove("sl-player-open");doc.documentElement.style.setProperty("--sl-player-space","0px")}
function resume(){if(index>=0){compact=false;select(index)}}
function action(r,list){return button("▶ Play here",()=>play(r,list),"sl-d-button sl-p-launch")}
function addNext(r){if(!r)return;const current=items[index];if(current?.id===r.id)return;items=clean(items.filter(x=>x.id!==r.id));index=current?items.findIndex(x=>x.id===current.id):-1;items.splice(index+1,0,r);if(index<0)index=0;items=clean(items);if(panel&&!panel.hidden)refreshQueue();persist()}
function auditVideos(){
 videoIndex=null;
 const tracks=[...records,...(data?.nativeCatalogue||[]).map(m=>({...m,url:m.originalUrl})),...(data?.upcomingReleases||[]),...(data?.archiveTracks||[]).map(([artist,title])=>({artist,title})),...(data?.reviewedNativeEmbeds||[]).map(m=>({...m,embedUrl:m.source})),...(root.__slCharts?.charts||[]).flatMap(c=>c.rows.map(m=>({...m,title:m.playTitle||m.title,id:"chart:"+c.id+":"+m.rank})))];
 const missing=[],errors=[];
 for(const track of tracks){
  const options=choices(track);
  if(options[0]?.provider==="youtube")continue;
  const row=[track.id,track.artist,track.title];
  missing.push(row);
  if(options.some(e=>e.provider==="youtube"))errors.push(row);
 }
 return {total:tracks.length,missing,errors}
}
root.SUBLEVELPlayer=Object.freeze({auditVideos,play,action,available,resume,stop,minimize,addNext,hasSession:()=>index>=0,updateQueue(list,id){if(!panel||panel.hidden||!items.some(r=>r.id===id)||items.some(r=>r.id.startsWith("chart:")))return;const updated=clean(list);if(!updated.length)return;const current=items[index]?.id;items=updated;index=items.findIndex(r=>r.id===current);if(index<0){stop();index=0}else{refreshControls();meta.textContent=items[index].artist+" · "+(index+1)+"/"+items.length;redrawQueue();refreshControls()}persist()}});
// Integrate the original magazine's native track rows without replacing
// their artwork, saving, details, or original source URLs.
const identityText=v=>(v||"").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
function nativeRecord(row){
 const title=row.querySelector(".tracktitle strong,.tracktitle b")?.textContent.trim();
 const artistNode=row.querySelector(".tracktitle small");
 const artist=artistNode?Array.from(artistNode.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim()||artistNode.textContent.trim():"";
 const a=row.querySelector("a.play[href]");
 const url=a?.href;
 if(!title||!artist||!urlOf(url))return null;
 // The original search link identifies the exact editorial row even when
 // metadata chips share the artist container. Never embed the search itself.
 // Compare the same exact search query after URL serialization (apostrophes
 // can become %27 when an href is resolved by the browser).
 const searchIdentity=value=>{const u=urlOf(value);if(!u||u.hostname!=="music.youtube.com"||u.pathname!=="/search"||u.hash||[...u.searchParams.keys()].some(k=>k!=="q")||u.searchParams.getAll("q").length!==1)return null;return u.searchParams.get("q")};
 const query=searchIdentity(url);
 const exactRow=query&&data?.nativeCatalogue?.find(m=>searchIdentity(m.originalUrl)===query&&m.title===title);
 if(exactRow&&library.has(lookupKey(exactRow.artist,title)))return {id:"native:"+query,title,artist:exactRow.artist,url};
 const matches=v=>v.title===title&&(v.originalUrl===url||(query!==null&&searchIdentity(v.originalUrl)===query))&&identityText(artist).startsWith(identityText(v.artist));
 const reviewed=(data?.reviewedNativeEmbeds||[]).find(matches);
 const apple=(data?.reviewedNativeApple||[]).find(v=>matches(v)&&fromURL(v.source)?.provider==="apple"&&fromURL(v.source)?.kind==="track");
 const preferred=reviewed||apple;
 if(preferred){
  const track={id:"native:"+preferred.title+":"+preferred.artist,title,artist:preferred.artist,url,embedUrl:preferred.source,alternateEmbedUrl:reviewed&&apple?apple.source:undefined};
  if(available(track))return track
 }
 const exact=r=>identityText(r.title)===identityText(title)&&identityText(r.artist)===identityText(artist);
 const catalogue=records.filter(exact);
 if(catalogue.length===1&&available(catalogue[0]))return {...catalogue[0],url};
 const direct=fromURL(url);
 if(direct&&direct.kind!=="album"&&direct.kind!=="playlist")return {id:"native:"+title+":"+artist,title,artist,url};
 const found=(root.__slCharts?.charts||[]).flatMap(c=>c.rows.filter(exact)).filter(r=>r.embedUrl||r.embedSpec);
 // Only use an exact matching chart identity if provider references agree.
 const unique=new Map(found.map(r=>[JSON.stringify([r.embedUrl||"",r.alternateEmbedUrl||"",r.embedSpec||null]),r]));
 if(unique.size===1){const r=[...unique.values()][0];const track={id:"native:"+title+":"+artist,title,artist,url,embedUrl:r.embedUrl,alternateEmbedUrl:r.alternateEmbedUrl,embedSpec:r.embedSpec};if(available(track))return track}
 return {id:"native:"+title+":"+artist,title,artist,url};
}
function nativeRows(app){return [...app.querySelectorAll(".tracks:not(.sl-chart-native-list) .track")].filter(row=>!row.closest(".sl-chart-inline")&&row.getClientRects().length)}
function enhanceNative(app){
 if(!app.querySelector(".roomhead"))return;
 for(const row of nativeRows(app)){
  const a=row.querySelector("a.play[href]");if(!a)continue;
  const r=nativeRecord(row),can=!!r&&available(r);
  if(can){a.dataset.slNativePlay="true";a.setAttribute("aria-label","Play "+r.title+" here");a.title="Play here"}else if(r){delete a.dataset.slNativePlay;a.setAttribute("aria-label","Find playback for "+r.title);a.title="No verified embed yet — open listening options"}
 }
}
function findByQuery(q){
 const pool=[...records,...(data?.nativeCatalogue||[]),...(data?.upcomingReleases||[]),...(data?.archiveTracks||[]).map(([artist,title])=>({artist,title})),...videoLibrary.map(([artist,title])=>({artist,title}))];
 return pool.find(m=>m.artist+" "+m.title===q)
}
doc.addEventListener("click",e=>{
 if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const primary=e.target.closest?.("a.play[href],a.listen-main[href],a.xlisten[href],.actions a.primary[href]");
 const link=urlOf(primary?.href);
 if(!(primary?.matches("a.play")&&primary.closest(".tracks")&&doc.querySelector("#app .roomhead"))&&link?.hostname==="music.youtube.com"&&link.pathname==="/search"){
  const q=link.searchParams.get("q");
  const track=q&&findByQuery(q);
  if(track){e.preventDefault();e.stopImmediatePropagation();play({...track,url:primary.href,id:track.id||"search:"+q});return}
 }
 const a=e.target.closest?.("#app .tracks:not(.sl-chart-native-list) a.play[href]");
 const app=doc.getElementById("app");if(!a||!app?.querySelector(".roomhead")||a.closest(".sl-chart-inline"))return;
 const row=a.closest(".track"),r=row&&nativeRecord(row);
 if(!r)return;
 // Keep the primary play action on-site, even when a verified source is missing.
 // The player explicitly presents the original search link as an optional fallback.
 e.preventDefault();e.stopImmediatePropagation();
 play(r,nativeRows(app).map(nativeRecord).filter(Boolean))
},true);
function mount(){
 const app=doc.getElementById("app");if(!app)return;
 enhanceNative(app);
 const norm=v=>(v||"").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
 for(const hero of app.querySelectorAll(".sl-dossier-hero")){if(hero.parentElement.querySelector(".sl-p-dossier"))continue;const t=norm(hero.querySelector("h2")?.textContent),a=norm(hero.querySelector(".sl-dossier-artist")?.textContent);if(!t||!a)continue;const m=records.filter(r=>norm(r.title)===t&&norm(r.artist)===a&&available(r));if(m.length===1){const b=action(m[0],records.filter(available));b.classList.add("sl-p-dossier");hero.after(b)}}
 if(index>=0&&!app.querySelector(".sl-p-resume")&&app.querySelector(".night-home")){const b=button("Resume music player →",resume,"sl-p-resume");app.querySelector(".night-home").prepend(b)}
}
let pending=false;const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;mount()})}};
const app=doc.getElementById("app");if(app)new MutationObserver(schedule).observe(app,{childList:true,subtree:true});schedule();
})(globalThis);
