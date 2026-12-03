import { getVercelOidcToken } from '@vercel/oidc';

const GCP_PROJECT_NUMBER='332223419700';
const GCP_POOL_ID='vercel-gezi-platformu';
const GCP_PROVIDER_ID='vercel-gezi-platformu';
const GCP_SERVICE_ACCOUNT_EMAIL='gezi-platformu-analytics@project-5028ec93-ee7e-422b-92f.iam.gserviceaccount.com';
const GCP_AUDIENCE=`//iam.googleapis.com/projects/${GCP_PROJECT_NUMBER}/locations/global/workloadIdentityPools/${GCP_POOL_ID}/providers/${GCP_PROVIDER_ID}`;

export async function getAccessToken(){
  const subjectToken=await getVercelOidcToken({audience:GCP_AUDIENCE});
  if(!subjectToken)throw new Error('Vercel OIDC belirteci alınamadı.');

  const sts=await fetch('https://sts.googleapis.com/v1/token',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      audience:GCP_AUDIENCE,
      grantType:'urn:ietf:params:oauth:grant-type:token-exchange',
      requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',
      scope:'https://www.googleapis.com/auth/cloud-platform',
      subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',
      subjectToken
    })
  });
  const stsData=await sts.json();
  if(!sts.ok||!stsData.access_token)throw new Error(`Google STS kimlik değişimi başarısız: ${stsData.error_description||stsData.error||sts.status}`);

  const impersonation=await fetch(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(GCP_SERVICE_ACCOUNT_EMAIL)}:generateAccessToken`,{
    method:'POST',
    headers:{Authorization:`Bearer ${stsData.access_token}`,'Content-Type':'application/json'},
    body:JSON.stringify({scope:['https://www.googleapis.com/auth/analytics.readonly'],lifetime:'3600s'})
  });
  const impersonationData=await impersonation.json();
  if(!impersonation.ok||!impersonationData.accessToken)throw new Error(`Hizmet hesabı erişim belirteci alınamadı: ${impersonationData?.error?.message||impersonationData.error||impersonation.status}`);
  return impersonationData.accessToken;
}

export async function gaRequest(accessToken,propertyId,path,payload){const r=await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${path}`,{method:'POST',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await r.json();if(!r.ok)throw new Error(data?.error?.message||`Google Analytics API hatası (${r.status})`);return data}
