const sivasDivrigiTour={id:'sivas-divrigi-turu',badge:'Kültür Turu',type:'Günübirlik',title:'Sivas ve Divriği Turu',subtitle:'Divriği Ulu Camii ve Darüşşifası • Mühürdarzade Konağı • Hüma Hatun Sokağı • Sivas Kongre Merkezi • Şifaiye Medreseleri',price:'2.500₺',duration:'Günübirlik',departure:'Mersin • Tarsus • Adana • Niğde',dates:'29 Ekim 2026 Perşembe (28 Ekim Çarşamba akşam çıkışlı) • 15 Kasım 2026 Pazar (14 Kasım Cumartesi akşam çıkışlı)',summary:'UNESCO Dünya Mirası Divriği Ulu Camii ve Darüşşifası ile Sivas’ın tarihi dokusunu keşfedeceğiniz günübirlik kültür turu.',route:'Divriği Ulu Camii ve Darüşşifası, Mühürdarzade Konağı, Hüma Hatun Sokağı ve yöresel alışveriş, Sivas Kongre Merkezi ve Şifaiye Medreseleri.',included:'Araç ile ulaşım, rehberlik ve refakat hizmeti, koltuk sigortası ve araç içi ikram.',image:'/assets/tours/sivas-divrigi-turu-cover.jpg',detailUrl:'sivas-divrigi-turu.html'};
window.TOURS=(window.TOURS||[]).filter(t=>t.id!==sivasDivrigiTour.id);
window.TOURS.push(sivasDivrigiTour);
const overnightTourIds=new Set(['dogu-ekspresi-erzurum-kars-agri-van','buyuk-bati-karadeniz','kadim-topraklar-turu']);
const overnightFirst=t=>overnightTourIds.has(t.id)||t.type==='Konaklamalı'||/Gece/.test(t.duration||'')||/Gece/.test(t.type||'');
window.TOURS=(window.TOURS||[]).map((tour,index)=>({tour,index})).sort((a,b)=>Number(overnightFirst(b.tour))-Number(overnightFirst(a.tour))||a.index-b.index).map(({tour})=>tour);
const originalCoverById={
  'mardin-midyat-turu':'https://images.pexels.com/photos/29130338/pexels-photo-29130338.jpeg?auto=compress&cs=tinysrgb&w=1600',
  'nemrut-rumkale-gaziantep-turu':'/assets/tours/nemrut-rumkale-gaziantep-turu-cover.jpg',
  'baskonus-menzelet-ali-kayasi':'/assets/tours/baskonus-menzelet-ali-kayasi-cover.png'
};
window.TOURS.forEach(t=>{if(originalCoverById[t.id])t.image=originalCoverById[t.id];if(t.id==='dogu-ekspresi-erzurum-kars-agri-van')t.title='Doğu Ekspresi Erzurum Kars Ağrı Van Turu';});
// Geçici olarak satış/listeme dışında tutulan turlar. Tur detay dosyaları ve verileri silinmez.
const hiddenTourIds=new Set(['altay-kazak-koyu-ketencimen-kar-turu','baskonus-menzelet-ali-kayasi','camliyayla-doga-turu','osmaniye-doga-turu','yirce-kayin-ormanlari-doga-turu','buyuk-bati-karadeniz','kayseri-doga-turu','sonbahar-ozel-bati-karadeniz','kadim-topraklar-turu','sivas-divrigi-turu','aladaglar-doga-turu','nemrut-rumkale-gaziantep-turu']);
window.TOURS=window.TOURS.filter(t=>!hiddenTourIds.has(t.id));
window.TOURS.forEach(t=>{if(window.TOUR_COVERS?.[t.id])t.image=window.TOUR_COVERS[t.id];});
// These yearless autumn dates belong to the program published in October 2026.
const autumn2026Ids=new Set(['kadim-topraklar-turu','sonbahar-ozel-bati-karadeniz','nemrut-rumkale-gaziantep-turu','sivas-divrigi-turu']);
window.TOURS.forEach(t=>{if(autumn2026Ids.has(t.id))t.scheduleYear=2026;});
const core=document.createElement('script');core.src='app-core.js?v=20261203-frame-fit';core.async=false;core.onload=()=>{const instagramLive=document.createElement('script');instagramLive.src='instagram-live.js?v=20261113-widget';document.body.appendChild(instagramLive);const sales=document.createElement('script');sales.src='payment-prep.js?v=20261009';sales.onload=()=>{const layout=document.createElement('script');layout.src='tour-card-layout-restore.js?v=20261009';document.body.appendChild(layout)};document.body.appendChild(sales)};document.head.appendChild(core);
(()=>{const el=document.querySelector('.welcome-script');const logo=document.getElementById('logoStage');if(!el)return;const setGreeting=()=>{const h=new Date().getHours();el.textContent=h>=6&&h<11?'Günaydın':h>=11&&h<18?'İyi günler':h>=18&&h<22?'İyi akşamlar':'İyi geceler';};const show=()=>{el.style.opacity='1';el.style.transform='none';el.style.transition='opacity .8s ease, transform .8s ease';};setGreeting();setInterval(setGreeting,60000);if(logo){if(logo.classList.contains('done'))setTimeout(show,350);else{const observer=new MutationObserver(()=>{if(logo.classList.contains('done')){setTimeout(show,350);observer.disconnect();}});observer.observe(logo,{attributes:true,attributeFilter:['class']});setTimeout(show,2200);}}else show();})();
(()=>{const style=document.createElement('style');style.textContent='body{background:#fafaf8}.tours-section{background:#fafaf8}.tour-card{background:#fff}';document.head.appendChild(style);})();
// Global English/Turkish language and light/dark theme controls.
(()=>{if(document.querySelector('script[data-gp-site-controls]'))return;const script=document.createElement('script');script.src='/site-controls.js?v=20261009';script.async=true;script.dataset.gpSiteControls='1';document.body.appendChild(script);})();
// PWA-style home screen install control.
(()=>{if(document.querySelector('script[data-gp-pwa-install]'))return;const script=document.createElement('script');script.src='/pwa-install.js?v=20261009';script.async=true;script.dataset.gpPwaInstall='1';document.body.appendChild(script);})();
// Sonbahar modu: ana sayfada biz kapatana kadar seyrek, doğal yaprak düşüşü.
(()=>{if(document.querySelector('script[data-gp-autumn-effects]'))return;const script=document.createElement('script');script.src='/autumn-effects.js?v=1';script.async=true;script.dataset.gpAutumnEffects='1';document.body.appendChild(script);})();
// TÜRSAB doğrulama: yalnızca acentamızın bilgilerini gösteren dahili doğrulama sayfasını aç.
(()=>{const button=document.querySelector('.tursab-membership-button');if(!button)return;button.href='/tursab-dogrulama.html';button.removeAttribute('target');button.removeAttribute('rel');button.textContent='TÜRSAB Belgemizi Doğrula';})();
