import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewsHandler} from '../api/google-reviews.js';

process.env.GOOGLE_PLACES_API_KEY='test-key';
process.env.INSTAGRAM_READ_WRITE_TOKEN='test-store';
process.env.VERCEL_ENV='production';
const HOUR=3600000;
const PLACE='ChIJd-def5XzJxURVCHoFcMzUxs';
function fixture(){
  const blobs=new Map();
  let time=Date.parse('2026-12-02T12:10:00Z');
  let calls=0;
  let offline=false;
  let storageDown=false;
  const deps={
    now:()=>time,
    read:async path=>{if(storageDown||!blobs.has(path))throw Error('unavailable');return {url:'https://cache.test/'+path};},
    write:async(path,data,options)=>{
      if(storageDown)throw Error('storage-down');
      if(options.allowOverwrite===false&&blobs.has(path))throw Error('already-exists');
      blobs.set(path,data);
      return {url:'https://cache.test/'+path};
    },
    request:async url=>{
      if(String(url).startsWith('https://cache.test/'))return {ok:true,json:async()=>JSON.parse(blobs.get(String(url).slice(19)))};
      assert.ok(String(url).startsWith('https://places.googleapis.com/'));
      calls++;
      if(offline)throw Error('network');
      return {ok:true,json:async()=>({id:PLACE,rating:4.9,userRatingCount:99,reviews:[{rating:5,text:{text:'Güzel tur'},authorAttribution:{displayName:'Misafir'}}]})};
    }
  };
  return {deps,blobs,get calls(){return calls;},advance:ms=>{time+=ms;},set offline(v){offline=v;},set storageDown(v){storageDown=v;}};
}
async function invoke(handler,method='GET'){
  const result={headers:{}};
  await handler({method},{setHeader:(k,v)=>{result.headers[k]=v;},status:n=>{result.status=n;return {json:data=>{result.data=data;}};}});
  return result;
}
test('parallel requests and cold starts share one upstream refresh',async()=>{
  const f=fixture();
  const results=await Promise.all(Array.from({length:50},()=>invoke(createReviewsHandler(f.deps))));
  assert.equal(f.calls,1);
  assert.ok(results.some(r=>r.data.available));
  const next=await invoke(createReviewsHandler(f.deps));
  assert.equal(next.data.rating,4.9);
  assert.equal(f.calls,1);
});
test('upstream outage keeps snapshot and consumes the slot without legacy retry',async()=>{
  const f=fixture();
  await invoke(createReviewsHandler(f.deps));
  f.advance(HOUR);f.offline=true;
  const stale=await invoke(createReviewsHandler(f.deps));
  assert.equal(stale.data.available,true);
  assert.equal(stale.data.reviews[0].text,'Güzel tur');
  assert.equal(f.calls,2);
  await Promise.all(Array.from({length:20},()=>invoke(createReviewsHandler(f.deps))));
  assert.equal(f.calls,2);
});
test('uncertain storage writes never trigger a Google request',async()=>{
  const f=fixture();f.storageDown=true;
  const r=await invoke(createReviewsHandler(f.deps));
  assert.equal(r.data.available,false);assert.equal(f.calls,0);
});
test('new deployment with no snapshot cannot repeat an already reserved slot',async()=>{
  const f=fixture();f.offline=true;
  await invoke(createReviewsHandler(f.deps));
  await invoke(createReviewsHandler(f.deps));
  assert.equal(f.calls,1);
});
test('preview and non-GET requests spend no Google quota',async()=>{
  const f=fixture();
  assert.equal((await invoke(createReviewsHandler(f.deps),'POST')).status,405);
  process.env.VERCEL_ENV='preview';
  try{await invoke(createReviewsHandler(f.deps));assert.equal(f.calls,0);}
  finally{process.env.VERCEL_ENV='production';}
});
test('even the 25-hour Pacific DST day has at most 25 requests',async()=>{
  const f=fixture();
  f.advance(Date.parse('2026-11-01T07:10:00Z')-Date.parse('2026-12-02T12:10:00Z'));
  for(let i=0;i<25;i++){
    await Promise.all(Array.from({length:3},()=>invoke(createReviewsHandler(f.deps))));
    f.advance(HOUR);
  }
  assert.equal(f.calls,25);
});
