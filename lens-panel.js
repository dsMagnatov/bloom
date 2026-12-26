'use strict';

// Temporary: sliders for tuning the underwater lens. Once the look is final,
// copy the values into lensLook (lens.js), then delete this file and its tag.
(()=>{
  const scene=document.querySelector('.meadow'),key='bloom-lens';
  const initial={...lensLook};
  const groups=[
    ['Лінза',[
      ['bend','Вигин',0,.75,.001],['zoom','Масштаб сцени',.7,1.05,.001],
      ['titleSize','Розмір заголовка',.5,1.2,.001],['titleY','Заголовок вище / нижче',-.15,.15,.001],
      ['split','Кольорова облямівка',0,2,.005]]],
    ['Хвилі',[
      ['swell','Сила',0,5,.01],['swellSize','Частота',.2,4,.01],['swellSpeed','Швидкість',0,4,.01]]],
    ['Відблиски',[
      ['net','На траві',0,3,.01],['air','У воді',0,6,.01],
      ['netSize','Розмір сітки',.3,3,.01],['netSpeed','Швидкість',0,4,.01]]],
    ['Промені',[
      ['shafts','Яскравість',0,3,.01],['shaftWidth','Ширина',.3,3,.01],
      ['shaftX','Звідки світить',-2,2,.01],['shaftSpeed','Швидкість',0,5,.01]]],
    ['Вода й колір',[
      ['tint','Насиченість води',0,3,.01],['water','Колір води'],
      ['rim','Затемнення країв',0,1,.005],['light','Яскравість',.6,1.4,.005],['colour','Насиченість кольорів',0,1.8,.005]]]
  ];
  const style=document.createElement('style');
  style.textContent=`
    .tune{position:fixed;right:16px;bottom:16px;z-index:9;width:min(310px,calc(100vw - 32px));box-sizing:border-box;border-radius:20px;background:#fffafdf2;color:#311e41;box-shadow:0 10px 40px #1b103040;font:500 13px/1.3 Manrope,Arial,sans-serif}
    .tune summary{padding:14px 18px;font-weight:700;font-size:14px;cursor:pointer}
    .tune .body{max-height:min(62dvh,560px);overflow:auto;padding:0 18px 6px;overscroll-behavior:contain}
    .tune h3{margin:14px 0 6px;font-size:13px;font-weight:700;color:#7a4a92}
    .tune label{display:grid;grid-template-columns:1fr 68px;align-items:center;gap:2px 8px;margin:0 0 9px}
    .tune input[type=range]{grid-column:1/-1;width:100%;margin:0;height:20px;accent-color:#8d4bb0;cursor:pointer}
    .tune input[type=number]{width:100%;box-sizing:border-box;border:1px solid #dcc8e4;border-radius:8px;padding:3px 5px;background:#fff;color:inherit;font:inherit;text-align:right}
    .tune input[type=color]{width:100%;height:28px;padding:2px;border:1px solid #dcc8e4;border-radius:8px;background:#fff}
    .tune :focus-visible{outline:2px solid #8d4bb0;outline-offset:1px}
    .tune footer{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px 18px 16px}
    .tune button{min-height:40px;border-radius:12px;background:#eedff3;font-size:13px;font-weight:650;letter-spacing:0;touch-action:none}
    .tune .copy{grid-column:1/-1;background:#311e41;color:#fff}
    .tune textarea{grid-column:1/-1;height:70px;font:12px monospace}
    .tune .off{margin:0;padding:0 18px 10px;color:#a02850}
    @media(max-width:580px){.tune .body{max-height:32dvh}}`;
  document.head.append(style);
  const panel=document.createElement('details');
  panel.className='tune';
  panel.open=innerWidth>820;
  panel.innerHTML='<summary>Налаштування ефекту</summary><p class="off" hidden>Пристрій не встигає малювати лінзу, тому її вимкнено. Оновіть сторінку або зменште вікно.</p><div class="body"></div><footer><button type="button" class="was">Утримуйте: як було</button><button type="button" class="reset">Скинути все</button><button type="button" class="copy">Скопіювати налаштування</button></footer>';
  const body=panel.querySelector('.body'),controls={};
  function show() {
    for(const name in controls) for(const input of controls[name]) input.value=lensLook[name];
  }
  function redraw() {
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) scene.lens.render();
  }
  function save() {
    try { localStorage.setItem(key,JSON.stringify(lensLook)); } catch {}
  }
  for(const [title,rows] of groups) {
    const h=document.createElement('h3');
    h.textContent=title;
    body.append(h);
    for(const [name,text,low,high,step] of rows) {
      const label=document.createElement('label'),caption=document.createElement('span');
      caption.textContent=text;
      label.append(caption);
      const kinds=low===undefined ? ['color'] : ['number','range'];
      controls[name]=kinds.map(type=>{
        const input=document.createElement('input');
        input.type=type;
        input.setAttribute('aria-label',title+': '+text);
        if(type!=='color') Object.assign(input,{min:low,max:high,step});
        input.addEventListener('input',()=>{
          if(type==='color') lensLook[name]=input.value;
          else {
            const v=parseFloat(input.value);
            if(!Number.isFinite(v)) return;
            lensLook[name]=Math.max(low,Math.min(high,v));
          }
          for(const other of controls[name]) if(other!==input) other.value=lensLook[name];
          save();
          redraw();
        });
        input.addEventListener('change',show);
        label.append(input);
        return input;
      });
      body.append(label);
    }
  }
  try {
    const saved=JSON.parse(localStorage.getItem(key)) || {};
    for(const name in initial) if(typeof saved[name]===typeof initial[name]) lensLook[name]=saved[name];
  } catch {}
  show();
  document.body.append(panel);
  redraw();

  // Hold to compare with the values the page started from.
  const was=panel.querySelector('.was');
  let mine=null;
  const compare=()=>{if(!mine) {mine={...lensLook};Object.assign(lensLook,initial);redraw();}};
  const restore=()=>{if(mine) {Object.assign(lensLook,mine);mine=null;redraw();}};
  was.addEventListener('pointerdown',compare);
  for(const name of ['pointerup','pointercancel','pointerleave','blur','keyup']) was.addEventListener(name,restore);
  was.addEventListener('keydown',e=>{if(e.key===' ' || e.key==='Enter') compare();});
  panel.querySelector('.reset').onclick=()=>{
    Object.assign(lensLook,initial);
    show();
    save();
    redraw();
  };
  const copy=panel.querySelector('.copy');
  copy.onclick=async()=>{
    const text=JSON.stringify(lensLook);
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent='Скопійовано';
    } catch {
      let area=panel.querySelector('textarea');
      if(!area) copy.after(area=document.createElement('textarea'));
      area.readOnly=true;
      area.value=text;
      area.select();
      copy.textContent='Скопіюйте текст нижче';
    }
    setTimeout(()=>{copy.textContent='Скопіювати налаштування';},2500);
  };
  setInterval(()=>{panel.querySelector('.off').hidden=scene.lens.active;},1000);
})();
