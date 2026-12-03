import { head, put } from '@vercel/blob';
import { getAccessToken, gaRequest } from '../lib/analytics-data.js';

const HOUR=3600000;
const SNAPSHOT='guide-readers/v1/latest.json';
const GUIDE_PATH=/^\/gezi-rehberi\/([a-z0-9-]+)\.html$/;
const validCounts=counts=>counts&&typeof counts==='object'&&!Array.isArray(counts)
  &&Object.entries(counts).every(([slug,count])=>/^[a-z0-9-]+$/.test(slug)&&Number.isSafeInteger(count)&&count>=0);
const validSnapshot=data=>data?.available===true&&validCounts(data.counts)&&Number.isFinite(Date.parse(data.updatedAt));

// No request parameters are forwarded to Analytics. Only guide readership totals
// are public; credentials and all other reports stay on the server.
export async function loadGuideReaders({authorize=getAccessToken}={}){
  const property=process.env.GA_PROPERTY_ID;
  if(!property)throw Error('Analytics property is not configured');
  const accessToken=await authorize();
  const report=await gaRequest(accessToken,property,'runReport',{
    dateRanges:[{startDate:'2020-01-01',endDate:'today'}],
    dimensions:[{name:'pagePath'}],
    metrics:[{name:'totalUsers'}],
    dimensionFilter:{andGroup:{expressions:[
      {filter:{fieldName:'pagePath',stringFilter:{matchType:'FULL_REGEXP',value:'/gezi-rehberi/[a-z0-9-]+\\.html',caseSensitive:true}}},
      {filter:{fieldName:'hostName',inListFilter:{values:['www.geziplatformuu.com','geziplatformuu.com']}}}
    ]}},
    limit:1000
  });
  if(Number(report.rowCount||0)>1000||report.metadata?.dataLossFromOtherRow)throw Error('Incomplete guide report');
  const counts={};
  for(const row of report.rows||[]){
    const slug=String(row.dimensionValues?.[0]?.value||'').match(GUIDE_PATH)?.[1];
    const count=Number(row.metricValues?.[0]?.value);
    if(slug&&Number.isSafeInteger(count)&&count>=0)counts[slug]=count;
  }
  return counts;
}

export function createGuideReadersHandler({read=head,write=put,load=loadGuideReaders,request=(...args)=>fetch(...args),now=Date.now}={}){
  let cached=null,pending=null,checkedAt=0;
  async function refresh(){
    const token=process.env.INSTAGRAM_READ_WRITE_TOKEN||process.env.BLOB_READ_WRITE_TOKEN;
    if(!token)return cached;
    try{
      const blob=await read(SNAPSHOT,{token,abortSignal:AbortSignal.timeout(5000)});
      const response=await request(blob.url,{cache:'no-store',signal:AbortSignal.timeout(5000)});
      const saved=response.ok?await response.json():null;
      if(validSnapshot(saved)&&Date.parse(saved.updatedAt)<=now()&&(!cached||Date.parse(saved.updatedAt)>Date.parse(cached.updatedAt)))cached=saved;
    }catch{/* Keep the last successful totals through outages and redeployments. */}
    if(cached&&now()-Date.parse(cached.updatedAt)<HOUR)return cached;
    if(process.env.VERCEL_ENV&&process.env.VERCEL_ENV!=='production')return cached;
    try{
      // One refresh per hour across all visitors and function instances.
      await write(`guide-readers/v1/slots/${Math.floor(now()/HOUR)}.json`,'{}',{
        token,access:'public',addRandomSuffix:false,allowOverwrite:false,ttlDays:2,
        contentType:'application/json',abortSignal:AbortSignal.timeout(5000)
      });
    }catch{return cached;}
    try{
      const counts=await load();
      if(!validCounts(counts))throw Error('Invalid guide counts');
      const merged={...cached?.counts};
      for(const [slug,count] of Object.entries(counts))merged[slug]=Math.max(count,merged[slug]||0);
      const snapshot={available:true,counts:merged,updatedAt:new Date(now()).toISOString()};
      await write(SNAPSHOT,JSON.stringify(snapshot),{token,access:'public',addRandomSuffix:false,allowOverwrite:true,
        contentType:'application/json',cacheControlMaxAge:60,abortSignal:AbortSignal.timeout(5000)});
      cached=snapshot;
    }catch(error){console.warn('Guide reader totals refresh failed',error?.name||'Error');}
    return cached;
  }
  return async function handler(req,res){
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    if(req.method!=='GET'){
      res.setHeader('Allow','GET');
      return res.status(405).json({available:false});
    }
    const interval=cached&&now()-Date.parse(cached.updatedAt)<HOUR?HOUR:60000;
    if(!pending&&(!cached||now()-checkedAt>=interval)){
      pending=refresh().then(data=>{checkedAt=now();return data;}).finally(()=>{pending=null;});
    }
    const data=pending?await pending:cached;
    res.setHeader('Cache-Control',data?'public, max-age=300, s-maxage=300, stale-while-revalidate=3600':'public, max-age=0, s-maxage=30');
    return res.status(data?200:503).json(data||{available:false,counts:null});
  };
}

export default createGuideReadersHandler();
