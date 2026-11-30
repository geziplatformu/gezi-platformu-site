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
    .gp-winter-flake{position:absolute;top:-16px;left:var(--x);width:var(--size);height:var(--size);opacity:0;animation:gpSnowFall var(--duration) linear var(--delay) infinite}
    .gp-winter-crystal{display:block;width:100%;height:var(--height);border-radius:54% 46% 59% 41%;background:radial-gradient(ellipse at 40% 35%,#fff 15%,rgba(255,255,255,.98) 42%,rgba(220,226,230,.8) 72%,rgba(255,255,255,0) 100%);box-shadow:0 .5px 1.2px rgba(70,80,90,.28);filter:blur(var(--blur));animation:gpSnowSway var(--sway) ease-in-out var(--delay) infinite alternate}
    @keyframes gpSnowFall{
      0%{transform:translate3d(0,0,0);opacity:0}
      7%,91%{opacity:var(--opacity)}
      100%{transform:translate3d(var(--drift),calc(100vh + 32px),0);opacity:0}
    }
    @keyframes gpSnowSway{
      from{transform:translateX(calc(var(--swing) * -1)) rotate(-12deg)}
      to{transform:translateX(var(--swing)) rotate(18deg)}
    }
    .gp-winter-snow.is-paused .gp-winter-flake,.gp-winter-snow.is-paused .gp-winter-crystal{animation-play-state:paused}
    @media(max-width:700px){.gp-winter-flake:nth-child(n+31){display:none}}
    @media(prefers-reduced-motion:reduce){.gp-winter-snow{display:none}.gp-winter-flake,.gp-winter-crystal{animation:none}}
  `;
  document.head.appendChild(style);

  const layer=document.createElement('div');
  layer.className='gp-winter-snow';
  layer.setAttribute('aria-hidden','true');
  document.body.appendChild(layer);

  const rand=(min,max)=>Math.random()*(max-min)+min;
  const isMobile=window.innerWidth<=700;
  const count=isMobile?30:56;

  for(let i=0;i<count;i++){
    const flake=document.createElement('span');
    flake.className='gp-winter-flake';
    // Small distant flakes fall slowly; nearer soft clumps are larger and faster.
    const depth=i%3;
    const duration=depth===0?rand(22,32):depth===1?rand(16,24):rand(11,18);
    const size=depth===0?rand(2,4):depth===1?rand(4,6):rand(6,9);
    const opacity=depth===0?rand(.45,.7):depth===1?rand(.65,.9):rand(.8,1);
    const blur=depth===0?rand(.2,.5):depth===1?rand(0,.2):rand(.15,.4);
    flake.style.cssText=`--x:${rand(1,98)}%;--size:${size}px;--height:${rand(75,100)}%;--blur:${blur}px;--drift:${rand(-45,45)}px;--duration:${duration}s;--delay:${-rand(0,duration)}s;--opacity:${opacity};--sway:${rand(3,6)}s;--swing:${rand(4,15)}px`;
    const crystal=document.createElement('span');
    crystal.className='gp-winter-crystal';
    flake.appendChild(crystal);
    layer.appendChild(flake);
  }

  // Pause off-screen animation when the visitor switches tabs.
  const syncVisibility=()=>layer.classList.toggle('is-paused',document.hidden);
  document.addEventListener('visibilitychange',syncVisibility);
  syncVisibility();
})();
