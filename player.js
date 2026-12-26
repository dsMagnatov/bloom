'use strict';

// Player for the three meditation tracks (original music, made for this page).
// The side switch of an iPhone also silences web pages. Sound that somebody has
// asked for is playback, not an effect. Call this from a tap.
const hearable=(()=>{
  let quiet=null;
  return ()=>{
    if(navigator.audioSession) {
      try { navigator.audioSession.type='playback'; } catch {}
      return;
    }
    if(quiet || !/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !navigator.maxTouchPoints) return;
    // Before iOS 16.4: a silent looping file moves the page to that channel.
    const n=4000,view=new DataView(new ArrayBuffer(44+n));
    const text=(at,s)=>[...s].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
    text(0,'RIFF');view.setUint32(4,36+n,true);text(8,'WAVEfmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,8000,true);view.setUint32(28,8000,true);
    view.setUint16(32,1,true);view.setUint16(34,8,true);text(36,'data');view.setUint32(40,n,true);
    for(let i=0;i<n;i++) view.setUint8(44+i,128);
    quiet=new Audio(URL.createObjectURL(new Blob([view],{type:'audio/wav'})));
    quiet.loop=true;
    quiet.play().catch(()=>{quiet=null;});
  };
})();

(()=>{
  const tracks=[
    {title:'Slow Tide',file:'music/slow-tide.mp3',length:160,note:'Warm chords over waves that rise for four and fall for six',
     bars:[5,41,81,62,98,70,84,62,45,56,67,58,55,62,67,50,47,43,42,55,57,41,31,60,61,58,81,73,73,48,50,87,87,85,68,73,52,52,56,46,57,56,67,56,32,39,56,58,56,44,48,51,72,58,63,90,76,56,27,61,81,69,70,99,82,58,55,49,52,53,24,5]},
    {title:'Glass Garden',file:'music/glass-garden.mp3',length:168,note:'A few bells, a long echo, plenty of room between them',
     bars:[5,51,84,88,86,76,73,68,69,76,65,68,54,62,57,67,67,57,50,57,67,66,71,66,52,75,80,77,79,88,65,50,67,70,65,66,55,62,59,57,66,63,51,58,55,65,66,68,50,99,83,76,79,71,48,49,61,70,68,68,43,64,64,61,72,57,37,52,60,49,26,5]},
    {title:'Low Light',file:'music/low-light.mp3',length:176,note:'Deep drones and singing bowls for the end of the day',
     bars:[5,57,75,57,42,65,70,79,68,62,58,75,82,92,76,75,80,80,76,46,71,90,77,50,81,91,71,53,41,71,78,66,61,77,84,70,41,43,80,82,79,64,82,82,67,53,52,68,76,82,93,99,72,81,59,49,60,73,69,66,57,77,66,55,36,47,54,63,70,51,35,6]}
  ];
  const root=document.querySelector('.player'),find=s=>root.querySelector(s);
  const audio=new Audio();
  audio.preload='none';
  const play=find('.play'),seek=find('.seek'),wave=find('.wave'),list=find('.tracks');
  const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  // Phone speakers hardly play anything below 400 Hz: they get their own mix.
  const phone=matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height)<600;
  let current=0,dragging=false;
  const length=()=>Number.isFinite(audio.duration) ? audio.duration : tracks[current].length;

  const buttons=tracks.map((track,i)=>{
    const button=document.createElement('button');
    button.type='button';
    const name=document.createElement('span'),time=document.createElement('span');
    name.textContent=track.title;
    time.textContent=clock(track.length);
    button.append(name,time);
    button.onclick=()=>{
      if(i===current && !audio.paused) audio.pause();
      else {
        if(i!==current) load(i);
        start();
      }
    };
    const item=document.createElement('li');
    item.append(button);
    list.append(item);
    return button;
  });
  function progress() {
    const at=dragging ? Number(seek.value)/1000*length() : audio.currentTime;
    const part=at/length();
    if(!dragging) seek.value=Math.round(part*1000);
    seek.setAttribute('aria-valuetext',clock(at)+' of '+clock(length()));
    wave.style.setProperty('--at',(part*100).toFixed(2)+'%');
    find('.now').textContent=clock(at);
    find('.all').textContent=clock(length());
  }
  function load(i) {
    current=(i+tracks.length)%tracks.length;
    const track=tracks[current];
    audio.src=phone ? track.file.replace('music/','music/phone/') : track.file;
    find('.title').textContent=track.title;
    find('.about').textContent=track.note;
    root.classList.remove('failed');
    find('.count').textContent=(current+1)+' / '+tracks.length;
    const d=track.bars.map((v,i)=>'M'+(i*5+1.5)+' '+(50-v*.48).toFixed(1)+'V'+(50+v*.48).toFixed(1)).join('');
    for(const path of wave.querySelectorAll('path')) path.setAttribute('d',d);
    buttons.forEach((b,k)=>{
      if(k===current) b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    });
    progress();
    if('mediaSession' in navigator && window.MediaMetadata)
      navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:'Bloom'});
  }
  function state() {
    root.classList.toggle('playing',!audio.paused);
    play.setAttribute('aria-label',audio.paused ? 'Play' : 'Pause');
  }
  async function start() {
    hearable();
    try { await audio.play(); }
    catch(error) {
      // A quick switch to another track interrupts the first request.
      if(error.name!=='AbortError') {
        find('.about').textContent='This track could not be played, try another one';
        root.classList.add('failed');
      }
    }
    state();
  }
  function step(by) {
    const going=!audio.paused;
    load(current+by);
    if(going) start();
    else state();
  }
  play.onclick=()=>audio.paused ? start() : audio.pause();
  find('.next').onclick=()=>step(1);
  find('.back').onclick=()=>{
    if(audio.currentTime>4) audio.currentTime=0;
    else step(-1);
  };
  seek.addEventListener('input',()=>{dragging=true;progress();});
  seek.addEventListener('change',()=>{
    const to=Number(seek.value)/1000*length();
    const set=()=>{audio.currentTime=to;dragging=false;progress();};
    if(audio.readyState>0) set();
    else {
      audio.addEventListener('loadedmetadata',set,{once:true});
      audio.preload='metadata';
      audio.load();
    }
  });
  audio.addEventListener('timeupdate',progress);
  audio.addEventListener('loadedmetadata',progress);
  audio.addEventListener('play',state);
  audio.addEventListener('pause',state);
  audio.addEventListener('ended',()=>{load(current+1);start();});
  if('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));
    navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));
  }
  load(0);
  state();
})();
