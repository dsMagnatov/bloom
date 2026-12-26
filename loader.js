'use strict';

// Counts real work: fonts, pictures and the slices of the landscape. Then the
// blurred preview comes into focus and hands over to the live scene.
const loading=(()=>{
  const root=document.querySelector('.loader'),digits=root.querySelector('b');
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const picture=img=>img.complete ? Promise.resolve() :
    new Promise(done=>{img.onload=img.onerror=done;});
  const fetched=src=>{
    const img=new Image();
    img.src=src;
    return picture(img);
  };
  const branches=innerWidth/innerHeight<1 ? 'branches-tall' : 'branches-wide';
  const jobs=[
    ...['400 20px "Instrument Serif"','italic 400 20px "Instrument Serif"','400 20px Ballet','400 20px Manrope']
      .map(font=>document.fonts.load(font).catch(()=>{})),
    ...[...document.querySelectorAll('.chrome')].map(picture),
    fetched(branches+'.webp'),fetched(branches+'-map.webp')
  ];
  let done=0,land=0,shown=0,last=performance.now(),finish;
  for(const job of jobs) job.then(()=>{done++;});
  // A slow connection must not keep anyone out: late files join in later.
  const files=Promise.race([Promise.all(jobs),new Promise(late=>setTimeout(late,9000))]).then(()=>{done=jobs.length;});
  const counted=new Promise(resolve=>{finish=resolve;});
  function count(now) {
    const goal=100*(.35*done/jobs.length+.65*land);
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    // Runs after the real value, but never faster than the eye can follow.
    shown=Math.min(goal,shown+Math.max(12,(goal-shown)*7)*dt);
    if(goal>=100 && shown>99.4) shown=100;
    digits.textContent=Math.floor(shown);
    if(shown>=100) finish();
    else requestAnimationFrame(count);
  }
  requestAnimationFrame(count);
  // If something breaks on the way, show the page anyway.
  const leave=()=>{
    document.documentElement.classList.remove('loading');
    root.remove();
  };
  const guard=setTimeout(leave,25000);
  addEventListener('error',e=>{if(e instanceof ErrorEvent) leave();});
  return {
    progress(k) {land=Math.max(land,k);},
    ready:Promise.all([files,counted]),
    // Called right after the first picture has been painted.
    reveal() {
      clearTimeout(guard);
      const lens=document.querySelector('.lens');
      if(lens && !calm) {
        const still=document.createElement('canvas');
        // The margin repeats the picture, so the blur has no hard border.
        const w=480,h=Math.round(480*innerHeight/innerWidth);
        still.width=w*1.12;
        still.height=h*1.12;
        const pen=still.getContext('2d');
        pen.drawImage(lens,0,0,still.width,still.height);
        pen.drawImage(lens,w*.06,h*.06,w,h);
        root.prepend(still);
      }
      root.offsetWidth;
      requestAnimationFrame(()=>{
        document.documentElement.classList.remove('loading');
        root.classList.add('done');
        setTimeout(()=>root.remove(),1700);
      });
    }
  };
})();
