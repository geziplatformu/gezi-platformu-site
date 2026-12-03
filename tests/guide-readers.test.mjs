import test from 'node:test';
import assert from 'node:assert/strict';
import {createGuideReadersHandler,loadGuideReaders} from '../api/guide-readers.js';
import {addGuideReaderCounts} from '../scripts/guide-reader-markup.mjs';

process.env.INSTAGRAM_READ_WRITE_TOKEN='test-token';
process.env.VERCEL_ENV='production';
const HOUR=3600000;
function fixture(){
  let time=Date.parse('2026-12-03T10:00:00Z'),calls=0,fail=false;
  let counts={'kars-gezi-rehberi':123,'van-gezi-rehberi':45};
  const blobs=new Map();
  const deps={now:()=>time,
    read:async path=>{if(!blobs.has(path))throw Error('missing');return {url:'https://cache.test/'+path};},
    write:async(path,data,options)=>{if(options.allowOverwrite===false&&blobs.has(path))throw Error('reserved');blobs.set(path,data);},
    request:async url=>({ok:true,json:async()=>JSON.parse(blobs.get(String(url).replace('https://cache.test/','')))}),
    load:async()=>{calls++;if(fail)throw Error('offline');return counts;}
  };
  return {deps,blobs,get calls(){return calls;},advance:()=>time+=HOUR,set fail(v){fail=v;},set counts(v){counts=v;}};
}
async function invoke(handler,method='GET'){
  const result={headers:{}};
  await handler({method,query:{path:'/admin/analytics/'}},{setHeader:(k,v)=>result.headers[k]=v,status:n=>{result.status=n;return {json:data=>result.data=data};}});
  return result;
}
test('all visitors and redeployments reuse persisted historical totals',async()=>{
  const f=fixture();
  const first=await invoke(createGuideReadersHandler(f.deps));
  assert.equal(first.data.counts['kars-gezi-rehberi'],123);
  await Promise.all(Array.from({length:30},()=>invoke(createGuideReadersHandler(f.deps))));
  assert.equal(f.calls,1);
  f.advance();f.counts={'kars-gezi-rehberi':124};
  const next=await invoke(createGuideReadersHandler(f.deps));
  assert.equal(next.data.counts['kars-gezi-rehberi'],124);
  assert.equal(next.data.counts['van-gezi-rehberi'],45);
});
test('temporary Analytics failures and downward corrections preserve prior totals',async()=>{
  const f=fixture();await invoke(createGuideReadersHandler(f.deps));
  f.advance();f.fail=true;
  const stale=await invoke(createGuideReadersHandler(f.deps));
  assert.equal(stale.status,200);assert.equal(stale.data.counts['kars-gezi-rehberi'],123);
  f.advance();f.fail=false;f.counts={'kars-gezi-rehberi':100};
  assert.equal((await invoke(createGuideReadersHandler(f.deps))).data.counts['kars-gezi-rehberi'],123);
});
test('unavailable historical data never becomes a fabricated zero count',async()=>{
  const f=fixture();f.fail=true;
  const result=await invoke(createGuideReadersHandler(f.deps));
  assert.equal(result.status,503);assert.equal(result.data.counts,null);
  await invoke(createGuideReadersHandler(f.deps));assert.equal(f.calls,1);
});
test('unsupported methods and previews cannot spend reporting quota',async()=>{
  const f=fixture();assert.equal((await invoke(createGuideReadersHandler(f.deps),'POST')).status,405);
  process.env.VERCEL_ENV='preview';
  try{await invoke(createGuideReadersHandler(f.deps));assert.equal(f.calls,0);}finally{process.env.VERCEL_ENV='production';}
});
test('Analytics request covers all history and only guide reader totals on production hosts',async()=>{
  process.env.GA_PROPERTY_ID='123';
  const original=globalThis.fetch;
  let payload;
  globalThis.fetch=async(url,options)=>{
    assert.equal(String(url),'https://analyticsdata.googleapis.com/v1beta/properties/123:runReport');
    payload=JSON.parse(options.body);
    return {ok:true,json:async()=>({rows:[
      {dimensionValues:[{value:'/gezi-rehberi/kars-gezi-rehberi.html'}],metricValues:[{value:'55'}]},
      {dimensionValues:[{value:'/admin/analytics/'}],metricValues:[{value:'999'}]}
    ]})};
  };
  try{
    assert.deepEqual(await loadGuideReaders({authorize:async()=>'test-google'}),{'kars-gezi-rehberi':55});
    assert.deepEqual(payload.metrics,[{name:'totalUsers'}]);
    assert.equal(payload.dateRanges[0].startDate,'2020-01-01');
    assert.ok(JSON.stringify(payload.dimensionFilter).includes('www.geziplatformuu.com'));
  }finally{globalThis.fetch=original;}
});
test('guide badges are generated once, independently of the catalogue and article regeneration',()=>{
  const card='<article class="guide-card"><a href="/gezi-rehberi/kars-gezi-rehberi.html">Kars</a><a class="read-more">Oku</a></article>';
  const page='<head></head><div class="article-meta"><span>7 dk</span></div>';
  const index=addGuideReaderCounts('<head></head>'+card,'gezi-rehberi.html');
  assert.equal((index.match(/data-guide-slug=/g)||[]).length,1);
  assert.equal(addGuideReaderCounts(index,'gezi-rehberi.html'),index);
  const article=addGuideReaderCounts(page,'gezi-rehberi/kars-gezi-rehberi.html');
  assert.match(article,/data-guide-slug="kars-gezi-rehberi"/);
  assert.equal(addGuideReaderCounts(article,'gezi-rehberi/kars-gezi-rehberi.html'),article);
  assert.equal(addGuideReaderCounts(page,'index.html'),page);
});
