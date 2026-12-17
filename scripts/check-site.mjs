import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const root=path.resolve(import.meta.dirname,'..');
const files=[...fs.readdirSync(root).filter(x=>x.endsWith('.html')).map(x=>path.join(root,x)),...fs.readdirSync(path.join(root,'gezi-rehberi')).filter(x=>x.endsWith('.html')).map(x=>path.join(root,'gezi-rehberi',x))];
const errors=[];
for(const file of files){
  const html=fs.readFileSync(file,'utf8');
  const rel=path.relative(root,file);
  if(rel==='gezi-rehberi.html'||rel.startsWith('gezi-rehberi/')) for(const needle of ['<title>','meta name="description"','rel="canonical"']) if(!html.includes(needle)) errors.push(`${rel}: ${needle} eksik`);
  const ids=[...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]);
  const dup=ids.filter((x,i)=>ids.indexOf(x)!==i); if(dup.length) errors.push(`${rel}: yinelenen id ${[...new Set(dup)].join(',')}`);
  if(rel.startsWith('gezi-rehberi/')&&!html.includes('application/ld+json')) errors.push(`${rel}: yapılandırılmış veri eksik`);
  if(rel==='gezi-rehberi.html'||rel.startsWith('gezi-rehberi/')){
    if(!html.includes('Gezi Rehberi</a>')) errors.push(`${rel}: menü bağlantısı eksik`);
    for(const m of html.matchAll(/(?:href|src)="(\/[^"?#]+)(?:[?#][^"]*)?"/g)){
      const target=m[1]==='/'?path.join(root,'index.html'):path.join(root,m[1].slice(1));
      if(!fs.existsSync(target)) errors.push(`${rel}: kırık yerel bağlantı ${m[1]}`);
    }
  }
}
const guides=files.filter(x=>x.includes('/gezi-rehberi/')).length;
if(guides<20) errors.push(`En az 20 rehber bekleniyordu, bulunan: ${guides}`);
if(errors.length){console.error(errors.join('\n'));process.exit(1)}
console.log(`${files.length} HTML dosyası ve ${guides} rehber kontrol edildi.`);

