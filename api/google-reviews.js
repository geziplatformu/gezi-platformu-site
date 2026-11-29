const PLACE_ID='ChIJd-def5XzJxURVCHoFcMzUxs';
const GOOGLE_PROFILE_URL='https://share.google/sFKyAVuwoehO2aJFh';
const REQUEST_TIMEOUT=4000;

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

async function loadPlace(apiKey){
  let reason='network-error';
  try{
    const upstream=await fetch(`https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=tr&regionCode=TR`,{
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

  // Existing projects can have only the original Places service enabled.
  // Use the same business and key; do not change its permissions or billing.
  try{
    const url=new URL('https://maps.googleapis.com/maps/api/place/details/json');
    url.search=new URLSearchParams({place_id:PLACE_ID,language:'tr',fields:'name,rating,user_ratings_total,url,reviews',key:apiKey}).toString();
    const upstream=await fetch(url,{signal:AbortSignal.timeout(REQUEST_TIMEOUT)});
    const data=await upstream.json().catch(()=>({}));
    if(upstream.ok&&data.status==='OK'&&data.result){
      const place=data.result;
      return {name:place.name,rating:place.rating,userRatingCount:place.user_ratings_total,googleMapsUri:place.url,
        reviews:(place.reviews||[]).map(review=>({
          rating:Number(review.rating)||0,text:review.text||'',relativeTime:review.relative_time_description||'',
          publishTime:review.time?new Date(review.time*1000).toISOString():'',googleMapsUri:place.url||GOOGLE_PROFILE_URL,
          author:{name:review.author_name||'Google kullanıcısı',photoUri:review.profile_photo_url||'',uri:review.author_url||''}
        }))};
    }
    logFailure('places-legacy',upstream.status,data,apiKey);
  }catch(error){console.warn('Google reviews request failed','places-legacy',error?.name||'Error');}
  return {reason};
}

export default async function handler(req,res){
  if(req.method!=='GET'){
    res.setHeader('Allow','GET');
    return res.status(405).json({error:'Yalnızca GET isteği desteklenir.'});
  }
  const apiKey=process.env.GOOGLE_YERLERI_API_ANAHTARI||process.env.GOOGLE_YERLER_API_ANAHTARI||process.env.GOOGLE_PLACES_API_KEY;
  if(!apiKey){
    res.setHeader('Cache-Control','no-store');
    return res.status(200).json(fallbackPayload('api-key-missing'));
  }
  const place=await loadPlace(apiKey);
  if(place.reason){
    res.setHeader('Cache-Control','no-store');
    return res.status(200).json(fallbackPayload(place.reason));
  }
  res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=86400');
  return res.status(200).json({
    placeId:PLACE_ID,name:place.name||'Gezi Platformu',rating:Number(place.rating)||0,userRatingCount:Number(place.userRatingCount)||0,
    googleMapsUri:place.googleMapsUri||GOOGLE_PROFILE_URL,reviews:place.reviews.filter(review=>review.rating>=4),
    available:true,updatedAt:new Date().toISOString()
  });
}
