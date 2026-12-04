(() => {
  const controls = document.querySelector('.gp-site-controls');
  const dialog = document.getElementById('gp-home-share');
  if (!controls || !dialog) return;

  const trigger = document.createElement('button');
  trigger.className = 'gp-site-control';
  trigger.type = 'button';
  trigger.setAttribute('aria-label', 'Ana sayfayı paylaş');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', dialog.id);
  trigger.title = 'Ana sayfayı paylaş';
  trigger.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/></svg>';
  controls.append(trigger);

  const preview = dialog.querySelector('img');
  const download = dialog.querySelector('a[download]');
  const share = dialog.querySelector('[data-share-story]');
  const copy = dialog.querySelector('[data-copy-home]');
  const url = dialog.querySelector('input');
  const status = dialog.querySelector('[role="status"]');
  let storyFile;
  let loading = false;

  trigger.addEventListener('click', async () => {
    status.textContent = '';
    dialog.showModal();
    preview.src = download.href;
    if (storyFile || loading || !navigator.share || !navigator.canShare) return;
    loading = true;
    try {
      const response = await fetch(download.href);
      if (!response.ok) return;
      const file = new File([await response.blob()], download.download, { type: 'image/jpeg' });
      if (navigator.canShare({ files: [file] })) {
        storyFile = file;
        share.hidden = false;
      }
    } catch {
      // The download link remains available if native sharing cannot be prepared.
    } finally {
      loading = false;
    }
  });

  share.addEventListener('click', async () => {
    status.textContent = '';
    try {
      await navigator.share({ files: [storyFile] });
    } catch (error) {
      if (error.name !== 'AbortError') {
        status.textContent = 'Görseli indirip Instagram Hikâye’ye galerinizden ekleyebilirsiniz.';
      }
    }
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url.value);
      status.textContent = 'Bağlantı kopyalandı.';
    } catch {
      url.focus();
      url.select();
      status.textContent = 'Seçili bağlantıyı kopyalayabilirsiniz.';
    }
  });
})();
