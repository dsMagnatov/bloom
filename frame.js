'use strict';

// White technical frame around the garden. Its upper corners step around the
// menu and the sound buttons, its lower edge around the barcode strip.
(()=>{
  const scene=document.querySelector('.meadow');
  const frame=scene.querySelector('.frame'),line=frame.querySelector('.line');
  const shown=el=>el && el.getClientRects().length>0;

  // Right-angled outline with every corner rounded.
  function rounded(points,r) {
    let d='M'+points[0];
    for(let i=1;i<points.length-1;i++) {
      const [a,b,c]=[points[i-1],points[i],points[i+1]];
      const along=(p,q)=>{
        const l=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.min(r,l/2)/(l || 1);
        return [p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k].map(v=>v.toFixed(1));
      };
      d+='L'+along(b,a)+'Q'+b+' '+along(b,c);
    }
    return d+'L'+points[points.length-1];
  }
  function draw() {
    const s=scene.getBoundingClientRect(),W=s.width,H=s.height;
    if(!W || !H) return;
    const small=W<=820,m=small ? 15 : 20,r=small ? 16 : 24;
    const nav=document.getElementById('nav'),menu=document.getElementById('menu');
    const left=shown(menu) ? menu : nav,row=scene.querySelector('.row');
    const side=Math.max(left.getBoundingClientRect().right-s.left,W-(row.getBoundingClientRect().left-s.left))+(small ? 12 : 26);
    const low=row.getBoundingClientRect().bottom-s.top+(small ? 10 : 14);
    const tab=frame.querySelector('.tab').getBoundingClientRect();
    const strip=frame.querySelector('.strip').getBoundingClientRect();
    const x=strip.left-s.left-(small ? 14 : 26),y=strip.top-s.top-(small ? 10 : 14);
    line.setAttribute('viewBox','0 0 '+W+' '+H);
    line.firstElementChild.setAttribute('d',rounded([
      [tab.right-s.left,m],[W-side,m],[W-side,low],[W-m,low],[W-m,H-m],[W-x,H-m],[W-x,y],
      [x,y],[x,H-m],[m,H-m],[m,low],[side,low],[side,m],[tab.left-s.left,m]
    ],r));
    frame.style.setProperty('--low',low+'px');
    frame.style.setProperty('--m',m+'px');
    frame.style.setProperty('--foot',H-y+'px');
  }

  // Code 39 bars for the word BLOOM.
  const code={'*':'nwnnwnwnn',B:'nnwnnwnnw',L:'nnwnnnnww',O:'wnnnwnnwn',M:'wnwnnnnwn'};
  let at=0,bars='';
  for(const letter of '*BLOOM*') {
    [...code[letter]].forEach((kind,i)=>{
      const width=kind==='w' ? 2.6 : 1;
      if(i%2===0) bars+='M'+at.toFixed(1)+' 0h'+width+'v10h-'+width+'z';
      at+=width;
    });
    at+=1;
  }
  const barcode=frame.querySelector('.bars');
  barcode.setAttribute('viewBox','0 0 '+(at-1).toFixed(1)+' 10');
  barcode.firstElementChild.setAttribute('d',bars);

  draw();
  new ResizeObserver(draw).observe(scene);
  document.fonts.ready.then(draw);
})();
