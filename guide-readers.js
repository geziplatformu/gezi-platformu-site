(()=>{
  const badges=[...document.querySelectorAll('[data-guide-slug]')];
  if(!badges.length)return;
  const KEY='gp_guide_readers_v1';
  const format=new Intl.NumberFormat('tr-TR');
  function render(data){
    if(data?.available!==true||!data.counts||!Number.isFinite(Date.parse(data.updatedAt)))return false;
    for(const badge of badges){
      const count=data.counts[badge.dataset.guideSlug]??0;
      if(!Number.isSafeInteger(count)||count<0)continue;
      badge.querySelector('[data-reader-label]').textContent=format.format(count)+' okuyucu';
      badge.title='Bu rehberi ziyaret eden toplam kullanıcı sayısı. Son güncelleme: '+new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',dateStyle:'short',timeStyle:'short'}).format(new Date(data.updatedAt));
    }
    return true;
  }
  let displayed=false;
  try{displayed=render(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{}
  fetch('/api/guide-readers',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)})
    .then(response=>{if(!response.ok)throw Error('Reader totals unavailable');return response.json();})
    .then(data=>{if(!render(data))throw Error('Invalid reader totals');try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}})
    .catch(()=>{if(!displayed)for(const badge of badges)badge.querySelector('[data-reader-label]').textContent='Okuyucu sayısı şu an alınamıyor';});
})();
