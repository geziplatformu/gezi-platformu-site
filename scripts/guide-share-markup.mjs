export function addGuideSharing(html){
  html=html.replace(/<article\b[^>]*class="guide-card"[^>]*>[\s\S]*?<\/article>/g,card=>{
    const slug=card.match(/href="\/gezi-rehberi\/([a-z0-9-]+)\.html"/)?.[1];
    if(!slug||card.includes('data-guide-share='))return card;
    const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/></svg>';
    return card.replace(/<a class="read-more"[^>]*>[\s\S]*?<\/a>/,link=>`<div class="guide-card-actions">${link}<button type="button" class="guide-share-button" data-guide-share="${slug}" aria-haspopup="dialog">${icon}Paylaş</button></div>`);
  });
  return html.replace(/href="\/gezi-rehberi\.css(?:\?[^"]*)?"/,'href="/gezi-rehberi.css?v=20261212-share"').replace(/src="\/gezi-rehberi\.js(?:\?[^"]*)?"/,'src="/gezi-rehberi.js?v=20261212-share"');
}
