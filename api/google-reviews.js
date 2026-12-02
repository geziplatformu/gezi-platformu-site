import { head, put } from '@vercel/blob';

const PLACE_ID='ChIJd-def5XzJxURVCHoFcMzUxs';
const GOOGLE_PROFILE_URL='https://share.google/sFKyAVuwoehO2aJFh';
const REQUEST_TIMEOUT=4000;
const HOUR=60*60*1000;
const MAX_STALE=24*HOUR;
const CACHE_PATH='google-reviews/v1/latest.json';

function fallbackPayload(reason='unavailable'){
  return {
    placeId:PLACE_ID,
    name:'Gezi Platformu',
    rating:0,
    userRatingCount:0,
    googleMapsUri:GOOGLE_PROFILE_URL,
    reviews:[],
    available:false,
    reason,
    updatedAt:new Date().toISOString()
  };
}

function logFailure(provider,status,data,apiKey){
  // Credentials stay on the server, including when Google echoes an invalid key.
  console.warn('Google reviews upstream denied',JSON.stringify({
    provider,status,
    code:data.error?.status||data.status,
    message:String(data.error?.message||data.error_message||'').replaceAll(apiKey,'[redacted]'),
    reasons:(data.error?.details||[]).map(detail=>detail.reason).filter(Boolean)
  }));
}

async function loadPlace(apiKey,request){
  let reason='network-error';
  try{
    const upstream=await request(`https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=tr&regionCode=TR`,{
      headers:{'X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':'id,displayName,rating,userRatingCount,googleMapsUri,reviews'},
      signal:AbortSignal.timeout(REQUEST_TIMEOUT)
    });
    const data=await upstream.json().catch(()=>({}));
    if(upstream.ok&&data.id){
      return {name:data.displayName?.text,rating:data.rating,userRatingCount:data.userRatingCount,googleMapsUri:data.googleMapsUri,
        reviews:(data.reviews||[]).map(review=>({
          rating:Number(review.rating)||0,
          text:review.text?.text||review.originalText?.text||'',
          relativeTime:review.relativePublishTimeDescription||'',
          publishTime:review.publishTime||'',
          googleMapsUri:review.googleMapsUri||data.googleMapsUri||GOOGLE_PROFILE_URL,
          author:{name:review.authorAttribution?.displayName||'Google kullanıcısı',photoUri:review.authorAttribution?.photoUri||'',uri:review.authorAttribution?.uri||''}
        }))};
    }
    reason=`google-${upstream.status}`;
    logFailure('places-new',upstream.status,data,apiKey);
  }catch(error){console.warn('Google reviews request failed','places-new',error?.name||'Error');}

  // Never bypass the Places (New) quota by retrying through the legacy API.
  return {reason};
}

// One immutable reservation per UTC hour, shared by all instances/deployments.
// Even a 25-hour Pacific quota day stays below 32 requests. Failed/uncertain
// writes or Google calls consume the slot; they are never retried in that hour.
export function createReviewsHandler({write=put,read=head,request=(...args)=>fetch(...args),now=Date.now}={}){
  let cached=null;
  let pending=null;
  let checkedAt=0;
  const usable=data=>data?.available===true&&data.placeId===PLACE_ID&&Array.isArray(data.reviews)
    &&Number.isFinite(Date.parse(data.updatedAt))&&now()-Date.parse(data.updatedAt)>=0&&now()-Date.parse(data.updatedAt)<MAX_STALE;

  async function refresh(){
    const token=process.env.INSTAGRAM_READ_WRITE_TOKEN||process.env.BLOB_READ_WRITE_TOKEN;
    const apiKey=process.env.GOOGLE_YERLERI_API_ANAHTARI||process.env.GOOGLE_YERLER_API_ANAHTARI||process.env.GOOGLE_PLACES_API_KEY;
    if(!token)return fallbackPayload('cache-not-configured');
    try{
      const blob=await read(CACHE_PATH,{token,abortSignal:AbortSignal.timeout(REQUEST_TIMEOUT)});
      const response=await request(blob.url,{cache:'no-store',signal:AbortSignal.timeout(REQUEST_TIMEOUT)});
      const saved=response.ok?await response.json():null;
      if(usable(saved)&&(!usable(cached)||Date.parse(saved.updatedAt)>Date.parse(cached.updatedAt)))cached=saved;
    }catch{/* Preserve the last successful in-memory snapshot. */}
    const previous=usable(cached)?cached:null;
    if(previous&&now()-Date.parse(previous.updatedAt)<HOUR)return previous;
    if(!apiKey)return previous||fallbackPayload('api-key-missing');
    // Preview deployments reuse the snapshot without spending production quota.
    if(process.env.VERCEL_ENV&&process.env.VERCEL_ENV!=='production')return previous||fallbackPayload('preview');
    try{
      await write(`google-reviews/v1/slots/${Math.floor(now()/HOUR)}.json`,'{}',{
        token,access:'public',addRandomSuffix:false,allowOverwrite:false,ttlDays:2,
        contentType:'application/json',abortSignal:AbortSignal.timeout(REQUEST_TIMEOUT)
      });
    }catch{return previous||fallbackPayload('refresh-reserved');}
    const place=await loadPlace(apiKey,request);
    if(place.reason)return previous||fallbackPayload(place.reason);
    cached={
      placeId:PLACE_ID,name:place.name||'Gezi Platformu',rating:Number(place.rating)||0,userRatingCount:Number(place.userRatingCount)||0,
      googleMapsUri:place.googleMapsUri||GOOGLE_PROFILE_URL,reviews:place.reviews.filter(review=>review.rating>=4),
      available:true,updatedAt:new Date(now()).toISOString()
    };
    try{
      await write(CACHE_PATH,JSON.stringify(cached),{token,access:'public',addRandomSuffix:false,allowOverwrite:true,
        contentType:'application/json',cacheControlMaxAge:60,abortSignal:AbortSignal.timeout(REQUEST_TIMEOUT)});
    }catch(error){console.warn('Google reviews snapshot save failed',error?.name||'Error');}
    return cached;
  }

  return async function handler(req,res){
    if(req.method!=='GET'){
      res.setHeader('Allow','GET');
      return res.status(405).json({error:'Yalnızca GET isteği desteklenir.'});
    }
    if(!pending&&(!usable(cached)||now()-checkedAt>=HOUR)){
      pending=refresh().then(data=>{checkedAt=now();return data;}).finally(()=>{pending=null;});
    }
    const data=pending?await pending:cached;
    res.setHeader('Cache-Control',data.available?'public, max-age=300, s-maxage=900, stale-while-revalidate=3600':'public, max-age=0, s-maxage=60');
    return res.status(200).json(data);
  };
}

export default createReviewsHandler();
