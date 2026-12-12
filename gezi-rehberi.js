(()=>{const input=document.querySelector('#guideSearch'),buttons=[...document.querySelectorAll('[data-filter]')],cards=[...document.querySelectorAll('.guide-card')],count=document.querySelector('#resultCount'),empty=document.querySelector('#noResults');let cat='Tümü';const norm=s=>s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');function filter(){const q=norm(input.value.trim());let shown=0;cards.forEach(card=>{const okCat=cat==='Tümü'||card.dataset.cat===cat;const okQ=!q||norm(card.textContent).includes(q);card.hidden=!(okCat&&okQ);if(okCat&&okQ)shown++});count.textContent=`${shown} rehber gösteriliyor`;empty.hidden=shown!==0}buttons.forEach(b=>b.addEventListener('click',()=>{buttons.forEach(x=>x.classList.remove('active'));b.classList.add('active');cat=b.dataset.filter;filter()}));input.addEventListener('input',filter)})();

;(() => {
  const grid = document.getElementById('guideGrid');
  if (!grid) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'guide-share-dialog';
  dialog.setAttribute('aria-labelledby', 'guideShareHeading');
  dialog.innerHTML = `<header><h2 id="guideShareHeading">Gezi rehberini paylaş</h2><button type="button" class="guide-share-close" aria-label="Kapat">×</button></header>
    <img class="guide-share-preview" alt="">
    <h3 class="guide-share-title"></h3>
    <div class="guide-share-options">
      <button type="button" data-share-image>Instagram / Görsel paylaş</button>
      <a data-share-whatsapp target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <button type="button" data-share-native>Diğer platformlar</button>
      <a data-share-facebook target="_blank" rel="noopener noreferrer">Facebook</a>
      <a data-share-download download>Görseli indir</a>
      <button type="button" data-share-copy>Bağlantıyı kopyala</button>
    </div>
    <input class="guide-share-url" aria-label="Rehber bağlantısı" readonly>
    <p class="guide-share-help">Instagram'da görseli paylaşabilir veya indirip Hikâyene ekleyebilirsin. Bağlantı için bağlantıyı kopyala ve Hikâye bağlantı etiketine yapıştır.</p>
    <p class="guide-share-status" role="status" aria-live="polite"></p>`;
  document.body.append(dialog);
  const get = s => dialog.querySelector(s);
  const preview = get('.guide-share-preview'), titleEl = get('.guide-share-title');
  const urlInput = get('.guide-share-url'), status = get('.guide-share-status');
  const picture = get('[data-share-image]'), download = get('[data-share-download]');
  const whatsapp = get('[data-share-whatsapp]'), facebook = get('[data-share-facebook]');
  let current = null, file = null, opener = null, request = 0;
  const filesSupported = typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function';
  const close = () => dialog.close();
  get('.guide-share-close').addEventListener('click', close);
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
  dialog.addEventListener('close', () => { request++; opener?.focus(); });
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(current.url);
      status.textContent = 'Bağlantı kopyalandı.';
    } catch {
      urlInput.focus(); urlInput.select();
      try {
        status.textContent = document.execCommand('copy') ? 'Bağlantı kopyalandı.' : 'Seçili bağlantıyı kopyalayabilirsin.';
      } catch { status.textContent = 'Seçili bağlantıyı kopyalayabilirsin.'; }
    }
  };
  grid.addEventListener('click', async e => {
    const button = e.target.closest('[data-guide-share]');
    if (!button) return;
    const card = button.closest('.guide-card'), link = card.querySelector('.read-more');
    const slug = button.dataset.guideShare, title = card.querySelector('h2').textContent.trim();
    if (!/^[a-z0-9-]+$/.test(slug) || !link) return;
    const url = new URL(link.getAttribute('href'), 'https://www.geziplatformuu.com').href;
    const imageUrl = new URL('/assets/guide-share/' + slug + '.jpg', location.origin).href;
    const stamp = ++request;
    current = { slug, title, url, imageUrl }; file = null; opener = button;
    titleEl.textContent = title;
    preview.src = imageUrl; preview.alt = card.querySelector('img').alt || title;
    urlInput.value = url;
    whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(title + '\n' + url);
    facebook.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
    download.href = imageUrl; download.download = slug + '.jpg';
    status.textContent = '';
    picture.disabled = filesSupported;
    picture.textContent = filesSupported ? 'Görsel hazırlanıyor…' : 'Instagram için görsel indir';
    dialog.showModal();
    if (!filesSupported) return;
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error('Image unavailable');
      const candidate = new File([await response.blob()], slug + '.jpg', { type: 'image/jpeg' });
      if (stamp === request && navigator.canShare({ files: [candidate] })) file = candidate;
    } catch { /* The download option stays available. */ }
    finally {
      if (stamp === request) {
        picture.disabled = false;
        picture.textContent = file ? 'Instagram / Görsel paylaş' : 'Instagram için görsel indir';
      }
    }
  });
  picture.addEventListener('click', async () => {
    if (!current) return;
    status.textContent = '';
    if (file) {
      try { await navigator.share({ files: [file] }); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    download.click();
    status.textContent = 'Görseli Instagram uygulamasında galerinden seçebilirsin.';
  });
  get('[data-share-native]').addEventListener('click', async () => {
    if (!current) return;
    status.textContent = '';
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: current.title, url: current.url }); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    await copyLink();
  });
  get('[data-share-copy]').addEventListener('click', () => { if (current) copyLink(); });
})();
