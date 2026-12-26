'use strict';

// The page is one pinned scene and the scroll bar is its timeline:
// the garden leaves in three moves, chrome grows in from every side, the text
// rises, rests in the middle and dissolves, then everything runs back and the music player opens.
const journey=(()=>{
  const {min,max,exp,abs}=Math;
  const track=document.querySelector('.journey'),scene=document.querySelector('.meadow');
  const story=document.querySelector('.story'),columns=story.querySelector('.columns');
  const star=story.querySelector('.star'),player=document.querySelector('.player');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=x=>max(0,min(1,x));
  const span=(a,b,x)=>clamp((x-a)/(b-a));
  const smooth=x=>x*x*(3-2*x);
  // Slow to leave, quick through the middle, soft at the end.
  const glide=x=>x<.5 ? 4*x**3 : 1-(-2*x+2)**3/2;
  // In screens of scrolling: the text rises, rests, and dissolves before END.
  const TEXT=2.2,RISE=1,REST=.95,FADE=.8,END=TEXT+RISE+REST+FADE;
  let view=1,goal=0,at=-1;
  // Words dissolve one by one, in a scattered order.
  const words=[];
  for(const el of columns.querySelectorAll('h2,p')) {
    el.innerHTML=el.textContent.trim().split(/\s+/).map(word=>'<span>'+word+'</span>').join(' ');
    words.push(...el.children);
  }
  const order=words.map((_,i)=>(i*.618034)%1);
  let faded=-1;
  function dissolve(k) {
    if(k===faded) return;
    faded=k;
    words.forEach((word,i)=>{
      const x=smooth(clamp((k-order[i]*.55)/.45));
      word.style.opacity=x ? (1-x).toFixed(3) : '';
      word.style.filter=x ? 'blur('+(x*9).toFixed(1)+'px)' : '';
      word.style.translate=x ? '0 '+(-x*22).toFixed(1)+'px' : '';
    });
  }

  const state={
    left:0,right:0,centre:0,near:0,ornaments:0,title:0,dive:0,grow:0,
    // Which parts of the hills are still on stage?
    get land() {return 1-state.centre;},
    get resting() {return state.left+state.right+state.centre===0;},
    update,
    // Offset of one landscape layer: fractions of the scene and a tilt around
    // its outer lower corner. Layers: far left, far right, middle, near left,
    // near right, and the left and right mounds of the middle ridge.
    shift(layer) {
      if(layer===0) return move(state.left,-.50,.10,-.13,0);
      if(layer===3) return move(glide(clamp(state.leftRaw*1.16)),-.62,.20,-.20,0);
      if(layer===1) return move(state.right,.68,.12,.10,1);
      if(layer===4) return move(glide(clamp(state.rightRaw*1.16)),.66,.22,.17,1);
      if(layer===5) return move(state.left,-.68,.16,-.12,0);
      if(layer===6) return move(state.right,.74,.16,.11,1);
      return move(state.centre,.03,.62,.05,.5);
    },
    leftRaw:0,rightRaw:0
  };
  function move(k,x,y,tilt,pivot) {
    return k<=0 ? null : {x:x*k,y:y*k,tilt:tilt*k,pivot,gone:k>=1};
  }
  function measure() {
    view=scene.clientHeight || innerHeight;
    // The whole text has to fit under the star at once.
    const room=columns.parentElement.clientHeight-view*.06;
    let fit=1;
    columns.style.setProperty('--fit',fit);
    while(columns.offsetHeight>room && fit>.7) columns.style.setProperty('--fit',fit-=.03);
    track.style.height=(END+3.2)*view+'px';
    at=-1;
    read();
  }
  function read() {
    goal=max(0,-track.getBoundingClientRect().top/view);
  }
  function show(el,k) {
    el.style.opacity=k.toFixed(3);
    const hidden=k<.02;
    if(el.inert!==hidden) el.inert=hidden;
    el.style.visibility=hidden ? 'hidden' : 'visible';
  }
  function apply(t) {
    const back=END-.35;
    // out: leaves on the way down; home: returns after the text
    const pass=(a,b,c,d)=>t<back-.3 ? span(a,b,t) : 1-span(back+c,back+d,t);
    state.leftRaw=pass(.22,1.15,1.15,2.10);
    state.rightRaw=pass(.62,1.55,.85,1.80);
    state.left=glide(state.leftRaw);
    state.right=glide(state.rightRaw);
    state.centre=glide(pass(1.02,2.05,.40,1.50));
    state.near=glide(pass(.50,1.50,.80,1.80));
    state.ornaments=glide(pass(.04,.95,1.30,2.25));
    state.dive=smooth(pass(.55,2.05,.45,1.75));
    // The headline is replaced by the player, so it never comes back.
    state.title=smooth(span(.04,.78,t));
    state.grow=t<back-.3 ? smooth(span(1.25,3.05,t)) : 1-smooth(span(back,back+1.35,t));

    // On a phone the player needs the room of the notes.
    const notes=t>back && scene.clientWidth<=580 ? 1 : pass(.02,.55,1.75,2.25);
    scene.style.setProperty('--notes',(1-notes).toFixed(3));
    scene.style.setProperty('--haze',(notes*9).toFixed(1)+'px');
    scene.style.setProperty('--cue',(1-span(.02,.25,t)).toFixed(3));
    const lit=smooth(span(1.75,2.35,t))*(1-smooth(span(END-FADE,END,t)));
    show(star,lit);
    star.style.scale=(.55+.45*lit).toFixed(3);
    const inside=t>TEXT && t<END;
    show(story.querySelector('.window'),inside ? 1 : 0);
    if(inside) {
      const left=(1-span(TEXT,TEXT+RISE,t))**3;
      columns.style.transform='translate3d(0,'+(left*view*.66).toFixed(1)+'px,0)';
      dissolve(span(END-FADE,END-.04,t));
    }
    const open=smooth(span(back+1.55,back+2.35,t));
    show(player,open);
    player.style.setProperty('--rise',((1-open)*46).toFixed(1)+'px');
  }
  function update(dt) {
    read();
    // A little inertia keeps wheel steps from showing.
    const next=at<0 || reduced.matches ? goal : at+(goal-at)*(1-exp(-dt*7));
    const settled=abs(goal-next)<.0004 ? goal : next;
    if(settled===at) return;
    at=settled;
    apply(at);
  }
  measure();
  update(0);
  new ResizeObserver(measure).observe(scene);
  document.fonts.ready.then(measure);
  // Without continuous animation, the scene is repainted on scroll only.
  addEventListener('scroll',()=>{
    if(!reduced.matches) return;
    update(0);
    scene.dispatchEvent(new Event('journey'));
  },{passive:true});
  return state;
})();
