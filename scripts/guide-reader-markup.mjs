function badge(slug){
  return `<span class="guide-read-count" data-guide-slug="${slug}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><span data-reader-label>Okuyucu sayısı yükleniyor…</span></span>`;
}

export function addGuideReaderCounts(html,file){
  if(file!=='gezi-rehberi.html'&&!/^gezi-rehberi\/[a-z0-9-]+\.html$/.test(file))return html;
  if(file==='gezi-rehberi.html'){
    html=html.replace(/<article\b[^>]*class="guide-card"[^>]*>[\s\S]*?<\/article>/g,card=>{
      const slug=card.match(/href="\/gezi-rehberi\/([a-z0-9-]+)\.html"/)?.[1];
      return slug&&!card.includes('data-guide-slug=')?card.replace('<a class="read-more"',badge(slug)+'<a class="read-more"'):card;
    });
  }else if(!html.includes('data-guide-slug=')){
    const slug=file.slice('gezi-rehberi/'.length,-'.html'.length);
    html=html.replace(/(<div class="article-meta">[\s\S]*?)(<\/div>)/,'$1'+badge(slug)+'$2');
  }
  if(!html.includes('src="/guide-readers.js'))html=html.replace('</head>','<script defer src="/guide-readers.js?v=20261203"></script>\n</head>');
  return html;
}
