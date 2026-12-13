"use strict";
// Browser smoke test against the actual generated site, not a recreation.
// Network isolated: no requests to remote music services, account APIs or tracking.
const path=require("node:path"),fs=require("node:fs"),http=require("node:http"),assert=require("node:assert/strict");
const deps=process.env.SL_QA_DEPS||"/tmp/sublevel-qa/node_modules";
const puppeteer=require(path.join(deps,"puppeteer-core"));
const chromium=require(path.join(deps,"@sparticuz/chromium"));
const root=path.resolve(process.argv[2]||"crate-public");
const server=http.createServer((req,res)=>{
 try{let p=path.resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));if(!p.startsWith(root+path.sep)&&p!==root){res.writeHead(403).end();return}if(p===root)p=path.join(root,"index.html");
 const data=fs.readFileSync(p),type={".html":"text/html; charset=utf-8",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".json":"application/json"}[path.extname(p)]||"application/octet-stream";res.writeHead(200,{"Content-Type":type});res.end(data)
 }catch{res.writeHead(404).end()}
});
(async()=>{
 let browser;let failures=0;const checks=[];
 try{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 chromium.setGraphicsMode=false;
 browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:[...chromium.args,"--disable-dev-shm-usage"],headless:true,defaultViewport:{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}});
 let page;let runtimeErrors=0;
 const makePage=async()=>{const page=await browser.newPage();page.setDefaultTimeout(6000);await page.setRequestInterception(true);
 page.on("request",r=>{const u=r.url();if(u.startsWith(origin+"/")||u.startsWith("data:")||u.startsWith("blob:")||u==="about:blank")r.continue().catch(()=>{});else if(r.resourceType()==="image"&&/^https:\/\/([a-z0-9-]+\.(?:mzstatic\.com|bcbits\.com|shopify\.com)|coverartarchive\.org|i\.scdn\.co|geo-static\.traxsource\.com|www\.beatstats\.com)\//.test(u)){r.respond({status:200,contentType:"image/jpeg",body:fs.readFileSync(path.join(root,"section-art","warehouse.jpg"))}).catch(()=>{})}else r.abort().catch(()=>{})});
 page.on("pageerror",()=>runtimeErrors++);return page};
 page=await makePage();
 await page.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:15000});await page.waitForSelector("#app .night-home");
 const audit=await page.evaluate(()=>window.SUBLEVELPlayer.auditVideos());
 console.log("YouTube coverage",audit.total-audit.missing.length,"of",audit.total);
 for(let i=0;i<audit.missing.length;i+=10)console.log("YouTube links needed",JSON.stringify(audit.missing.slice(i,i+10)));
 assert.equal(audit.errors.length,0,"YouTube must be the first player when available");

 const check=async(name,fn)=>{try{await fn();checks.push(name+" PASS")}catch(e){failures++;checks.push(name+" FAIL ("+(e.name==="AssertionError"?"assertion":"navigation/runtime")+")");console.log("QA diagnostic "+name+": "+String(e.message).slice(0,500));if(name.includes("Back and Forward")){const state=await page.evaluate(()=>({history:history.state?.sublevelNavigationV1,nav:document.querySelector(".bottom button.active")?.dataset.navLabel,room:document.querySelector(".roomhead h1")?.textContent,dialog:document.querySelector(".sl-discovery-dialog[open]")?.dataset.room})).catch(()=>null);console.log("SUBLEVEL_BACK_DIAGNOSTIC "+JSON.stringify(state))}}};
 const settle=()=>new Promise(r=>setTimeout(r,220));
 const clickStable=async selector=>{
   await page.waitForSelector(selector,{visible:true});
   try{await page.click(selector)}catch(e){if(!/Node is detached from document/.test(String(e.message)))throw e;await settle();await page.waitForSelector(selector,{visible:true});await page.click(selector)}
 };
 const nav=async name=>{await clickStable('.bottom button[data-nav-label="'+name+'"]');await settle();await page.waitForFunction(name=>document.querySelector(".bottom button.active")?.dataset.navLabel===name,{},name)};
 const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
 await check("390px homepage layout",async()=>{await page.waitForSelector(".sl-home-index");assert.equal(await overflow(),false)});
 await check("Record of the Day random chart hits and original restore",async()=>{
 await nav("Today");await page.waitForSelector(".sl-rod-shuffle",{visible:true});
 const selector=".sl-rod-feature>button.ed-record";
 const original=await page.$eval(selector,n=>{window.__qaRecordBanner=n;const r=n.getBoundingClientRect();return {text:n.textContent,art:n.querySelector(".cover img")?.getAttribute("src"),width:r.width,height:r.height}});
 const seen=new Set();let lastArt=original.art;
 for(let i=0;i<5;i++){
  await clickStable(".sl-rod-shuffle");await page.waitForSelector(selector+".sl-rod-random",{visible:true});
  const item=await page.$eval(selector,n=>{const chart=window.__slCharts.charts.find(c=>c.id===n.dataset.chartId),r=chart?.rows.find(r=>String(r.rank)===n.dataset.rank),img=n.querySelector(".cover img"),card=n.getBoundingClientRect(),art=img.getBoundingClientRect(),b=n.parentElement.querySelector(".sl-rod-shuffle").getBoundingClientRect();return {key:n.dataset.recordKey,rank:Number(n.dataset.rank),valid:!!r&&["verified","weekly"].includes(chart.status)&&n.querySelector(".ed-recordtext b").textContent===r.title&&n.querySelector(".ed-recordtext small").textContent===r.artist&&img.getAttribute("src")===r.art,art:img.getAttribute("src"),sameNode:n===window.__qaRecordBanner,count:document.querySelectorAll(".ed-rotation .ed-record").length,width:card.width,height:card.height,fullBleed:Math.abs(art.width-card.width)<2&&Math.abs(art.height-card.height)<2&&getComputedStyle(img).objectFit==="cover",inside:b.left>=card.left&&b.right<=card.right&&b.top>=card.top&&b.bottom<=card.bottom}});
  assert.ok(item.valid&&item.rank>=1&&item.rank<=10,"Exact ranked record and art");assert.ok(!seen.has(item.key),"No repeated track");seen.add(item.key);
  assert.ok(item.sameNode&&item.count===1&&item.fullBleed&&item.inside,"Exactly one original banner, full artwork and integrated control: "+JSON.stringify(item));assert.ok(Math.abs(item.width-original.width)<2&&Math.abs(item.height-original.height)<2,"Unchanged banner dimensions");
  assert.ok(item.art,"Selected record has source artwork");lastArt=item.art;
  assert.equal(await overflow(),false);
 }
 const before=page.url(),expected=await page.$eval(selector,n=>n.querySelector(".ed-recordtext b").textContent);
 await clickStable(selector);await page.waitForSelector(".sl-player:not([hidden]) iframe");assert.equal(page.url(),before);assert.equal(await page.$eval(".sl-p-copy strong",n=>n.textContent),expected);await clickStable('.sl-player button[aria-label="Stop and close player"]');
 await clickStable(".sl-rod-restore");
 const restored=await page.$eval(selector,n=>({sameNode:n===window.__qaRecordBanner,text:n.textContent,art:n.querySelector(".cover img")?.getAttribute("src"),count:document.querySelectorAll(".ed-rotation .ed-record").length,random:n.classList.contains("sl-rod-random")}));
 assert.ok(restored.sameNode&&restored.count===1&&!restored.random);assert.equal(restored.text,original.text);assert.equal(restored.art,original.art);
 });
 await check("Homepage editorial banner coherence",async()=>{
 await nav("Today");await page.waitForSelector(".sl-d-entry .sl-d-dig-image");
 for(const width of [320,390,430,1280]){
  await page.setViewport({width,height:844,isMobile:width<800,hasTouch:width<800,deviceScaleFactor:1});await page.waitForSelector(".sl-d-entry .sl-d-dig-copy");await page.waitForSelector(".sl-rod-feature");await page.waitForFunction(()=>{const i=document.querySelector(".sl-d-dig-image");return i?.complete&&i.naturalWidth>0});
  const geometry=await page.evaluate(()=>{const dig=document.querySelector(".sl-d-entry"),record=document.querySelector(".sl-rod-feature"),image=dig.querySelector(".sl-d-dig-image"),copy=dig.querySelector(".sl-d-dig-copy"),a=dig.getBoundingClientRect(),b=record.getBoundingClientRect(),c=copy.getBoundingClientRect(),d=image.getBoundingClientRect();return {width:a.width,recordWidth:b.width,aligned:Math.abs(a.left-b.left)<2,copy:c.width,image:d.width,height:a.height,angle:getComputedStyle(image).clipPath,border:getComputedStyle(dig).borderLeftWidth,recordBorder:getComputedStyle(record).borderLeftWidth,imageHeight:d.height,decoded:image.complete&&image.naturalWidth>0,copyInside:c.left>=a.left&&c.right<=a.right&&c.top>=a.top&&c.bottom<=a.bottom,art:image.getAttribute("src"),kind:image.dataset.artKind}});
  console.log("SUBLEVEL_HOME_EDITORIAL "+JSON.stringify({width,...geometry}));
  assert.ok(geometry.copyInside&&geometry.copy>=120&&Math.abs(geometry.image-geometry.width)<2&&Math.abs(geometry.imageHeight-geometry.height)<2&&geometry.angle==="none"&&geometry.height<=200&&geometry.kind==="scene"&&geometry.art==="section-art/daily-dig.jpg"&&geometry.decoded,width+" full-bleed photographic Daily Dig");
  assert.equal(geometry.border,"0px","No Daily Dig green edge strip");assert.equal(geometry.recordBorder,"0px","No Record of the Day green edge strip");if(width<800){assert.ok(geometry.aligned&&Math.abs(geometry.width-geometry.recordWidth)<2,"Mobile feature alignment")}
  assert.equal(await overflow(),false);
 }
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await nav("Today");
 });
 await check("Daily Dig and listening queue",async()=>{
 await clickStable(".sl-d-entry");await page.waitForSelector(".sl-discovery-dialog[open]");assert.equal(await page.$eval(".sl-discovery-dialog",d=>d.scrollWidth>d.clientWidth+2),false);
 const edition=await page.evaluate(()=>{const D=window.__slDiscovery,today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());const f=D.editorialFeature;if(f?.date!==today||f.ids.length!==10)return null;return {expected:f.ids.map(id=>D.items.find(r=>r[0]===id)?.[1]),actual:[...document.querySelectorAll(".sl-discovery-dialog .sl-d-list")][0]&&[...document.querySelectorAll(".sl-discovery-dialog .sl-d-list:first-of-type .sl-d-record h3")].slice(0,10).map(x=>x.textContent),firstList:[...document.querySelector(".sl-discovery-dialog .sl-d-list")?.querySelectorAll(".sl-d-record h3")||[]].map(x=>x.textContent)}});
 if(edition)assert.deepEqual(edition.firstList,edition.expected,"today's editorial release order");
 const shelf=await page.evaluate(()=>{const rows=[...document.querySelectorAll(".sl-d-daily-shelf>.sl-d-daily-row")];return {count:rows.length,unique:new Set(rows.map(n=>n.querySelector(".sl-d-daily-detail").getAttribute("aria-label"))).size,archiveInline:!!document.querySelector(".sl-d-catalogue"),visibleExtras:[...document.querySelectorAll(".sl-d-daily-more")].every(d=>!d.open),controls:rows.every(n=>[...n.querySelectorAll(".sl-d-daily-controls button")].every(b=>b.getBoundingClientRect().height>=44)),art:rows.every(n=>{const i=n.querySelector(".sl-d-small-cover");return !i||Object.values(window.__slDiscovery.artwork).includes(i.getAttribute("src"))})}});
 assert.equal(shelf.count,10);assert.equal(shelf.unique,10);assert.ok(!shelf.archiveInline&&shelf.visibleExtras&&shelf.controls&&shelf.art,"Compact verified daily shelf without expanded archive or guide");
 const stories=await page.evaluate(()=>{const rows=[...document.querySelectorAll(".sl-d-daily-row")];return rows.map(row=>({teaser:row.querySelector(".sl-d-dig-teaser")?.textContent.trim(),closed:row.querySelector(".sl-d-dig-story-toggle")?.open===false,labels:[...row.querySelectorAll(".sl-d-dig-story-block>.sl-d-kicker")].map(n=>n.textContent),sources:[...row.querySelectorAll(".sl-d-dig-source")].every(a=>a.href.startsWith("https://"))}))});
 assert.ok(stories.every(s=>s.teaser&&s.closed&&s.labels.length>=2&&s.sources),"Every Daily Dig pick has compact editorial context and sourced expandable notes");
 await clickStable(".sl-d-daily-row:first-child .sl-d-dig-story-toggle summary");assert.equal(await page.$eval(".sl-d-dig-story-toggle",n=>n.open),true);
 await clickStable(".sl-d-daily-row:first-child .sl-d-dig-story-toggle summary");assert.equal(await page.$eval(".sl-d-dig-story-toggle",n=>n.open),false);

 for(const width of [320,390,430]){await page.setViewport({width,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await settle();assert.equal(await page.$eval(".sl-discovery-dialog",d=>d.scrollWidth>d.clientWidth+2),false,width+" daily shelf overflow");}
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await settle();

 const listen=await page.evaluate(()=>{const b=[...document.querySelectorAll(".sl-discovery-dialog button")].find(x=>x.textContent.includes("Start listening"));if(!b)return false;b.click();return true});assert.ok(listen);
 await page.waitForSelector(".sl-d-queue");assert.ok(await page.$(".sl-d-queue-row"));
 assert.equal(await page.$eval(".sl-d-queue",d=>d.open),false,"Listening queue starts collapsed");
 assert.equal(await page.$eval(".sl-d-queue-row",n=>n.getClientRects().length),0,"Queue rows initially hidden");
 await clickStable(".sl-d-queue summary");assert.equal(await page.$eval(".sl-d-queue",d=>d.open),true);assert.ok(await page.$eval(".sl-d-queue-row",n=>n.getClientRects().length>0));
 await clickStable(".sl-d-queue summary");assert.equal(await page.$eval(".sl-d-queue",d=>d.open),false);

 assert.ok(await page.$(".sl-d-release-hero h1"));assert.deepEqual(await page.$$eval(".sl-d-release-meta dt",nodes=>nodes.slice(0,3).map(n=>n.textContent)),["Genre","Release date","Playback"]);assert.equal(await page.$eval(".sl-discovery-dialog",d=>d.scrollWidth>d.clientWidth+2),false);
 await page.click(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);
 });
 await check("Discovery room theme and on-screen navigation",async()=>{
 await nav("Today");await clickStable(".sl-d-entry");await page.waitForSelector(".sl-discovery-dialog[open] .sl-d-editorial-head");
 const go=async label=>{assert.ok(await page.evaluate(label=>{const b=[...document.querySelectorAll(".sl-d-screen-nav button")].find(n=>n.textContent.includes(label));if(!b)return false;b.click();return true},label));await settle()};
 await page.waitForFunction(()=>document.querySelector(".sl-d-editorial-photo")?.naturalWidth>0);
 assert.equal(await page.$eval(".sl-d-editorial-photo",n=>n.getAttribute("src")),"section-art/daily-dig.jpg");
 assert.equal(await page.$eval(".sl-d-editorial-photo",n=>getComputedStyle(n).clipPath),"none");
 assert.equal(await page.$eval(".sl-d-editorial-head",n=>getComputedStyle(n).backgroundColor),"rgb(11, 19, 21)");
 await go("Explore");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.dataset.room),"hub");
 await go("Library");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.dataset.room),"journey");
 await page.click(".sl-d-back");await page.waitForSelector(".sl-d-hub");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.dataset.room),"hub");
 await page.setViewport({width:320,height:700,isMobile:true,hasTouch:true,deviceScaleFactor:1});await settle();
 assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.scrollWidth>n.clientWidth+2),false);
 const controls=await page.$$eval(".sl-d-screen-nav button",nodes=>nodes.map(n=>n.getBoundingClientRect().height));assert.ok(controls.every(h=>h>=44));
 await go("Genres");await page.waitForSelector(".sl-chart-directory");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.open),false);
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await nav("Today");await clickStable(".sl-d-entry");await go("Home");await page.waitForSelector("#app .night-home");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.open),false);
 });
 await check("Artwork-linked archive and listening queue",async()=>{
 await nav("Today");await clickStable(".sl-d-entry");await page.waitForSelector(".sl-discovery-dialog[open]");
 await page.evaluate(()=>[...document.querySelectorAll(".sl-d-screen-nav button")].find(b=>b.textContent==="Explore").click());await settle();
 await page.evaluate(()=>[...document.querySelectorAll(".sl-d-tile")].find(b=>b.textContent.includes("On This Day")).click());await page.waitForSelector(".sl-d-history-event");
 const art=await page.evaluate(()=>{const imgs=[...document.querySelectorAll(".sl-d-history-event .sl-d-small-cover")];return {count:imgs.length,valid:imgs.every(img=>img.alt.endsWith("release artwork")&&Object.values(window.__slDiscovery.artwork).includes(img.getAttribute("src")))}});
 assert.ok(art.count>0&&art.valid,"nonempty archive artwork uses only verified release references");
 assert.ok(await page.$(".sl-d-history-event .sl-d-history-copy button"));
 await clickStable(".sl-d-back");await page.waitForSelector(".sl-d-hub");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.dataset.room),"hub");await clickStable(".sl-d-close");
 await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);
 });
 await check("Illustrated Explore shortcuts and unique room artwork",async()=>{
 await nav("Explore");await page.waitForFunction(()=>document.querySelectorAll(".sl-d-shortcut-image").length===8);
 const inspect=selector=>page.evaluate(sel=>{const imgs=[...document.querySelectorAll(sel)];return {count:imgs.length,unique:new Set(imgs.map(n=>n.getAttribute("src"))).size,known:imgs.every(n=>Object.values(window.__slDiscovery.artwork).includes(n.getAttribute("src"))||/^section-art\/(genres|warehouse|underground|afterhours|late-drive)\.jpg$/.test(n.getAttribute("src"))) }},selector);
 const entry=await inspect(".sl-d-shortcut-image");assert.equal(entry.count,8);assert.equal(entry.unique,8);assert.ok(entry.known);
 const readable=()=>page.evaluate(()=>[...document.querySelectorAll(".sl-d-shortcut")].map(b=>{const row=b.getBoundingClientRect(),copy=b.querySelector(".sl-d-shortcut-copy").getBoundingClientRect(),img=b.querySelector(".sl-d-shortcut-image")?.getBoundingClientRect(),arrow=b.querySelector(".sl-d-shortcut-arrow").getBoundingClientRect();return {row:row.width,height:row.height,copy:copy.width,copyLeft:copy.left,copyRight:copy.right,artRight:img?.right||row.left,arrowLeft:arrow.left,titleHeight:b.querySelector("strong").getBoundingClientRect().height}}));
 for(const width of [320,360,390,430,700,1280]){
   await page.setViewport({width,height:844,isMobile:width<700,hasTouch:width<700,deviceScaleFactor:1});await settle();await page.waitForFunction(()=>document.querySelectorAll(".sl-d-shortcut").length===8);
   const cards=await readable();assert.equal(cards.length,8);
   for(const card of cards){assert.ok(card.copy>=Math.min(120,card.row*.42),width+" readable text: "+JSON.stringify(card));assert.ok(card.copyLeft>=card.artRight-1&&card.copyRight<=card.arrowLeft+1,width+" correct column order");assert.ok(card.height<=130&&card.titleHeight<=42,width+" compact readable card "+JSON.stringify(card))}
 }
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await settle();

 // Changing isMobile during viewport emulation can reload the native app. Restore Explore if necessary.
  if(!await page.evaluate(()=>!!document.querySelector(".sl-d-explore .sl-d-primary")))await nav("Explore");
  await page.waitForFunction(()=>[...document.querySelectorAll(".sl-d-explore button")].some(b=>b.textContent.includes("Browse complete catalogue")&&b.getClientRects().length));
  await clickStable(".sl-d-explore .sl-d-primary");await page.waitForFunction(()=>document.querySelectorAll(".sl-d-hub .sl-d-tile-image").length===8);
 const hub=await inspect(".sl-d-tile-image");assert.equal(hub.count,8);assert.equal(hub.unique,8);assert.ok(hub.known);
 const labels=await page.evaluate(()=>{const cards=[...document.querySelectorAll(".sl-d-label-card")],imgs=cards.flatMap(c=>[...c.querySelectorAll("img")]);return {count:cards.length,art:imgs.length,unique:new Set(imgs.map(i=>i.src)).size,expected:window.__slDiscovery.labelCatalogue.length,valid:imgs.every(i=>Object.values(window.__slDiscovery.artwork).includes(i.getAttribute("src")))}});
 assert.equal(labels.count,labels.expected);assert.ok(labels.art>0&&labels.valid&&labels.unique===labels.art);
 await page.click(".sl-d-label-card");assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.dataset.room),"label");await page.click(".sl-d-back");await page.waitForSelector(".sl-d-hub");
 await page.setViewport({width:320,height:700,isMobile:true,hasTouch:true,deviceScaleFactor:1});await settle();assert.equal(await page.$eval(".sl-discovery-dialog",n=>n.scrollWidth>n.clientWidth+2),false);
 await page.click(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);assert.equal(await overflow(),false);
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await nav("Today");
 });
 await check("Genre directory and chart selector",async()=>{
 await nav("Genres");await page.waitForSelector(".sl-chart-directory");
 const labels=await page.evaluate(()=>[...document.querySelectorAll("#app button")].filter(b=>!b.closest(".sl-chart-directory")&&b.getClientRects().length).map(b=>b.innerText.trim().replace(/\s+/g," ").slice(0,85)).filter(Boolean).slice(0,50));
 console.log("SUBLEVEL public genre view controls: "+JSON.stringify(labels));
 await page.click(".sl-chart-summary");await page.select(".sl-chart-select","House");await settle();
 assert.equal(await page.$$eval(".sl-chart-directory .sl-chart-row",rows=>rows.length),10);
 assert.equal(await overflow(),false);
 });
 await check("Every original genre room has a complete labelled chart",async()=>{
 const rooms=await page.evaluate(()=>window.__slCharts.rooms.map(r=>r[0]));
 assert.equal(rooms.length,20);
 for(const room of rooms){
   await page.select(".sl-chart-select",room);await settle();
   const expected=await page.evaluate(name=>{const f=window.__slCharts,room=f.rooms.find(r=>r[0]===name),source=f.sources.find(s=>s[0]===room[1]),chart=f.charts.find(c=>c.id===source[2]);return chart.rows.map(r=>r.title)},room);
   const actual=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-chart-directory .sl-chart-row strong"),r=>r.textContent));
   assert.equal(actual.length,10,room);
   assert.deepEqual(actual,expected,room+" ranking order");
   assert.equal(await overflow(),false,room+" horizontal overflow");
   assert.ok(await page.$eval(".sl-chart-directory .sl-chart-status",n=>n.textContent.trim().length>0),room);
 }
 });
 await check("Combined Hip Hop and R&B chart playback",async()=>{
 await page.select(".sl-chart-select","Hip-Hop");await settle();
 const expected=await page.evaluate(()=>{const c=window.__slCharts.charts.find(x=>x.id==="hip-hop-rnb");return {count:c.rows.length,tracks:c.rows.map(r=>({id:"chart:"+c.id+":"+r.title+":"+r.artist,title:r.title,artist:r.artist,url:r.url||"https://music.youtube.com/search?q="+encodeURIComponent(r.artist+" "+r.title),embedUrl:r.embedUrl})).filter(r=>window.SUBLEVELPlayer.available(r)).map(r=>r.title)}});
 assert.equal(await page.$$eval(".sl-chart-directory .sl-chart-row",x=>x.length),expected.count);
 assert.match(await page.$eval(".sl-chart-directory h2",x=>x.textContent),/Hip Hop & R&B/);
 assert.equal(await page.$$eval(".sl-chart-directory .sl-chart-play",x=>x.length),expected.tracks.length);
 if(expected.tracks.length){await page.click(".sl-chart-directory .sl-chart-play");await page.waitForSelector(".sl-player iframe");assert.ok(await page.$eval(".sl-player .sl-p-copy strong",(n,t)=>n.textContent===t,expected.tracks[0]));await page.click('.sl-player button[aria-label="Stop and close player"]')}
 await page.select(".sl-chart-select","R&B");await settle();
 assert.equal(await page.$$eval(".sl-chart-directory .sl-chart-row",x=>x.length),expected.count);
 assert.equal(await overflow(),false);
 });
 await check("Genre room Top 10 is a native tab beside Discover 10",async()=>{
 await nav("Today");await page.waitForSelector("#app .night-home");await nav("Genres");
 const clicked=await page.evaluate(()=>{const b=[...document.querySelectorAll("#app button")].find(b=>!b.closest(".sl-chart-directory")&&/drum\s*(?:&|and)\s*bass/i.test(b.textContent)&&/discover/i.test(b.textContent));if(!b)return false;b.click();return true});assert.ok(clicked,"Could not locate D&B genre card");
 await page.waitForSelector("#app .roomhead");await settle();
 const inspect=()=>page.evaluate(()=>{const tabs=document.querySelector("#app .tabs"),buttons=Array.from(tabs?.querySelectorAll("button")||[]);const top=buttons.find(b=>b.textContent.trim()==="Top 10"),discover=buttons.find(b=>b.textContent.toLowerCase().replace(/[^a-z0-9]+/g,"")==="discover10");return {labels:buttons.map(b=>({text:b.textContent.trim(),class:b.className})),adjacent:!!top&&!!discover&&discover.nextElementSibling===top,visibleTracks:Array.from(document.querySelectorAll("#app .track")).filter(x=>x.getClientRects().length).length,chart:!!document.querySelector("#app .sl-chart-inline")}});
 const clickTab=async name=>{assert.ok(await page.evaluate(name=>{const b=Array.from(document.querySelectorAll("#app .tabs button")).find(b=>b.textContent.toLowerCase().replace(/[^a-z0-9]+/g,"")===name.toLowerCase().replace(/[^a-z0-9]+/g,""));if(!b)return false;b.click();return true},name),"Missing native tab "+name);await settle()};
 let state=await inspect();console.log("SUBLEVEL genre tab diagnostic: "+JSON.stringify(state));assert.ok(state.adjacent,"Top 10 must be immediately beside Discover 10");
 await clickTab("Discover 10");state=await inspect();assert.ok(!state.chart,"Discover tab must not show the chart");assert.ok(state.visibleTracks>0,"Discover 10 tracks visible");
 const styleOf=()=>page.evaluate(()=>{const r=Array.from(document.querySelectorAll("#app .track")).find(n=>n.getClientRects().length),line=r?.querySelector(".trackline"),cover=line?.querySelector(".cover"),title=line?.querySelector(".tracktitle");const pick=(n,keys)=>Object.fromEntries(keys.map(k=>[k,n?getComputedStyle(n)[k]:""]));return {row:pick(r,["borderRadius","backgroundColor","borderBottomWidth"]),line:pick(line,["display","paddingTop","paddingBottom","paddingLeft","paddingRight","gap","alignItems"]),cover:pick(cover,["width","height","borderRadius"]),title:pick(title?.querySelector("strong,b"),["fontSize","fontWeight","lineHeight","color"]),artist:pick(title?.querySelector("small"),["fontSize","color"]),structure:Array.from(line?.children||[]).map(n=>({tag:n.tagName,cls:n.getAttribute("class")||""}))}});
 const discoverStyle=await styleOf();console.log("SUBLEVEL native Discover card style: "+JSON.stringify(discoverStyle));
 await clickTab("Top 10");await page.waitForSelector(".sl-chart-inline .sl-chart-native-row");state=await inspect();assert.ok(state.chart&&state.adjacent);assert.equal(state.visibleTracks,10,"Only ten native ranked cards visible");
 const chartStyle=await styleOf();console.log("SUBLEVEL native Top 10 card style: "+JSON.stringify(chartStyle));
 for(const field of ["row","line","cover","title","artist"])assert.deepEqual(chartStyle[field],discoverStyle[field],"Native style parity: "+field);
 const controlCounts=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-chart-native-row"),r=>r.querySelectorAll(".trackline > .play,.trackline > .iconbtn").length));assert.ok(controlCounts.every(n=>n===3),"Three native-style track actions per ranked card");
 await page.click(".sl-chart-native-row .tracktitle");assert.equal(await page.$eval(".sl-chart-native-row .sl-chart-native-expand",n=>n.getAttribute("aria-expanded")),"true");assert.ok(await page.$(".sl-chart-native-detail:not([hidden]) a[href^='https://']"));const dossier=await page.$eval(".sl-chart-native-detail:not([hidden]) .sl-track-overview",n=>Object.fromEntries([...n.querySelectorAll("dt")].map(dt=>[dt.textContent,dt.nextElementSibling.textContent])));
 assert.equal(dossier["Chart position"],"1");
 const dates=await page.$$eval(".sl-chart-inline .sl-chart-native-row",rows=>rows.map(row=>{
  const fact=Object.values(window.__slDiscovery.chartTrackDetails||{}).find(f=>f.title===row.querySelector(".sl-chart-native-title").textContent&&f.artist===row.querySelector(".tracktitle small").textContent);
  const date=row.querySelector(".sl-track-date");
  return {expected:fact?.date,actual:date?.dateTime,ordered:!date||date.nextElementSibling?.classList.contains("sl-metrics")};
 }));
 for(const {expected,actual,ordered} of dates){assert.equal(actual,expected);assert.ok(ordered)}
 if(dates[0].expected){assert.equal(dossier["Release date"]||dossier["Edition date"],dates[0].expected);assert.ok(dossier.Duration)}
 assert.equal(await overflow(),false);
 await page.click(".sl-chart-native-row .sl-chart-native-expand");assert.equal(await page.$eval(".sl-chart-native-row .sl-chart-native-expand",n=>n.getAttribute("aria-expanded")),"false");
 const playable=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-chart-native-row button.sl-chart-native-play")).map(x=>x.getAttribute("aria-label")));assert.ok(playable.length>=3,"Three or more verified D&B chart player identities");
 await page.click(".sl-chart-native-row button.sl-chart-native-play");await page.waitForSelector(".sl-player iframe");assert.ok(await page.$(".sl-player iframe"));await page.click('.sl-player button[aria-label="Stop and close player"]');
 await page.click(".sl-chart-native-row .sl-chart-native-queue");assert.match(await page.$eval(".sl-chart-native-row .sl-chart-native-queue",n=>n.getAttribute("aria-label")),/^Queued:/);
 const actual=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-chart-inline .sl-chart-native-title"),x=>x.textContent));const expected=await page.evaluate(()=>window.__slCharts.charts.find(c=>c.id==="dnb").rows.map(r=>r.title));assert.deepEqual(actual,expected);assert.equal(await overflow(),false);
 await clickTab("Discover 10");state=await inspect();assert.ok(!state.chart&&state.visibleTracks>0,"Switching back restores Discover 10");
 await clickTab("Top 10");await page.waitForSelector(".sl-chart-inline .sl-chart-native-row");assert.equal(await page.evaluate(()=>document.querySelectorAll(".sl-chart-inline").length),1);assert.equal(await overflow(),false);
 await nav("Today");assert.equal(await page.evaluate(()=>document.getElementById("app").hasAttribute("data-sl-chart-mode")),false,"No chart state leaks to home");
 });
 await check("Dated Discover 10 matches permanent cover identities and rotates without stale artwork",async()=>{
 const has=await page.evaluate(()=>!!window.__slDiscovery.discover10?.rooms?.["Drum & Bass"]);
 if(!has){console.log("No populated daily edition; skipping actual rotation audit");return}
 await nav("Today");await nav("Genres");
 assert.ok(await page.evaluate(()=>{const card=[...document.querySelectorAll("#app .genre")].find(n=>/drum.*bass/i.test(n.querySelector(".genre-name")?.textContent));if(!card)return false;card.click();return true}));
 await page.waitForSelector(".sl-discover-daily");
 const audit=()=>page.evaluate(()=>{const D=window.__slDiscovery,E=D.discover10.rooms["Drum & Bass"];const rows=[...document.querySelectorAll(".sl-discover-row")];return {ids:rows.map(r=>r.dataset.recordId),expected:E.ids,valid:rows.every(r=>{const id=r.dataset.recordId,m=D.items.find(x=>x[0]===id),img=r.querySelector(".cover img");return !!m&&r.querySelector(".tracktitle strong").textContent===m[1]&&r.querySelector(".tracktitle small").textContent===m[2]&&img?.getAttribute("src")===D.artwork[id]}),date:document.querySelector(".sl-discover-date")?.textContent,stamp:E.date,visible:[...document.querySelectorAll("#app .track")].filter(n=>n.getClientRects().length).length}});
 let a=await audit();assert.deepEqual(a.ids,a.expected);assert.ok(a.valid&&a.date.includes(a.stamp));assert.equal(a.visible,10);
 const clickTab=async key=>{await page.evaluate(key=>[...document.querySelectorAll("#app .tabs button")].find(b=>b.textContent.toLowerCase().replace(/[^a-z0-9]/g,"")===key).click(),key);await settle()};
 const datesMatch=await page.$$eval(".sl-discover-row",rows=>rows.every(row=>{
  const date=window.SUBLEVELDiscover10.record(row.dataset.recordId).date;
  const rendered=row.querySelector(".sl-track-date");
  const expected=/^\d{4}(?:-\d{2}-\d{2})?$/.test(date)?date:"";
  return (rendered?.textContent||"")===expected&&(!rendered||rendered.nextElementSibling?.classList.contains("sl-metrics"));
 }));
 assert.ok(datesMatch,"Verified release years and dates appear above BPM and key");
 await clickStable(".sl-discover-row .play[data-sl-native-play=true]");await page.waitForSelector(".sl-player iframe");await clickStable('.sl-player button[aria-label="Stop and close player"]');
 await clickStable(".sl-discover-row .expandarrow");assert.ok(await page.$(".sl-discover-row .sl-discover-detail:not([hidden])"));
 assert.ok(await page.$(".sl-discover-row .sl-discover-detail:not([hidden]) .sl-track-overview .sl-d-release-meta"));
 assert.ok(await page.$(".sl-discover-row .sl-discover-detail:not([hidden]) a.sl-genre-source[href^='https://']"));
 const dossierKey = "allnight";
 const dossier = `.sl-discover-row[data-record-id="${dossierKey}"]`;
 if(await page.$(dossier)){
  await page.$eval(dossier+" .expandarrow",button=>button.click());
  assert.match(await page.$eval(dossier+" .sl-research-edition",n=>n.textContent),/Pat Fulgoni/);
 }
 await page.$eval(".sl-discover-original",button=>button.click());
 await page.waitForFunction(()=>[...document.querySelectorAll("#app .tracks:not(.sl-discover-list) .track")].some(n=>n.getClientRects().length));
 assert.equal(await page.$eval(".sl-discover-list",n=>getComputedStyle(n).display),"none");
 await page.$eval(".sl-discover-original",button=>button.click());
 await page.waitForSelector(".sl-discover-list",{visible:true});

 // Rotate the actual feed in this isolated browser only, then restore it.
 await page.evaluate(()=>{window.__slDiscovery.discover10.rooms["Drum & Bass"].ids.reverse()});
 try{await clickTab("top10");await clickTab("discover10");a=await audit();assert.deepEqual(a.ids,a.expected);assert.ok(a.valid,"Reordered recordings retain their own covers");assert.equal(a.visible,10)}
 finally{await page.evaluate(()=>window.__slDiscovery.discover10.rooms["Drum & Bass"].ids.reverse());await clickTab("top10");await clickTab("discover10")}
 assert.equal(await overflow(),false);await nav("Today")
 });
 await check("Weekly featured genres keep Drum & Bass and preserve the directory",async()=>{
 const preview=await makePage();
 try{
  await preview.evaluateOnNewDocument(()=>{
   const BrowserDate=Date,fixed=BrowserDate.parse("2026-11-30T12:00:00Z");
   window.Date=class extends BrowserDate{
    constructor(...args){super(...(args.length?args:[fixed]))}
    static now(){return fixed}
   };
  });
  await preview.goto(origin+"/",{waitUntil:"domcontentloaded"});await preview.waitForSelector(".night-home");
  await preview.$eval('.bottom [data-nav-label="Genres"]',b=>b.click());
  await preview.waitForSelector(".sl-featured-genres");
  const lineup=await preview.$$eval(".sl-featured-genres [data-genre]",bs=>bs.map(b=>b.dataset.genre));
  assert.equal(lineup[0],"Drum & Bass");assert.equal(new Set(lineup).size,3);
  assert.equal(await preview.$$eval(".genre",cards=>cards.length),20);
  await preview.$eval(".sl-featured-genres .sl-genre-back",b=>b.click());
  assert.ok(await preview.$(".sl-weekly-genres .sl-discover-archive[open]"));
  await preview.$eval('.sl-featured-genres [data-genre="Drum & Bass"]',b=>b.click());
  await preview.waitForSelector(".sl-discover-list");
 }finally{await preview.close()}
 });
 await check("Discover 10 historical edition selector and weekly directory",async()=>{
 await nav("Today");await nav("Genres");await page.waitForSelector(".sl-weekly-genres");
 const section=await page.$eval(".sl-weekly-genres",n=>({archive:!!n.querySelector(".sl-discover-archive"),closed:!n.querySelector("details")?.open}));assert.ok(section.archive&&section.closed);
 const cards=await page.evaluate(()=>[...document.querySelectorAll(".genre.genre-sleeve")].map(n=>({theme:n.dataset.slSleeveTheme,photo:!!n.querySelector(".scene-photo"),animation:[...n.querySelectorAll("*")].map(e=>getComputedStyle(e).animationName).filter(a=>a!=="none")})));
 assert.ok(cards.length&&cards.every(c=>c.theme),"Native genre sleeve theme applied");console.log("SUBLEVEL_SLEEVE_AUDIT "+JSON.stringify(cards));
 const populated=await page.evaluate(()=>!!window.__slDiscovery.discover10?.rooms?.["Drum & Bass"]);if(!populated)return;
 await page.evaluate(()=>{const d=window.__slDiscovery.discover10;window.__qaPriorArchive=d.archive;const e=d.rooms["Drum & Bass"];d.archive={...d.archive,"Drum & Bass":[{date:"2026-01-01",ids:[...e.ids].reverse()}]}});
 try{
 await page.evaluate(()=>[...document.querySelectorAll("#app .genre")].find(n=>/drum.*bass/i.test(n.querySelector(".genre-name")?.textContent)).click());
 await page.waitForSelector(".sl-discover-daily .sl-discover-archive");
 await clickStable(".sl-discover-daily .sl-discover-archive summary");
 await page.select(".sl-discover-daily .sl-discover-archive select","2026-01-01");await settle();
 const audit=await page.evaluate(()=>{const d=window.__slDiscovery,e=d.discover10.archive["Drum & Bass"][0];return {date:document.querySelector(".sl-discover-date")?.textContent,ids:[...document.querySelectorAll(".sl-discover-row")].map(n=>n.dataset.recordId),expected:e.ids,art:[...document.querySelectorAll(".sl-discover-row")].every(n=>n.querySelector(".cover img")?.getAttribute("src")===d.artwork[n.dataset.recordId])}});
 assert.ok(audit.date.includes("2026-01-01")&&audit.art);assert.deepEqual(audit.ids,audit.expected);
 const latest=await page.evaluate(()=>window.__slDiscovery.discover10.rooms["Drum & Bass"].date);await page.select(".sl-discover-daily .sl-discover-archive select",latest);await settle();
 }finally{await page.evaluate(()=>{window.__slDiscovery.discover10.archive=window.__qaPriorArchive;delete window.__qaPriorArchive});await nav("Today")}
 });
 await check("House, Techno and Garage native chart rooms",async()=>{
 for(const genre of ["House","Techno","UK Garage"]){
  await nav("Today");await nav("Genres");
  const opened=await page.evaluate(name=>{
   const norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
   const cards=Array.from(document.querySelectorAll("#app .genre"));
   const card=cards.find(n=>norm(n.querySelector(".genre-name")?.textContent)===norm(name));
   if(!card)return false;card.click();return true
  },genre);
  assert.ok(opened,"Genre card exists: "+genre);
  await page.waitForSelector("#app .roomhead");await settle();
  const tab=async name=>{assert.ok(await page.evaluate(t=>{const b=Array.from(document.querySelectorAll("#app .tabs button")).find(n=>n.textContent.toLowerCase().replace(/[^a-z0-9]/g,"")===t);if(!b)return false;b.click();return true},name));await settle()};
  await tab("discover10");
  const baseline=await page.evaluate(()=>{const t=Array.from(document.querySelectorAll(".tracks .track")).find(x=>x.getClientRects().length),s=getComputedStyle(t.querySelector(".trackline"));return [s.gap,s.paddingTop,s.paddingLeft,getComputedStyle(t.querySelector(".cover")).width]});
  await tab("top10");await page.waitForSelector(".sl-chart-native-row");
  const result=await page.evaluate(()=>{const name=document.querySelector(".roomcopy h1")?.textContent.trim()||document.querySelector(".roomhead h1")?.textContent.trim();const f=window.__slCharts,norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,""),room=f.rooms.find(r=>norm(r[0])===norm(name)),source=f.sources.find(s=>norm(s[0])===norm(room?.[1])),chart=f.charts.find(c=>c.id===source?.[2]);const rows=Array.from(document.querySelectorAll(".sl-chart-native-row")),s=getComputedStyle(rows[0].querySelector(".trackline"));return {actual:rows.map(r=>r.querySelector(".sl-chart-native-title").textContent),expected:chart?.rows.map(r=>r.title),style:[s.gap,s.paddingTop,s.paddingLeft,getComputedStyle(rows[0].querySelector(".cover")).width],visible:rows.filter(r=>r.getClientRects().length).length,controls:rows.every(r=>r.querySelectorAll(".trackline > .play,.trackline > .iconbtn").length===3)}});
  assert.equal(result.visible,10,genre);assert.deepEqual(result.actual,result.expected,genre+" chart order");assert.deepEqual(result.style,baseline,genre+" native styles");assert.ok(result.controls,genre);assert.equal(await overflow(),false,genre);
  await tab("discover10");assert.equal(await page.$(".sl-chart-inline"),null);
 }
 await nav("Today");
 });
 await check("All twenty genre rooms have the same five core tabs",async()=>{
 const rooms=await page.evaluate(()=>window.__slCharts.rooms.map(r=>r[0]));
 const expected=["discover10","top10","newreleases","abletontips","bassculture"];
 const reports=[];
 for(const genre of rooms){
  await nav("Genres");await page.waitForSelector("#app .genre");
  assert.ok(await page.evaluate(name=>{const norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");const card=[...document.querySelectorAll("#app .genre")].find(n=>norm(n.querySelector(".genre-name")?.textContent)===norm(name));if(!card)return false;card.click();return true},genre),genre+" card");
  await page.waitForSelector("#app .sl-unified-genre-tabs");await settle();
  await new Promise(r=>setTimeout(r,300));
  const entered=await page.evaluate(()=>({room:document.querySelector(".roomhead .roomcopy h1,.roomhead h1")?.textContent.trim(),home:!!document.querySelector(".night-home")}));
  const normalized=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
  assert.equal(normalized(entered.room),normalized(genre),genre+" opens directly and stays open without pressing Back");
  assert.equal(entered.home,false,genre+" must not bounce to homepage");
  const labels=await page.evaluate(()=>[...document.querySelectorAll("#app .sl-unified-genre-tabs button")].map(b=>({label:b.textContent.trim(),added:b.dataset.slGenreExtraTab||""})));
  const keys=labels.map(b=>b.label.toLowerCase().replace(/[^a-z0-9]/g,""));
  assert.deepEqual(keys.filter(k=>expected.includes(k)),expected,genre+" same ordered core tabs");
  const singleLine=await page.$eval(".sl-unified-genre-tabs",tabs=>{
   const buttons=[...tabs.querySelectorAll("button")];
   const top=buttons[0].getBoundingClientRect().top;
   return buttons.every(button=>Math.abs(button.getBoundingClientRect().top-top)<1)
    &&(tabs.scrollWidth<=tabs.clientWidth+2||getComputedStyle(tabs).overflowX==="auto");
  });
  assert.ok(singleLine,genre+" single-line, scrollable tabs");
  await page.waitForFunction(()=>{const i=document.querySelector(".roomhead .sl-genre-scene");return i?.complete&&i.naturalWidth>0});
  const scene=await page.$eval(".roomhead .sl-genre-scene",i=>({origin:i.dataset.sceneOrigin,src:i.getAttribute("src")?.slice(0,180),width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height,naturalWidth:i.naturalWidth,visible:getComputedStyle(i).visibility!=="hidden"&&getComputedStyle(i).display!=="none",credited:i.dataset.sceneOrigin==="original"||!!i.parentElement.querySelector(".sl-genre-banner-credit:not([hidden])")}));
  assert.ok(scene.visible&&scene.credited&&scene.width>=100&&scene.height>=100,genre+" decoded scene photograph and credit");
  console.log("SUBLEVEL_GENRE_SCENE "+JSON.stringify({genre,...scene}));
  const dedicated={"Rock":"scene-rock","Hip-Hop":"scene-hiphop","Indie & Alternative":"scene-indie"}[genre];
  if(dedicated){assert.equal(scene.origin,"dedicated",genre+" dedicated licensed scene must decode");assert.equal(scene.src,"section-art/"+dedicated+".jpg",genre+" distinct scene path");}

  await page.waitForFunction(()=>{const img=document.querySelector(".roomhead.sl-genre-angled>.sl-genre-scene");return img?.complete&&img.naturalWidth>0});
  const angledScene=await page.evaluate(()=>{const h=document.querySelector(".roomhead.sl-genre-angled"),img=h.querySelector(".sl-genre-scene"),rect=img.getBoundingClientRect(),box=h.getBoundingClientRect(),credit=h.querySelector(".sl-genre-banner-credit");return {origin:img.dataset.sceneOrigin,decoded:img.naturalWidth>0,visible:rect.width>box.width*.4&&rect.height>box.height*.8,angle:getComputedStyle(h,"::after").clipPath,credit:img.dataset.sceneOrigin==="original"||!!credit&&!credit.hidden,src:img.getAttribute("src").startsWith("data:")?"embedded":img.getAttribute("src")}});
  assert.ok(angledScene.decoded&&angledScene.visible&&angledScene.credit&&angledScene.angle.startsWith("polygon("),genre+" actual scene layer and angled treatment");
  console.log("SUBLEVEL_BANNER_SCENE "+JSON.stringify({genre,...angledScene}));
  const banner=await page.evaluate(()=>{const h=document.querySelector(".roomhead.sl-genre-angled"),copy=h?.querySelector(".roomcopy"),title=copy?.querySelector("h1"),controls=[...h?.querySelectorAll("button,a")||[]].map(b=>({label:b.innerText.trim(),height:b.getBoundingClientRect().height,visible:!!b.getClientRects().length}));if(!h||!copy||!title)return null;const bg=[getComputedStyle(h).backgroundImage,getComputedStyle(h,"::before").backgroundImage,...[...h.querySelectorAll("img")].map(i=>i.getAttribute("src"))].map(s=>s?.length>1000?"embedded:"+s.length:s);return {theme:h.dataset.slGenreTheme,panel:h.style.getPropertyValue("--sl-genre-panel"),accent:h.style.getPropertyValue("--sl-genre-accent"),width:h.getBoundingClientRect().width,height:h.getBoundingClientRect().height,copy:copy.getBoundingClientRect().width,title:title.getBoundingClientRect().height,controls,bg}});
  assert.ok(banner&&banner.panel&&banner.accent&&banner.width>0&&banner.copy>=120,genre+" readable themed banner");
  assert.ok(banner.controls.some(b=>/random/i.test(b.label)&&b.visible),genre+" original Random visible");
  assert.ok(banner.controls.some(b=>/pin genre|pinned/i.test(b.label)&&b.visible),genre+" original Pin genre visible");
  assert.equal(await overflow(),false,genre+" banner overflow");
  reports.push({genre,labels,banner});
  console.log("SUBLEVEL_GENRE_BANNER "+JSON.stringify({genre,...banner}));
  // Public editorial track identities only; no account/session or private data.
  const nativeTracks=await page.evaluate(()=>[...document.querySelectorAll("#app .tracks:not(.sl-chart-native-list) .track")].filter(r=>r.getClientRects().length).map(r=>({title:r.querySelector(".tracktitle strong,.tracktitle b")?.textContent.trim()||"",artist:r.querySelector(".tracktitle small")?.textContent.trim()||"",href:r.querySelector("a.play")?.getAttribute("href")||"",embedded:!!r.querySelector(".play[data-sl-native-play=true]")})));
  console.log("SUBLEVEL_NATIVE_TRACKS "+JSON.stringify({genre,tracks:nativeTracks}));
  const edition=await page.evaluate(name=>{const D=window.__slDiscovery,E=D.discover10?.rooms?.[name];if(!E)return null;const rows=[...document.querySelectorAll(".sl-discover-row")];return {expected:E.ids,actual:rows.map(r=>r.dataset.recordId),valid:rows.every(r=>{const id=r.dataset.recordId,m=D.items.find(x=>x[0]===id);return !!m&&r.querySelector(".tracktitle strong")?.textContent===m[1]&&r.querySelector(".tracktitle small")?.textContent===m[2]&&r.querySelector(".cover img")?.getAttribute("src")===D.artwork[id]}),visible:rows.filter(n=>n.getClientRects().length).length}},genre);
  if(edition){assert.deepEqual(edition.actual,edition.expected,genre+" current editorial order");assert.ok(edition.valid&&edition.visible===10,genre+" ten daily recording identities and matched artwork");console.log("SUBLEVEL_DISCOVER_EDITION "+JSON.stringify({genre,count:edition.visible,artwork:edition.valid}))}

  await page.evaluate(()=>[...document.querySelectorAll(".sl-unified-genre-tabs button")].find(b=>b.textContent.trim()==="Top 10")?.click());
  await page.waitForSelector(".sl-chart-inline .sl-chart-native-row",{visible:true});
  assert.equal(await page.$$eval(".sl-chart-inline .sl-chart-native-row",rows=>rows.length),10,genre+" ranked rows");
  for(const label of ["newreleases","abletontips","bassculture"]){
   assert.ok(await page.evaluate(key=>{const b=[...document.querySelectorAll("#app .sl-unified-genre-tabs button")].find(n=>n.textContent.toLowerCase().replace(/[^a-z0-9]/g,"")===key);if(!b)return false;b.click();return true},label),genre+" "+label);
   await settle();
   const state=await page.evaluate(key=>{const b=[...document.querySelectorAll("#app .sl-unified-genre-tabs button")].find(n=>n.textContent.toLowerCase().replace(/[^a-z0-9]/g,"")===key);const extra=document.querySelector(".sl-genre-extra");return {active:!!b&&b.matches(".active,.on,.selected,.current,[aria-selected=true],[aria-pressed=true]"),added:!!b?.dataset.slGenreExtraTab,section:extra?.dataset.section,text:extra?.innerText.length||0}},label);
   assert.ok(state.active,genre+" selected "+label);
   if(state.added)assert.ok(state.section===label&&state.text>60,genre+" supplemental content "+label);
   if(label==="newreleases"){
    const releaseRows=await page.$$eval(".sl-genre-release-list .sl-catalogue-card",rows=>rows.every(row=>
     !!row.querySelector(".trackline > .cover")&&!!row.querySelector(".trackline > .play")&&!!row.querySelector(".trackline .sl-track-date")&&
     getComputedStyle(row.querySelector(".trackline .expandarrow")).display!=="none"
    ));
    assert.ok(releaseRows,genre+" native release cards");
    assert.equal(await page.$(".sl-chart-inline"),null,genre+" clears Top 10 before showing releases");
   }
   assert.equal(await overflow(),false,genre+" "+label+" mobile overflow");
  }
  await page.evaluate(()=>[...document.querySelectorAll("#app .sl-unified-genre-tabs button")].find(b=>b.textContent.toLowerCase().replace(/[^a-z0-9]/g,"")==="discover10").click());await settle();
  assert.equal(await page.$(".sl-genre-extra"),null,genre+" restores native discovery");
 }
 await nav("Genres");
 await page.evaluate(()=>[...document.querySelectorAll(".genre")].find(card=>/drum.*bass/i.test(card.querySelector(".genre-name")?.textContent)).click());
 await page.waitForSelector(".room-actions button");
 await page.evaluate(()=>[...document.querySelectorAll(".room-actions button")].find(b=>b.textContent.includes("Subgenres")).click());
 await page.waitForFunction(()=>[...document.querySelectorAll("#app button")].some(b=>b.textContent.startsWith("Liquid")));
 await page.evaluate(()=>[...document.querySelectorAll("#app button")].find(b=>b.textContent.startsWith("Liquid")).click());
 await page.waitForSelector(".style-page .sl-unified-genre-tabs");
 await page.evaluate(()=>[...document.querySelectorAll(".style-page .release-tabs button")].find(b=>b.textContent.trim()==="New releases").click());
 await page.waitForSelector(".style-page .sl-genre-release-list .sl-catalogue-card");
 assert.ok(await page.$$eval(".style-page button",buttons=>buttons.some(b=>b.textContent.includes("Full D&B calendar"))));
 assert.equal(await overflow(),false,"Liquid release panel fits");
 console.log("SUBLEVEL all genre tab audit: "+JSON.stringify(reports));
 await nav("Today");
 });
 await check("Compact sourced BPM and key on native and chart tracks",async()=>{
 await nav("Today");await nav("Genres");
 assert.ok(await page.evaluate(()=>{const card=[...document.querySelectorAll("#app .genre")].find(n=>/drum.*bass/i.test(n.querySelector(".genre-name")?.textContent));if(!card)return false;card.click();return true}));
 await page.waitForSelector(".roomhead");await settle();
 const metrics=await page.evaluate(()=>[...document.querySelectorAll(".tracks:not(.sl-chart-native-list) .track")].filter(n=>n.getClientRects().length).map(n=>({title:n.querySelector(".tracktitle strong,.tracktitle b")?.textContent,text:n.querySelector(".tracktitle")?.textContent,source:n.querySelector(".sl-metrics")?.dataset.source})));
 assert.equal(metrics.length,10);assert.ok(metrics.every(r=>/BPM/i.test(r.text)&&/(major|minor|Key —)/i.test(r.text)));
 const reviewed=await page.evaluate(()=>window.__slDiscovery.trackMetrics||[]);for(const row of metrics){if(!row.source)continue;const matched=reviewed.filter(r=>r.title===row.title&&r.source===row.source);if(matched.length===1){const m=matched[0];if(m.bpm!=null)assert.ok(row.text.includes(m.bpm+" BPM"),row.title+" source BPM");if(m.key)assert.ok(row.text.includes(m.key),row.title+" source key")}}
 assert.equal(await overflow(),false);
 await page.evaluate(()=>[...document.querySelectorAll("#app .tabs button")].find(b=>b.textContent.trim()==="Top 10").click());await page.waitForSelector(".sl-chart-inline .sl-metrics");assert.equal(await overflow(),false);
 await nav("Today");
 });
 await check("Native genre Discover play buttons use persistent official player",async()=>{
 const minimums={"Drum & Bass":9,"UK Garage":4,"House":6,"Tech House":2,"Techno":1,"Dubstep":1,"Breakbeat / Big Beat":3,"Pop":3};const genres=Object.keys(minimums);const coverage=[];let played=0;
 for(const genre of genres){
  await nav("Today");await nav("Genres");
  assert.ok(await page.evaluate(name=>{const norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");const card=[...document.querySelectorAll("#app .genre")].find(n=>norm(n.querySelector(".genre-name")?.textContent)===norm(name));if(!card)return false;card.click();return true},genre));
  await page.waitForSelector("#app .roomhead");await settle();
  const info=await page.evaluate(()=>{const rows=[...document.querySelectorAll("#app .tracks:not(.sl-chart-native-list) .track")].filter(r=>r.getClientRects().length);const marked=rows.filter(r=>r.querySelector(".play[data-sl-native-play=true]"));return {total:rows.length,embedded:marked.length,first:marked[0]?.querySelector(".tracktitle strong,.tracktitle b")?.textContent.trim(),valid:marked.every(r=>{const b=r.querySelector(".play[data-sl-native-play=true]");return b.tagName==="BUTTON"||b.href.startsWith("https://")})}});
  assert.ok(info.total>0&&info.valid,genre+" native rows");assert.ok(info.embedded>=minimums[genre],genre+" minimum verified playback coverage: "+JSON.stringify(info));coverage.push({genre,...info});
  if(info.embedded){
   const url=page.url();const selector="#app .tracks:not(.sl-chart-native-list) .play[data-sl-native-play=true]";
   await page.waitForSelector(selector,{visible:true});
   const hit=await page.$eval(selector,n=>{n.scrollIntoView({block:"center",inline:"center",behavior:"instant"});const r=n.getBoundingClientRect(),target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {title:n.getAttribute("aria-label"),hit:target===n||n.contains(target),target:target?.className?.toString()}});
   console.log("SUBLEVEL_NATIVE_CLICK "+JSON.stringify({genre,...hit}));assert.ok(hit.hit,genre+" native play control not obscured: "+JSON.stringify(hit));
   await clickStable(selector);
   try{await page.waitForSelector(".sl-player:not([hidden]) iframe")}catch(e){throw Error(genre+" native play failed: "+e.message)}

   assert.equal(page.url(),url);assert.equal(await page.$eval(".sl-p-copy strong",n=>n.textContent),info.first);assert.ok(await page.$eval(".sl-player iframe",n=>["www.youtube-nocookie.com","open.spotify.com","w.soundcloud.com","bandcamp.com","embed.music.apple.com"].includes(new URL(n.src).hostname)));
   await clickStable('.sl-player button[aria-label="Stop and close player"]');played++;await page.waitForSelector('.sl-player[hidden]');await settle()
  }
 }
 console.log("SUBLEVEL native Discover playback coverage: "+JSON.stringify(coverage));
 assert.equal(played,genres.length,"Each audited genre opens its official embedded player");
 await nav("Today")
 });
 await check("Native unknown source opens explicit listening fallback without redirect",async()=>{
 await nav("Today");await nav("Genres");
 assert.ok(await page.evaluate(()=>{const card=[...document.querySelectorAll("#app .genre")].find(n=>n.querySelector(".genre-name")?.textContent.trim().toLowerCase()==="metal");if(!card)return false;card.click();return true}));
 await page.waitForSelector("#app .roomhead");await settle();
 const original=await page.$(".sl-discover-original");
 if(original){await original.click();await settle()}
 const sel="#app .tracks:not(.sl-chart-native-list) a.play:not([data-sl-native-play=true])";
 if(await page.$$eval(sel,links=>links.some(link=>link.getClientRects().length))){const url=page.url();await clickStable(sel);await page.waitForSelector(".sl-player:not([hidden])");assert.equal(page.url(),url);assert.equal(await page.$(".sl-player iframe"),null);assert.match(await page.$eval(".sl-p-notice",n=>n.textContent),/No verified in-site source/);assert.match(await page.$eval(".sl-p-links a",n=>n.href),/^https:\/\/music\.youtube\.com\/search/);await clickStable('.sl-player button[aria-label="Stop and close player"]')}
 await nav("Today")
 });
 await check("YouTube and Apple provider switching stays inside SUBLEVEL",async()=>{
 await page.evaluate(()=>{const c=window.__slCharts.charts.find(x=>x.id==="dj-ukg"),r=c.rows.find(r=>r.title==="Flowers (Sunship Remix)");window.SUBLEVELPlayer.play({id:"chart:"+c.id+":"+r.title+":"+r.artist,title:r.title,artist:r.artist,url:r.embedUrl,embedUrl:r.embedUrl,alternateEmbedUrl:r.alternateEmbedUrl})});
 await page.waitForSelector(".sl-player iframe");
 assert.match(await page.$eval(".sl-player iframe",n=>n.src),/youtube-nocookie\.com\/embed\/z95GDkzjezY/);
 assert.equal(await page.$eval(".sl-player iframe",n=>new URL(n.src).searchParams.get("autoplay")),"1");
 const original=page.url();await page.evaluate(()=>[...document.querySelectorAll(".sl-p-provider")].find(b=>b.textContent==="Apple Music").click());
 assert.match(await page.$eval(".sl-player iframe",n=>n.src),/embed\.music\.apple\.com\//);
 assert.equal(page.url(),original);assert.equal(await page.$eval(".sl-p-provider[aria-pressed=true]",n=>n.textContent),"Apple Music");
 await page.click('.sl-player button[aria-label="Stop and close player"]')
 });
 await check("Persistent official player",async()=>{
 await nav("Today");await page.waitForSelector(".sl-d-entry");
 await clickStable(".sl-d-entry");await page.waitForSelector(".sl-discovery-dialog[open]");
 const started=await page.evaluate(()=>{const r=window.__slDiscovery.items.find(x=>x[0]==="allnight");if(!r)return false;const items=window.__slDiscovery.items.filter(x=>["allnight","baddadan"].includes(x[0])).map(([id,title,artist,date,genre,tag,url])=>({id,title,artist,url}));window.SUBLEVELPlayer.play(items.find(x=>x.id==="allnight"),items);return true});assert.ok(started);
 await page.waitForSelector(".sl-player iframe");const src=await page.$eval(".sl-player iframe",f=>f.src);assert.match(src,/^https:\/\/www\.youtube-nocookie\.com\/embed\/iQfwIhnEe8s\?/,"Exact reviewed YouTube recording preferred to Spotify");
 await page.evaluate(()=>{window.__qaPlayerFrame=document.querySelector(".sl-player iframe")});
 await page.click(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);
 await nav("Genres");assert.equal(await page.evaluate(()=>window.__qaPlayerFrame===document.querySelector(".sl-player iframe")),true,"same iframe survives navigation");
 await page.waitForSelector(".sl-player.sl-p-compact");
 assert.equal(await page.$eval(".sl-player",n=>n.offsetHeight<95),true,"Nav minimizes player to one control bar");
 await page.click('.sl-player button[aria-label="Expand player"]');
 const entry=await page.evaluate(()=>({url:location.href,length:history.length}));
 await page.keyboard.press("Escape");
 await page.waitForSelector(".sl-player.sl-p-compact");
 assert.deepEqual(await page.evaluate(()=>({url:location.href,length:history.length})),entry,"Browser close action preserves route and history");
 assert.equal(await page.evaluate(()=>window.__qaPlayerFrame===document.querySelector(".sl-player iframe")),true,"Minimizing preserves the same iframe");
 await page.click('.sl-player button[aria-label="Expand player"]');
 await page.click(".sl-p-queue summary");await page.click(".sl-p-options button:nth-child(2)");assert.equal(await page.$eval(".sl-p-options button:nth-child(2)",b=>b.getAttribute("aria-pressed")),"true");await page.click(".sl-p-options button:first-child");await page.click(".sl-p-queue summary");await page.click('.sl-player button[aria-label="Next selection"]');await page.waitForSelector(".sl-player iframe");assert.notEqual(await page.$eval(".sl-player iframe",f=>f.src),src);
 await page.click('.sl-player button[aria-label="Stop and close player"]');assert.equal(await page.$(".sl-player iframe"),null);
 });
 await check("Persistent player queue editing preserves active iframe",async()=>{
 await nav("Today");
 await page.evaluate(()=>{const ids=["allnight","baddadan","fire","backbone"];const records=ids.map(id=>{const r=window.__slDiscovery.items.find(x=>x[0]===id);return {id:r[0],title:r[1],artist:r[2],url:r[6]}});window.SUBLEVELPlayer.play(records[0],records)});
 await page.waitForSelector(".sl-player iframe");await page.evaluate(()=>window.__qaEditFrame=document.querySelector(".sl-player iframe"));
 assert.equal(await page.$eval(".sl-p-queue",n=>n.open),false,"New persistent player session queue starts collapsed");
 await page.$eval(".sl-p-queue",n=>n.open=true);
 const before=await page.$$eval(".sl-p-queue-select",nodes=>nodes.map(n=>n.textContent.replace(/^\d+\. /,"")));
 await page.click(".sl-p-queue-row:nth-child(3) .sl-p-queue-edit:first-child");
 const after=await page.$$eval(".sl-p-queue-select",nodes=>nodes.map(n=>n.textContent.replace(/^\d+\. /,"")));assert.deepEqual(after,[before[0],before[2],before[1],before[3]]);
 await page.click(".sl-p-queue-row:nth-child(4) .sl-p-queue-edit:last-child");
 assert.equal(await page.$$eval(".sl-p-queue-select",n=>n.length),3);
 assert.equal(await page.evaluate(()=>window.__qaEditFrame===document.querySelector(".sl-player iframe")),true);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("sublevel.player.queue.v1")));assert.deepEqual(saved.items.map(r=>r.id),["allnight","fire","baddadan"]);
 assert.equal(await page.$eval(".sl-player",n=>n.scrollWidth>n.clientWidth+2),false);
 await page.click('.sl-player button[aria-label="Stop and close player"]');
 });
 await check("Listen here catalogue and real play button",async()=>{
 if(await page.$(".sl-discovery-dialog[open]")){await clickStable(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);await settle()}
 await nav("Today");await page.waitForSelector(".sl-d-playable-entry");await clickStable(".sl-d-playable-entry");await page.waitForSelector('.sl-discovery-dialog[data-room="playable"][open]');
 const count=await page.$$eval(".sl-d-results .sl-p-launch",x=>x.length);assert.ok(count>=17,"expected expanded playable catalogue");
 assert.equal(await page.$$eval(".sl-d-results .sl-p-source",x=>x.length),0,"only confirmed embed sources");
 assert.equal(await page.$(".sl-player iframe"),null,"no provider before choosing track");
 await page.click(".sl-d-results .sl-p-launch");await page.waitForSelector(".sl-player iframe");
 const src=await page.$eval(".sl-player iframe",f=>f.src);assert.ok(["open.spotify.com","www.youtube-nocookie.com","w.soundcloud.com","bandcamp.com","embed.music.apple.com"].includes(new URL(src).hostname));
 await page.click('.sl-player button[aria-label="Stop and close player"]');await page.click(".sl-d-close");
 assert.equal(await page.$(".sl-player iframe"),null);
 });
 await check("Apple Music official preview and catalogue availability filter",async()=>{
 await nav("Today");await page.waitForSelector(".sl-d-entry");await clickStable(".sl-d-entry");await page.waitForSelector(".sl-discovery-dialog[open]");
 await page.evaluate(()=>[...document.querySelectorAll(".sl-d-daily-link")].find(b=>b.textContent.includes("Browse new release archive")).click());await page.waitForSelector('.sl-discovery-dialog[data-room="dailyarchive"]');
 const weeks=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-d-results .sl-release-week[data-from]"),n=>({from:n.dataset.from,through:n.dataset.through,open:n.open})));assert.equal(weeks.length,4);assert.deepEqual(weeks.map(x=>x.open),[true,false,false,false]);for(let i=0;i<4;i++){assert.equal(Date.parse(weeks[i].through)-Date.parse(weeks[i].from),6*86400000);if(i)assert.equal(Date.parse(weeks[i-1].from)-Date.parse(weeks[i].through),86400000)}
 await clickStable(".sl-d-results .sl-release-week:nth-child(2) summary");assert.equal(await page.$eval(".sl-d-results .sl-release-week:nth-child(2)",n=>n.open),true);
 const select='select[aria-label="Filter by availability"]';await page.waitForSelector(select);await page.select(select,"covered");await settle();
 const count=await page.evaluate(()=>{const r=document.querySelector(".sl-d-results");return {all:r.querySelectorAll(".sl-d-record").length,empty:r.querySelectorAll(".sl-d-record.sl-d-no-art").length}});assert.ok(count.all>0);
 // Provider images are deliberately blocked, so inspect filter membership using original record titles.
 const shown=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-d-results .sl-d-record h3"),x=>x.textContent));const valid=await page.evaluate(()=>window.__slDiscovery.items.filter(r=>window.__slDiscovery.artwork[r[0]]).map(r=>r[1]));assert.ok(shown.every(t=>valid.includes(t)));
 await page.select(select,"tracklist");await settle();
 const factTitles=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-d-results .sl-d-record h3"),x=>x.textContent));
 const factExpected=await page.evaluate(()=>Object.values(window.__slDiscovery.releaseFacts).map(x=>x.title));
 assert.ok(factTitles.length>0&&factTitles.every(t=>factExpected.includes(t)),"Tracklist filter includes only documented releases");
 await page.select(select,"playable");await settle();assert.equal(await page.evaluate(()=>document.querySelectorAll(".sl-d-results .sl-p-source").length),0);
 const started=await page.evaluate(()=>{const row=window.__slDiscovery.items.find(r=>r[0]==="dusky-bindweed");if(!row)return false;const [id,title,artist,date,genre,tag,url]=row;const record={id,title,artist,url};if(!window.SUBLEVELPlayer.available(record))return false;window.SUBLEVELPlayer.play(record);return true});assert.ok(started);
 await page.waitForSelector(".sl-player iframe");assert.equal(await page.$eval(".sl-player iframe",f=>new URL(f.src).hostname),"embed.music.apple.com");await page.click('.sl-player button[aria-label="Stop and close player"]');await page.click(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);await settle();
 });
 await check("Source-reviewed release tracklist in listening room",async()=>{
 await nav("Today");await page.waitForSelector(".sl-d-entry");await clickStable(".sl-d-entry");await page.waitForSelector(".sl-discovery-dialog[open]");
 await page.evaluate(()=>[...document.querySelectorAll(".sl-d-daily-link")].find(b=>b.textContent.includes("Browse new release archive")).click());
 await page.waitForSelector('.sl-discovery-dialog[data-room="dailyarchive"] .sl-d-search');
 await page.type(".sl-d-catalogue .sl-d-search","Bindweed");
 await page.evaluate(()=>[...document.querySelectorAll(".sl-d-results .sl-release-week")].forEach(group=>{group.open=true}));
 const launched=await page.evaluate(()=>{const row=Array.from(document.querySelectorAll(".sl-d-record")).find(r=>r.querySelector("h3")?.textContent==="Bindweed (Limonata Mix)");const b=row?.querySelector(".sl-d-daily-detail")||Array.from(row?.querySelectorAll("button")||[]).find(x=>x.textContent.includes("Listen / details"));if(!b)return false;b.click();return true});assert.ok(launched,"Expected curated Dusky release");
 await page.waitForSelector(".sl-d-release-tracks");
 const actual=await page.evaluate(()=>Array.from(document.querySelectorAll(".sl-d-release-tracks li"),r=>[r.querySelector("strong").textContent,r.querySelector("time").textContent]));const expected=await page.evaluate(()=>window.__slDiscovery.releaseFacts["dusky-bindweed"].tracks);assert.deepEqual(actual,expected);
 assert.equal(await page.$eval(".sl-d-release-tracklist a",a=>a.href),"https://duskymusic.bandcamp.com/album/bindweed-limonata-mix");assert.equal(await page.$eval(".sl-discovery-dialog",d=>d.scrollWidth>d.clientWidth+2),false);
 await page.click(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);await settle();
 });
 await check("Release wishlist saves dates and displays due alerts",async()=>{
 if(await page.$(".sl-discovery-dialog[open]")){await clickStable(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);await settle()}
 await nav("Saved");await page.waitForSelector(".sl-wishlist-entry");await clickStable(".sl-wishlist-entry");await page.waitForSelector(".sl-wishlist-form");
 const preorders=await page.evaluate(()=>{const upcoming=window.__slDiscovery.upcomingReleases;return {count:document.querySelectorAll(".sl-wishlist-upcoming .sl-wishlist-row").length,expected:upcoming.filter(r=>r.date>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())).length,disjoint:upcoming.every(r=>!window.__slDiscovery.items.some(x=>x[0]===r.id))}});assert.equal(preorders.count,preorders.expected);assert.ok(preorders.disjoint);
 const fields={artist:"QA test artist",title:"QA test release",date:"2020-01-01",url:"https://example.org/qa-test-release"};
 await page.evaluate(fields=>{for(const [name,value] of Object.entries(fields))document.querySelector(".sl-wishlist-form input[name="+name+"]").value=value},fields);
 await clickStable(".sl-wishlist-form button[type=submit]");
 await page.waitForSelector(".sl-wishlist-item");assert.ok(await page.$eval(".sl-wishlist-item",n=>n.textContent.includes("RELEASE DATE REACHED")));
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem("sublevel.discovery.journey.v1")).wishlist.some(w=>w.title==="QA test release")));
 assert.ok(await page.$eval(".sl-wishlist-item",n=>[...n.querySelectorAll("button")].some(b=>b.textContent==="Calendar reminder")));
 assert.equal(await page.$eval(".sl-discovery-dialog",d=>d.scrollWidth>d.clientWidth+2),false);
 await page.evaluate(()=>[...document.querySelectorAll(".sl-wishlist-item button")].find(b=>b.textContent==="Mark alert read").click());
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem("sublevel.discovery.journey.v1")).wishlist.some(w=>w.title==="QA test release"&&w.dismissed===w.date)));
 await page.evaluate(()=>[...document.querySelectorAll(".sl-wishlist-item button")].find(b=>b.textContent==="Remove").click());assert.equal(await page.$(".sl-wishlist-item"),null);
 await clickStable(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);await settle();
 });
 await check("Saved library tabs",async()=>{await nav("Saved");await page.waitForSelector(".sl-library-entry");await page.click(".sl-library-entry button");await page.waitForSelector(".sl-library-tabs");assert.equal(await page.evaluate(()=>document.querySelectorAll(".sl-library-tab").length),7);await page.evaluate(()=>[...document.querySelectorAll(".sl-library-tab")].find(b=>b.textContent==="Profile & data").click());assert.ok(await page.$(".sl-library-account"));await page.click(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);await settle()});
 await check("Unsigned link",async()=>{await nav("Today");await page.waitForSelector(".sl-u-entry");assert.equal(await page.$eval(".sl-u-primary",a=>a.href),"https://sublevel-unsigned-xvpf.onrender.com/")});
 for(const width of [320,360,430,1280])await check(width+"px homepage layout",async()=>{await page.setViewport({width,height:844,isMobile:width<700,hasTouch:width<700,deviceScaleFactor:1});await page.reload({waitUntil:"domcontentloaded"});await page.waitForSelector(".sl-home-index");assert.equal(await overflow(),false)});
 await check("All main navigation and discovery shortcuts open directly without Back",async()=>{
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await page.goto(origin+"/",{waitUntil:"domcontentloaded"});await page.waitForSelector("#app .night-home");await settle();
 const tabs=await page.evaluate(()=>[...document.querySelectorAll(".bottom button[data-nav-label]")].map(n=>n.dataset.navLabel));
 assert.ok(tabs.includes("Today")&&tabs.includes("Genres")&&tabs.includes("Explore")&&tabs.includes("Saved"));
 for(const name of tabs){
  await nav(name);await new Promise(r=>setTimeout(r,500));
  const active=await page.evaluate(()=>({nav:document.querySelector(".bottom button.active")?.dataset.navLabel,home:!!document.querySelector("#app .night-home")}));
  assert.equal(active.nav,name,name+" remains selected without Back");assert.equal(active.home,name==="Today",name+" must not display the wrong page");
 }
 const rooms=["daily","artists","samples","history","early","gems","journey","playable"];
 for(let i=0;i<rooms.length;i++){
  await nav("Explore");await page.waitForFunction(()=>document.querySelectorAll(".sl-d-shortcut").length===8);
  const selector=".sl-d-shortcut:nth-child("+(i+1)+")";await clickStable(selector);
  await page.waitForSelector('.sl-discovery-dialog[open][data-room="'+rooms[i]+'"]');await new Promise(r=>setTimeout(r,500));
  assert.equal(await page.$eval(".sl-discovery-dialog[open]",n=>n.dataset.room),rooms[i],"Explore shortcut remains on selected room");
  await clickStable(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);await settle();
  assert.equal(await page.evaluate(()=>document.querySelector(".bottom button.active")?.dataset.navLabel),"Explore","Close restores Explore");
 }
 await nav("Today");
 });
 await check("Mobile browser Back and Forward across discovery and native navigation",async()=>{
 // Start on a fresh tab: prior player iframes and hundreds of route clicks can saturate Chromium session history.
 await page.close();page=await makePage();
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await page.goto(origin+"/",{waitUntil:"domcontentloaded"});await page.waitForSelector("#app .night-home");await settle();
 const tapNamed=async(selector,fragment)=>{const found=await page.evaluate((selector,fragment)=>{const node=[...document.querySelectorAll(selector)].find(n=>n.textContent.trim().toLowerCase().includes(fragment.toLowerCase())&&n.getClientRects().length);if(!node)return false;node.setAttribute("data-qa-history-target","true");return true},selector,fragment);assert.ok(found,"Visible navigation control: "+fragment);await clickStable('[data-qa-history-target="true"]');await page.evaluate(()=>document.querySelectorAll('[data-qa-history-target]').forEach(n=>n.removeAttribute("data-qa-history-target")))};
 await nav("Today");await clickStable(".sl-d-entry");await page.waitForSelector('.sl-discovery-dialog[open][data-room="daily"]');
 await tapNamed(".sl-d-content button","Start listening");
 await page.waitForSelector('.sl-discovery-dialog[open][data-room="listen"]');
 await page.evaluate(()=>history.back());await page.waitForSelector('.sl-discovery-dialog[open][data-room="daily"]');
 await page.evaluate(()=>history.back());await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);
 assert.ok(await page.$(".night-home"));
 await page.evaluate(()=>history.forward());await page.waitForSelector('.sl-discovery-dialog[open][data-room="daily"]');
 // Closing the discovery screen must unwind its own history, not leave a stale overlay.
 await clickStable(".sl-d-close");await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open&&!document.querySelector("#app").inert);await settle();
 await nav("Explore");await page.waitForSelector(".sl-d-shortcut");
 await tapNamed(".sl-d-shortcut","Artist DNA");
 await page.waitForSelector('.sl-discovery-dialog[open][data-room="artists"]');
 await clickStable(".sl-d-profile-title");await page.waitForSelector('.sl-discovery-dialog[open][data-room="artist"]');
 await page.evaluate(()=>history.back());await page.waitForSelector('.sl-discovery-dialog[open][data-room="artists"]');
 await page.evaluate(()=>history.back());await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);await settle();
 await nav("Saved");await clickStable(".sl-d-journey-entry .sl-d-primary");await page.waitForSelector('.sl-discovery-dialog[open][data-room="journey"]');
 await tapNamed(".sl-library-tab","Playlists");await page.waitForFunction(()=>[...document.querySelectorAll(".sl-library-tab")].some(b=>b.textContent==="Playlists"&&b.getAttribute("aria-current")==="page"));
 await page.evaluate(()=>history.back());await page.waitForFunction(()=>[...document.querySelectorAll(".sl-library-tab")].some(b=>b.textContent==="Overview"&&b.getAttribute("aria-current")==="page"));
 await page.evaluate(()=>history.back());await page.waitForFunction(()=>!document.querySelector(".sl-discovery-dialog")?.open);await settle();
 // Also isolate native route history from the preceding overlay scenario, retaining all assertions.
 await page.close();page=await makePage();await page.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:15000});await page.waitForSelector("#app .night-home");await settle();
 const historyTrace=async label=>{await settle();console.log("SUBLEVEL_HISTORY_STEP "+JSON.stringify(await page.evaluate(label=>({label,hash:location.hash,length:history.length,state:history.state,nav:document.querySelector(".bottom button.active")?.dataset.navLabel,room:document.querySelector(".roomhead h1")?.textContent,chart:!!document.querySelector(".sl-chart-inline")}),label)))};
 const homeHash=await page.evaluate(()=>location.hash);
 await historyTrace("home before native navigation");await nav("Genres");await page.waitForSelector("#app .genre");await historyTrace("genre directory");
 await page.evaluate(()=>{const norm=s=>(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");const card=[...document.querySelectorAll("#app .genre")].find(n=>norm(n.querySelector(".genre-name")?.textContent)==="drumbass");if(!card)throw Error("D&B card missing");card.setAttribute("data-qa-history-target","true")});await clickStable('[data-qa-history-target="true"]');await page.evaluate(()=>document.querySelectorAll('[data-qa-history-target]').forEach(n=>n.removeAttribute("data-qa-history-target")));
 await page.waitForSelector("#app .roomhead");await historyTrace("D&B Discover");
 await tapNamed("#app .tabs button","Top 10");
 await page.waitForSelector(".sl-chart-inline");await historyTrace("D&B Top 10");
 const nativeHistoryLength=await page.evaluate(()=>history.length);
 await page.evaluate(()=>history.back());await historyTrace("first Back");await page.waitForFunction(()=>!!document.querySelector("#app .roomhead")&&!document.querySelector(".sl-chart-inline"));
 await page.evaluate(()=>history.back());await historyTrace("second Back");await page.waitForFunction(()=>!!document.querySelector("#app .genre")&&!document.querySelector("#app .roomhead"));
 await page.evaluate(()=>history.back());await historyTrace("third Back");await page.waitForSelector("#app .night-home");await settle();
 assert.equal(await page.evaluate(()=>document.querySelector(".bottom button.active")?.dataset.navLabel),"Today","Back restores the actual home tab");
 assert.equal(await page.evaluate(()=>location.hash),homeHash,"Back preserves the original home URL");
 await page.evaluate(()=>history.forward());await historyTrace("first Forward");await page.waitForFunction(()=>!!document.querySelector("#app .genre")&&!document.querySelector("#app .roomhead"));
 await page.evaluate(()=>history.forward());await historyTrace("second Forward");await page.waitForFunction(()=>!!document.querySelector("#app .roomhead")&&!document.querySelector(".sl-chart-inline"));
 await page.evaluate(()=>history.forward());await historyTrace("third Forward");await page.waitForSelector(".sl-chart-inline");
 assert.equal(await page.evaluate(()=>history.length),nativeHistoryLength,"Replay leaves the history length unchanged");
 assert.equal(await overflow(),false);
 });
 console.log("SUBLEVEL browser QA: "+JSON.stringify(checks)+"; uncaught page errors="+runtimeErrors+"; failures="+failures);
 if(failures||runtimeErrors)process.exitCode=2;
 }catch(e){console.log("SUBLEVEL browser QA unavailable or incomplete: "+e.name);process.exitCode=3}
 finally{if(browser)await browser.close().catch(()=>{});server.close()}
})().catch(()=>{process.exitCode=3});