// Crawlability is checked against raw HTML, without running client-side scripts.
const origin='https://www.geziplatformuu.com';
const nonIndexable=new Set(['404.html','sepet.html','rezervasyon.html']);
const hiddenFiles=new Set(['altay-kazak-koyu-ketencimen-kar-turu.html','baskonus-menzelet-ali-kayasi.html','camliyayla-doga-turu.html','osmaniye-doga-turu.html','yirce-kayin-ormanlari-doga-turu.html','kadim-topraklar-turu.html','sonbahar-ozel-bati-karadeniz.html','sivas-divrigi-turu.html','aladaglar-doga-turu.html','nemrut-rumkale-gaziantep-turu.html']);
const seoErrors=[];
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const sitemapUrls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
const titles=new Set();let trips=0;
const tourShareImages=JSON.parse(fs.readFileSync(path.join(root,'scripts/tour-share-images.json'),'utf8'));
const guideShareImages=JSON.parse(fs.readFileSync(path.join(root,'scripts/guide-share-images.json'),'utf8'));
const guideIndex=fs.readFileSync(path.join(root,'gezi-rehberi.html'),'utf8');
const guideCards=[...guideIndex.matchAll(/<article\b[^>]*class="guide-card"[^>]*>[\s\S]*?<\/article>/g)];
if(guideCards.length!==Object.keys(guideShareImages).length)seoErrors.push('Guide share: card and preview counts differ');
for(const [card] of guideCards){
 const slug=card.match(/href="\/gezi-rehberi\/([a-z0-9-]+)\.html"/)?.[1];
 if(!slug||!card.includes('data-guide-share="'+slug+'"')||!guideShareImages['gezi-rehberi/'+slug+'.html'])seoErrors.push('Guide card missing its associated share button: '+slug);
}
const sharePaths=new Set();
for(const file of files){
 const rel=path.relative(root,file),html=fs.readFileSync(file,'utf8'),url=origin+(rel==='index.html'?'/':'/'+rel);
 const title=html.match(/<title>(.*?)<\/title>/s)?.[1];
 if(!title||titles.has(title))seoErrors.push(`${rel}: missing or duplicate title`);titles.add(title);
 for(const key of ['description','robots','og:title','og:description','og:url','og:image','twitter:card']){
  if(!new RegExp(`<meta\\b[^>]*(?:name|property)="${key}"[^>]*content="[^"]+"`).test(html))seoErrors.push(`${rel}: ${key} missing`);
 }
 if(!html.includes(`rel="canonical" href="${url}"`))seoErrors.push(`${rel}: incorrect canonical`);
 if(!nonIndexable.has(rel)&&!/(?:googletagmanager\.com|src=["']\/?ga4\.js)/.test(html))seoErrors.push(`${rel}: analytics missing`);
 if(nonIndexable.has(rel)){
  if(!html.includes('content="noindex,follow"')||sitemapUrls.includes(url))seoErrors.push(`${rel}: private page indexing policy`);
  continue;
 }
 if(hiddenFiles.has(rel)&&(!html.includes('content="noindex,follow"')||sitemapUrls.includes(url)))seoErrors.push(`${rel}: hidden tour indexing policy`);
 if(!hiddenFiles.has(rel)&&!sitemapUrls.includes(url))seoErrors.push(`${rel}: absent from sitemap`);
 if(rel.startsWith('gezi-rehberi/')){
  const share=guideShareImages[rel];
  if(!share)seoErrors.push(rel+': missing guide share image');
  else{
   const expected=origin+share.path,asset=path.join(root,share.path.slice(1));
   for(const [attr,key,value] of [['property','og:image',expected],['property','og:image:secure_url',expected],['name','twitter:image',expected],['property','og:image:type','image/jpeg'],['property','og:image:width',share.width],['property','og:image:height',share.height]])if(!html.includes('<meta '+attr+'="'+key+'" content="'+value+'">'))seoErrors.push(rel+': incorrect '+key);
   if(!fs.existsSync(asset)||!fs.readFileSync(asset).subarray(0,3).equals(Buffer.from([255,216,255])))seoErrors.push(rel+': guide social preview is not a local JPEG');
  }
 }
 const schemas=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)];
 if(schemas.length!==1)seoErrors.push(`${rel}: expected one consolidated schema`);
 for(const [,raw] of schemas){
  let graph;try{graph=JSON.parse(raw)['@graph']}catch{seoErrors.push(`${rel}: invalid JSON-LD`);continue}
  const ids=graph.map(x=>x['@id']);if(new Set(ids).size!==ids.length)seoErrors.push(`${rel}: duplicate schema IDs`);
  const trip=graph.find(x=>x['@type']==='TouristTrip');
  if(trip){
   const share=tourShareImages[rel];
   if(!share)seoErrors.push(`${rel}: missing social preview asset`);
   else {
    const expected=origin+share.path;
    for(const [attr,key,value] of [['property','og:image',expected],['property','og:image:secure_url',expected],['name','twitter:image',expected],['property','og:image:type','image/jpeg'],['property','og:image:width',share.width],['property','og:image:height',share.height]])if(!html.includes(`<meta ${attr}="${key}" content="${value}">`))seoErrors.push(`${rel}: incorrect ${key}`);
    if(sharePaths.has(share.path))seoErrors.push(`${rel}: duplicate share image`);sharePaths.add(share.path);
    const asset=path.join(root,share.path.slice(1));
    if(!fs.existsSync(asset)||!fs.readFileSync(asset).subarray(0,3).equals(Buffer.from([255,216,255])))seoErrors.push(`${rel}: social preview is not a local JPEG`);
    if(trip.image!==share.source)seoErrors.push(`${rel}: social preview does not match the tour cover`);
   }
   trips++;if(!trip.provider?.name)seoErrors.push(`${rel}: missing tour provider`);for(const offer of trip.offers||[])if(!/^\d+(\.\d+)?$/.test(offer.price)||offer.priceCurrency!=='TRY')seoErrors.push(`${rel}: invalid price`)}
  const article=graph.find(x=>x['@type']==='BlogPosting');if(rel.startsWith('gezi-rehberi/')&&(!article?.author?.url||!article.publisher?.name||!article.mainEntityOfPage?.['@id']))seoErrors.push(`${rel}: incomplete article identity`);
 }
 for(const m of html.matchAll(/(?:href|src)="([^"?#]+)(?:[?#][^"]*)?"/g)){
  const h=m[1];if(/^(?:[a-z]+:|#|\/\/)/i.test(h)||h.startsWith('/api/'))continue;
  const target=h==='/'?path.join(root,'index.html'):h.startsWith('/')?path.join(root,h.slice(1)):path.resolve(path.dirname(file),h);
  if(!fs.existsSync(target))seoErrors.push(`${rel}: broken internal link ${h}`);
 }
}
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
const catalogue=vm.createContext({window:{},document:{getElementById:()=>null,querySelectorAll:()=>[]},Date,Intl});
for(const f of ['tours.js','tours-extra.js','tour-images.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),catalogue);
vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8').split('const core=')[0],catalogue);
vm.runInContext(fs.readFileSync(path.join(root,'app-core.js'),'utf8').split('function tourCard')[0],catalogue);
for(const tour of catalogue.window.TOURS){
 catalogue.tour=tour;
 if((tour.scheduleYear||/20\d{2}/.test(tour.dates||''))&&!vm.runInContext('nearestTourDate(tour)',catalogue))continue;
 if(!home.includes(`href="${tour.detailUrl}"`))seoErrors.push(`${tour.detailUrl}: home tour card missing from raw HTML`);
}
for(const file of files){const html=fs.readFileSync(file,'utf8');for(const hidden of hiddenFiles)if(new RegExp(`href=["']/?${hidden.replaceAll('.', '\\.')}["']`).test(html))seoErrors.push(`${path.relative(root,file)}: hidden tour linked`);}
if(trips!==19)seoErrors.push(`Expected 19 structured tours, found ${trips}`);
if(new Set(sitemapUrls).size!==sitemapUrls.length)seoErrors.push('Duplicate sitemap URLs');
for(const url of sitemapUrls){const rel=url.replace(origin+'/','')||'index.html';if(!files.includes(path.join(root,rel)))seoErrors.push(`Sitemap target missing: ${url}`)}
if(fs.readFileSync(path.join(root,'site-controls.js'),'utf8').includes('loadTourSeo'))seoErrors.push('Obsolete runtime SEO override remains');
if(seoErrors.length){console.error(seoErrors.join('\n'));process.exit(1)}
console.log(`SEO: ${sitemapUrls.length} public URLs, ${trips} tours, metadata, schemas and internal links verified.`);

// Regression checks for the October 2026 SEO release.
const releaseErrors=[];
const cityFiles=['mersin-cikisli-turlar.html','adana-cikisli-turlar.html','nigde-cikisli-turlar.html'];
const archives=new Set(['buyuk-bati-karadeniz.html','kayseri-doga-turu.html','hatay-turu.html']);
for(const file of files){
 const rel=path.relative(root,file),html=fs.readFileSync(file,'utf8');
 const raw=html.match(/id="gp-static-schema">(.*?)<\/script>/s)?.[1];if(!raw)continue;
 const graph=JSON.parse(raw)['@graph'];const trip=graph.find(n=>n['@type']==='TouristTrip');if(!trip)continue;
 const headings=[...html.matchAll(/<h1\b[^>]*>(.*?)<\/h1>/gs)];
 if(headings.length!==1||headings[0][1]!==trip.name)releaseErrors.push(`${rel}: tour/H1 identity mismatch`);
 if(!trip.tripOrigin?.length)releaseErrors.push(`${rel}: missing departure places`);
 if(!html.includes('id="seo-tour-cities"')||!html.includes('id="seo-tour-peers"'))releaseErrors.push(`${rel}: missing tour navigation`);
 if(archives.has(rel)&&(!html.includes('Geçmiş tur programı')||trip.offers?.length))releaseErrors.push(`${rel}: past tour advertised as current offer`);
 if(rel==='dogu-ekspresi.html'){
  if(!html.includes('15–20 Aralık 2026')||!html.includes('29 Aralık 2026–3 Ocak 2027')||!html.includes('10–15 Mart 2027'))releaseErrors.push('Winter: 2026–2027 season years missing');
  if(html.includes('Hareket tarihinin yılını teyit edin'))releaseErrors.push('Winter: obsolete year ambiguity notice');
  catalogue.tour=catalogue.window.TOURS.find(t=>t.detailUrl==='dogu-ekspresi.html');
  const winterCurrent=vm.runInContext('nearestTourDate(tour)',catalogue);
  if(winterCurrent&&JSON.stringify(trip.offers?.map(o=>o.price))!==JSON.stringify(['13499','13999','16500','13499','14999']))releaseErrors.push('Winter: published prices changed');
  if(!winterCurrent&&trip.offers?.length)releaseErrors.push('Winter: expired season has current offers');
 }
}
for(const city of cityFiles){const html=fs.readFileSync(path.join(root,city),'utf8');for(const archive of archives)if(html.includes(`href="/${archive}"`)||html.includes(`href="${archive}"`))releaseErrors.push(`${city}: archived tour in current listing`)}
const config=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
const redirects=new Set();
for(const rule of config.redirects){
 if(redirects.has(rule.source))releaseErrors.push(`Duplicate redirect ${rule.source}`);redirects.add(rule.source);
 if(['/post/:path*','/product-page/:path*'].includes(rule.source))releaseErrors.push('Unknown Wix URL redirects to unrelated content');
 if(rule.destination.startsWith('/')&&!fs.existsSync(path.join(root,rule.destination.split('#')[0].slice(1)||'index.html')))releaseErrors.push(`Broken redirect ${rule.source}`);
 if(rule.source===rule.destination)releaseErrors.push(`Redirect loop ${rule.source}`);
}
if(!fs.readFileSync(path.join(root,'robots.txt'),'utf8').includes(`Sitemap: ${origin}/sitemap.xml`))releaseErrors.push('robots sitemap mismatch');
if(releaseErrors.length){console.error(releaseErrors.join('\n'));process.exit(1)}
console.log('Release checks: tour H1/schema, preserved winter prices, archives and legacy redirects passed.');
