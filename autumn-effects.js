// Keep the existing seasonal-effect URL so cached pages also receive the winter effect.
(()=>{
  if(window.__gpWinterEffectsLoaded)return;
  window.__gpWinterEffectsLoaded=true;

  const reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduceMotion)return;

  const style=document.createElement('style');
  style.id='gp-winter-effects-style';
  style.textContent=`
    .gp-winter-snow{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:2147482998;contain:layout style paint}
    .gp-winter-flake{position:absolute;top:-24px;left:var(--x);width:var(--size);height:var(--size);opacity:0;will-change:transform,opacity;filter:drop-shadow(0 0 1px rgba(50,95,125,.9)) drop-shadow(0 1px 2px rgba(50,95,125,.4));animation:gpSnowFall var(--duration) linear var(--delay) infinite}
    .gp-winter-flake svg{display:block;width:100%;height:100%;animation:gpSnowSway var(--sway) ease-in-out var(--delay) infinite alternate}
    @keyframes gpSnowFall{
      0%{transform:translate3d(0,0,0) rotate(0deg);opacity:0}
      6%,90%{opacity:var(--opacity)}
      100%{transform:translate3d(var(--drift),calc(100vh + 48px),0) rotate(140deg);opacity:0}
    }
    @keyframes gpSnowSway{from{transform:translateX(-9px)}to{transform:translateX(9px)}}
    .gp-winter-snow.is-paused .gp-winter-flake,.gp-winter-snow.is-paused svg{animation-play-state:paused}
    @media(max-width:700px){.gp-winter-flake:nth-child(n+13){display:none}}
    @media(prefers-reduced-motion:reduce){.gp-winter-snow{display:none}.gp-winter-flake,.gp-winter-flake svg{animation:none}}
  `;
  document.head.appendChild(style);

  const layer=document.createElement('div');
  layer.className='gp-winter-snow';
  layer.setAttribute('aria-hidden','true');
  document.body.appendChild(layer);

  const rand=(min,max)=>Math.random()*(max-min)+min;
  const isMobile=window.innerWidth<=700;
  const count=isMobile?12:24;
  const branches=Array.from({length:6},(_,i)=>
    `<path d="M0 0V-9M0-6L-3-8M0-6L3-8" transform="rotate(${i*60})"/>`
  ).join('');

  for(let i=0;i<count;i++){
    const flake=document.createElement('span');
    flake.className='gp-winter-flake';
    const duration=rand(13,23);
    const size=isMobile?rand(12,20):rand(14,24);
    flake.style.cssText=`--x:${rand(1,98)}%;--size:${size}px;--drift:${rand(-40,40)}px;--duration:${duration}s;--delay:${-rand(0,duration)}s;--opacity:${rand(.8,1)};--sway:${rand(2.5,5)}s`;
    flake.innerHTML=`<svg viewBox="-12 -12 24 24" fill="none" stroke="#f4fbff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${branches}</svg>`;
    layer.appendChild(flake);
  }

  // Pause off-screen animation when the visitor switches tabs.
  const syncVisibility=()=>layer.classList.toggle('is-paused',document.hidden);
  document.addEventListener('visibilitychange',syncVisibility);
  syncVisibility();
})();
