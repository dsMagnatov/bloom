'use strict';

// The page is one pinned scene and the scroll bar is its timeline:
// the garden leaves in three moves, chrome grows in from every side, the text
// condenses, rests and dissolves, then everything runs back and the music player opens.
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
  // In screens of scrolling: the text condenses, rests, and dissolves before END.
  const TEXT=2.2,RISE=1,REST=.9,FADE=.95,END=TEXT+RISE+REST+FADE;
  let view=1,goal=0,at=-1;
  // The menu: where each screen has settled, in screens of scrolling.
  const stops={home:0,exhale:TEXT+RISE+REST*.45,music:END+2.2};
  const links=[...document.querySelectorAll('#nav a')];
  let arriving=stops[location.hash.slice(1)]>0,ride=0,here='home';
  function travel(to) {
    cancelAnimationFrame(ride);
    ride=0;
    if(reduced.matches) return scrollTo(0,to);
    const from=scrollY,length=1100+min(2100,abs(to-from)/view*380);
    let begun=0;
    const step=now=>{
      begun=begun || now;
      const x=min(1,(now-begun)/length);
      scrollTo(0,from+(to-from)*(x<.5 ? 2*x*x : 1-(-2*x+2)**2/2));
      ride=x<1 ? requestAnimationFrame(step) : 0;
    };
    ride=requestAnimationFrame(step);
  }
  // The visitor always has the last word over the ride.
  for(const name of ['wheel','touchstart','keydown','pointerdown'])
    addEventListener(name,()=>{cancelAnimationFrame(ride);ride=0;},{passive:true});
  for(const link of links) link.addEventListener('click',e=>{
    if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id=link.hash.slice(1);
    history.replaceState(null,'',id==='home' ? location.pathname+location.search : link.hash);
    travel(min(stops[id]*view,document.documentElement.scrollHeight-innerHeight));
  });
  function mark(t) {
    const now=t<1.5 ? 'home' : t<END+.9 ? 'exhale' : 'music';
    if(now===here) return;
    here=now;
    for(const link of links) {
      if(link.hash==='#'+now) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
  }
  // The poster text dissolves in place like the headline, see melt.js.
  const poster=createPoster(columns);
  if(poster) columns.style.opacity=0;
  function dissolve(k) {
    if(poster) poster.show(k);
    else columns.style.opacity=((1-k)**1.6).toFixed(3);
  }
  const state={
    left:0,right:0,centre:0,near:0,ornaments:0,title:0,grow:0,reading:false,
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
    if(poster) poster.measure(view);
    track.style.height=(END+3.2)*view+'px';
    for(const id in stops) document.getElementById(id).style.top=stops[id]*view+'px';
    // A link that names a screen has to wait until the page has its height.
    if(arriving) {
      arriving=false;
      const there=stops[location.hash.slice(1)];
      if(there) scrollTo(0,there*view);
    }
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
    // The headline is replaced by the player, so it never comes back.
    state.title=span(.03,.95,t);
    state.grow=t<back-.3 ? smooth(span(1.25,3.05,t)) : 1-smooth(span(back,back+1.35,t));

    // On a phone the player needs the room of the notes.
    const notes=t>back && scene.clientWidth<=580 ? 1 : pass(.02,.55,1.75,2.25);
    scene.style.setProperty('--notes',(1-notes).toFixed(3));
    scene.style.setProperty('--haze',notes>0 && notes<1 ? 'blur('+(notes*9).toFixed(1)+'px)' : 'none');
    scene.style.setProperty('--cue',(1-span(.02,.25,t)).toFixed(3));
    const lit=smooth(span(1.75,2.35,t))*(1-smooth(span(END-FADE,END,t)));
    show(star,lit);
    star.style.scale=(.55+.45*lit).toFixed(3);
    const inside=t>TEXT && t<END;
    show(story.querySelector('.window'),inside ? 1 : 0);
    if(inside) {
      const coming=1-span(TEXT,TEXT+RISE,t),going=span(END-FADE,END-.04,t);
      dissolve(going || coming);
    }
    state.reading=inside || lit>.02;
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
    mark(at);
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
