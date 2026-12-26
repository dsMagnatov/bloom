'use strict';

// Pointer parallax: near layers travel farther than the lettering.
(()=>{
  const scene=document.querySelector('.meadow');
  const layers=[...document.querySelectorAll('[data-depth]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let aimX=0,aimY=0,x=0,y=0,last=0,frame=0;
  function tick(now) {
    const dt=last ? Math.min(.1,(now-last)/1000) : 1/60;
    const k=1-Math.exp(-dt*4);
    last=now;
    x+=(aimX-x)*k;
    y+=(aimY-y)*k;
    for(const el of layers) {
      const d=Number(el.dataset.depth);
      el.parallax=[-x*d,-y*d*.6];
      el.style.translate=el.parallax.map(v=>v.toFixed(2)+'px').join(' ');
    }
    // Rest once the layers have settled.
    if(Math.abs(aimX-x)+Math.abs(aimY-y)>.0005) frame=requestAnimationFrame(tick);
    else frame=last=0;
  }
  function aim(nextX,nextY) {
    if(reduced.matches) return;
    aimX=nextX;
    aimY=nextY;
    if(!frame) frame=requestAnimationFrame(tick);
  }
  scene.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse') aim(e.clientX/innerWidth-.5,e.clientY/innerHeight-.5);
  });
  scene.addEventListener('pointerleave',()=>aim(0,0));
  reduced.addEventListener('change',()=>{
    if(!reduced.matches) return;
    cancelAnimationFrame(frame);
    frame=last=aimX=aimY=x=y=0;
    for(const el of layers) {
      el.parallax=null;
      el.style.translate='';
    }
  });
})();
