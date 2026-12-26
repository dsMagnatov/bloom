'use strict';

// The meadow is built once at resize, from the farthest hill to the near grasses.
function createGarden(hill,near,randomSource,makeBlossom) {
  const { sin, cos, max, min, PI, floor, exp, abs, sqrt } = Math;
  const TAU = 2*PI;
  const base = hill.getContext('2d',{willReadFrequently:true});
  let g, w, h, scale, portrait, rand, unit;
  const plants = [];
  const clamp = x => min(1, max(0, x));
  const mix = (a,b,p) => a+(b-a)*p;
  const generator = randomSource(724);
  const field = Float32Array.from({length:65536}, () => generator()-.5);
  function noise(x,y) {
    const i = floor(x), j = floor(y);
    const f = x-i, d = y-j;
    const u=f*f*(3-2*f), v=d*d*(3-2*d);
    const k=(i+256*j)&65535;
    return mix(mix(field[k],field[(k+1)&65535],u),
               mix(field[(k+256)&65535],field[(k+257)&65535],u), v);
  }
  function palette(colors) {
    const rgb = colors.map(c => c.match(/../g).map(x=>parseInt(x,16)));
    const table = Array.from({length:256}, (_,i) => {
      const t=i/256*(colors.length-1), n=floor(t);
      return 'rgb('+rgb[n].map((a,k)=>Math.round(mix(a,rgb[n+1][k],t-n))).join(',')+')';
    });
    return t=>table[floor(clamp(t)*255)];
  }
  const moss = palette(['031c26','082e30','1b422b','4e6721','9a9e2e','d1c347','ffe58b','fff5cd']);
  const blades = palette(['032027','0f3829','375620','718225','b1ae39','e8d262','fff39e','ffffe6']);
  function ellipse(x,y,a,b,angle,color) {
    g.fillStyle=color;
    g.beginPath();
    g.ellipse(x,y,a,b,angle,0,TAU);
    g.fill();
  }
  function haze(x,y,rx,ry,c,angle=0) {
    g.save();
    g.translate(x,y);
    g.rotate(angle);
    g.scale(rx,ry);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,c);
    grad.addColorStop(1,c.slice(0,7)+'00');
    g.fillStyle=grad;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  function crest(f) {
    return (portrait ? .674 : .641)+(portrait ? .039 : .061)*(1-cos((f-.31)*4.6))
      +.004*sin(12*f+.17)+.005*sin(24*f-.7);
  }

  // The middle hill keeps its original contour. Each extra slope has its
  // own local depth, so light catches the edge before falling into shade.
  function leftHill(f) {
    return (portrait ? .661 : .609) + (portrait ? 1.75 : 2.30)*(f-.062)**2;
  }
  function rightHill(f) {
    return (portrait ? .657 : .592) + (portrait ? 1.08 : 1.46)*(f-.84)**2
      + .006*sin(18*f+.31);
  }
  function leftBank(f) {
    return (portrait ? .765 : .718)+.57*f+2.98*f*f;
  }
  function rightBank(f) {
    return (portrait ? .742 : .676)+(portrait ? 1.93 : 2.67)*(f-1.053)**2;
  }
  // The sun catches the hilltop and breaks into irregular
  // ribbons of light around the folds of the hillside.
  function exposure(x,y,d) {
    const f=x/w;
    const ridge=exp(-d*.023);
    const folds=sin(x*.013 + y*.037 + 2.6*noise(x*.008,y*.012));
    const slant=sin((x-y*1.13)*.026+2.2*noise(.011*x,.014*y+4)+1.4*folds);
    const ground=noise(.016*x,19+.021*y)*.29+noise(x*.051,y*.052)*.18;
    const sun=1-.89*abs(f-.42);
    return .114+ground+.098*folds + sun*(.51*ridge+.22
      +.38*max(0,slant)**2)-.0008*d+.09*noise(x*.2,y*.19);
  }
  // Only the taller tips need individual curves. The dense undergrowth
  // underneath them keeps the original seeded texture and lighting.
  const tips=[];
  function blade(x,y,q,lean,r,tone,shine,force) {
    if(force) {
      const angle=max(-1.32,min(1.32,Math.atan2(lean,q)+force));
      const length=sqrt(q*q+lean*lean);
      lean=sin(angle)*length;
      q=cos(angle)*length;
    }
    g.fillStyle=blades(tone);
    g.beginPath();
    g.moveTo(x-r,y);
    g.quadraticCurveTo(x+lean*.27-r*.8,y-.73*q,x+lean,y-q);
    g.quadraticCurveTo(x+lean*.45+r,y-.74*q,x+r,y);
    g.fill();
    if(shine) {
      g.strokeStyle=blades(shine);
      g.lineWidth=r*.36;
      g.beginPath();
      g.moveTo(x+lean*.59,y-.820*q);
      g.lineTo(x+lean,y-q);
      g.stroke();
    }
  }
  // As the blades part, the lower tips that were hidden catch the light.
  function tallGrass(left,top,right,bottom) {
    for(const {x,y,q,lean,r,tone,shine} of tips) {
      if(x+q*1.6+r<left || x-q*1.6-r>right || y+1<top || y-q*1.6>bottom) continue;
      const push=part(x+lean*.23,y-q*.7);
      if(!push) continue;
      g.globalAlpha=abs(push)*.96;
      blade(x,y,q,lean,r,tone,shine,push);
    }
    g.globalAlpha=1;
  }

  // Generators: the page may breathe between two steps while it is loading.
  function* grassland(line,lo,hi,depth,detail) {
    const a=lo*w, b=hi*w;
    // A soft undercoat, followed by tufts drawn in order from the far ridge.
    const cell=max(4.75,5.4/scale);
    for(let x=a-cell;x<b+cell;x+=cell) {
      const top=line(x/w)*h;
      for(let d=-2;d<min(depth,h-top)+cell;d+=cell) {
        g.fillStyle=moss(exposure(x,top+d,d)-.075);
        g.fillRect(x,top+d,cell+1,cell+1);
      }
    }
    const amount=Math.ceil((b-a)*.32/detail);
    for(let row=0;row<52;row++) {
      const p=row/52, distance=p*240+190*p*p;
      if(distance>depth+14) break;
      if(row%4===3) yield;
      for(let i=0;i<amount;i++) {
        const x=a+rand()*(b-a+40)-20;
        const d=distance+(rand()-.5)*(9+17*p);
        const y=line(x/w)*h+d;
        if(y>h+80 || d>depth) continue;
        const level=exposure(x,y,d)+.15*(rand()-.5);
        const size=(4+rand()**2*11)*(1+p*1.73)*detail;
        const dx=sin(x*.05+y*.02)*size*.32;
        g.globalAlpha=.64;
        ellipse(x,y,size*.93,size*.51,.28*dx/size,moss(level-.07));
        g.globalAlpha=.95;
        const light=level+.07;
        for(let j=0;j<4;j++) {
          const xp=x+(rand()-.5)*11, q=size*(.44+.94*rand());
          const lean=q*(rand()-.51)*1.35+dx;
          const r=(.34+rand()*.79)*(1+2*p);
          const tone=light+.44*(rand()-.54);
          const shine=rand()<.15 ? light+.24 : 0;
          if(j===3 && q>9 && xp>=0 && xp<w && y<h+q) {
            const f=xp/w;
            const covered=(line!==rightBank && y>rightBank(f)*h) ||
              (line!==leftBank && y>leftBank(f)*h) ||
              ((line===rightHill || line===leftHill) && y>crest(f)*h);
            if(!covered) tips.push({x:xp,y,q,lean,r,tone,shine});
          }
          blade(xp,y,q,lean,r,tone,shine,0);
        }
        if(rand()<.059) {
          ellipse(x,y-.75*size,1.5+p,1+p*.45,0,blades(level+.29));
        }
      }
    }
    g.globalAlpha=1;
  }
  function grassLight() {
    g.save();
    g.globalCompositeOperation='source-atop';
    haze(.355*w,h*.641,.33*w,.089*h,'#ffeb6e49',.048);
    haze(.22*w,h*.84,.36*w,.19*h,'#00203955',-.1);
    g.restore();
  }

  // Small cosmos blossoms. Each petal foreshortens relative to the stem.
  const palettes=[
    ['#9a2742','#fd7880','#ffd8ac'],['#835547','#fff0be','#fffff8'],
    ['#8f3354','#ff9d9f','#ffe5ce'],['#b75847','#ffae62','#fff7b5'],
    ['#652655','#d976a1','#ffbed1']
  ];
  function blossom(x,y,r,tilt,aspect,tone,seed) {
    const colors=palettes[tone];
    g.save();
    g.translate(x,y);
    g.rotate(tilt);
    for(let i=0;i<7;i++) {
      const a=TAU*i/7+seed;
      const dx=cos(a), dy=sin(a)*aspect, length=r*(1+.15*cos(a*5+seed));
      const u=dx*length, v=(dy-.27)*length;
      const z=dy>0?1:2;
      g.beginPath();
      g.moveTo(-.02*r,.1*r);
      g.bezierCurveTo(.57*u-.24*r*sin(a),v*.28,.85*u-.57*r*sin(a),v-.34*r,u,v);
      g.quadraticCurveTo(.86*u+.57*r*sin(a),v-.22*r,.01*r,.09*r);
      g.fillStyle=colors[z];
      g.fill();
      if(r>2.3) ellipse(u*.67,v*.7,r*.44,r*.14,Math.atan2(v,u),colors[1]);
    }
    ellipse(0,0,r*.38,r*.165,0,colors[0]);
    ellipse(0,-.17*r,r*.31,r*.18,0,'#ffb643');
    ellipse(-.09*r,-.26*r,r*.16,r*.084,0,'#fff5a0');
    g.restore();
  }
  function plant(p,sway) {
    const {x,y,len,lean,r,tilt,aspect,tone,seed,light}=p;
    const dx=len*(lean+sway), dy=-len*(1-.31*(lean+sway)**2);
    const cx=x+dx*.31+sin(seed)*len*.15;
    g.lineWidth=max(.54,r*.126);
    g.strokeStyle=blades(light);
    g.beginPath();
    g.moveTo(x,y);
    g.quadraticCurveTo(cx,y+dy*.61,x+dx,y+dy);
    g.stroke();
    if(r>2) {
      ellipse(.5*(cx+x)+dx*.24,y+dy*.55,.22*r,1.04*r,.65,blades(light-.19));
      ellipse(.36*cx+.64*x+dx*.09,y+dy*.305,.19*r,1.12*r,-.7,blades(light-.12));
    }
    if(r>.002) blossom(x+dx,y+dy,r,tilt+sway*.9,aspect,tone,seed);
  }
  function wildflowers() {
    plants.length=0;
    const count=floor(w*.56);
    for(let i=0;i<count;i++) {
      const f=rand(), x=w*f;
      const z=(i/count)**2;
      const d=8+z*248+rand()*16;
      const y=crest(f)*h+d;
      const low=rand()<.72;
      const len=(low ? 10+rand()*32 : 34+rand()**2*58)*(1+z*.83);
      const r=(low ? .86+rand()**3*2.93 : 2.45+rand()**2*4.57)*(1+z);
      const seed=rand()*TAU;
      const tone=rand()<.32 ? 1 : rand()<.69 ? 2 : floor(rand()*5);
      const p={x,y,r,len,seed,tone,lean:rand()*.61-.22,tilt:rand()*.68-.34,
        aspect:.18+rand()*.46,light:.31+rand()*.42+.1*(1-z)};
      if(!low && z<.35 && len>46) plants.push(p);
      else {
        g.globalAlpha=.60+rand()*.35;
        plant(p,0);
      }
    }
    g.globalAlpha=1;
    for(let i=0;i<w*.16;i++) {
      const f=rand();
      plants.push({x:f*w,y:crest(f)*h+rand()*36+8,r:0,len:16+rand()*42,seed:rand()*TAU,lean:rand()*.56-.2,light:.42+rand()*.45});
    }
  }

  const stalks=[];
  function shadow(x,y,rx,ry,angle) {
    g.save();
    g.translate(x,y); g.rotate(angle); g.scale(rx,ry);
    const shade=g.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#10270dc4');
    shade.addColorStop(.53,'#17270850');
    shade.addColorStop(1,'#23330d00');
    g.fillStyle=shade;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  function leaf(x,y,len,tilt,s,shade) {
    g.save();
    g.translate(x,y);g.rotate(tilt);g.scale(s,len);
    const c=g.createLinearGradient(.02,0,-.1,-1);
    c.addColorStop(0,'#152a0b');
    c.addColorStop(.36,shade?'#244a0d':'#537416');
    c.addColorStop(.76,shade?'#658f16':'#97be24');
    c.addColorStop(1,shade?'#bddb54':'#fffc8f');
    g.fillStyle=c;
    g.beginPath();
    g.moveTo(0,0);
    g.bezierCurveTo(-.21,-.33,-.75,-.86,.28,-1);
    g.bezierCurveTo(.13,-.87,.74,-.58,0,0);
    g.fill();
    g.fillStyle=shade?'#16370f66':'#29430757';
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(.025,-.28,-.27,-.77,.28,-1);
    g.bezierCurveTo(.13,-.87,.74,-.58,0,0);
    g.fill();
    g.restore();
  }
  function stem(p,dx,dy) {
    const {x,y,len,r,lean,seed,form}=p;
    const cx=x+dx*.29+len*.088*cos(seed);
    const color=g.createLinearGradient(x,y,x+dx,y+dy);
    color.addColorStop(0,'#1c3e0d');
    color.addColorStop(.61,'#629529');
    color.addColorStop(1,'#92ae40');
    g.lineWidth=max(.55,.075*r);
    g.strokeStyle=color;
    g.beginPath();g.moveTo(x,y);
    const ax=x-len*lean*.38,ay=y-len*.59,bx=x+dx*.65,by=y+dy-len*.47;
    if(form==='bell') g.bezierCurveTo(ax,ay,bx,by,x+dx,y+dy);
    else g.quadraticCurveTo(cx,y+dy*.6,x+dx,y+dy);
    g.stroke();
    if(r>8 && form!=='poppy') {
      const sign=sin(seed)>0 ? 1:-1;
      for(let i=0;i<(cos(seed)>.2 ? 2 : 1);i++) {
        const t=.21+i*.18+.106*sin(seed+i), u=1-t;
        // Evaluate the same curve as the stem so the leaves follow its bend.
        const left=form==='bell' ? x*u**3+3*ax*t*u*u+3*bx*t*t*u+(x+dx)*t**3
                                 : x+2*u*t*(cx-x)+dx*t*t;
        const top=form==='bell' ? y*u**3+3*ay*t*u*u+3*by*t*t*u+(y+dy)*t**3
                                : y+dy*(1.2*u*t+t*t);
        leaf(left,top,len*(.265+.13*sin(3*seed)**2),sign*(1-i*2)*(.65+.23*sin(4*seed))+lean,r*.294,i===1);
      }
    }
  }
  function bloom(p,wind) {
    const {x,y,r,len,lean,seed,tile,tilt,form}=p;
    const bend=lean+wind;
    const dx=len*sin(bend),dy=-len*cos(bend);
    stem(p,dx,dy);
    const size=r*64/55;
    g.save();
    g.translate(x+dx,y+dy);
    g.rotate(tilt+wind*.81);
    g.drawImage(tile,-size,-size,2*size,2*size);
    // A cushion of pollen sits above the petal bases of open flowers.
    if(form==='star' || form==='lily' || form==='lotus') {
      const rad=r*(form==='star' ? .215 : .164);
      const raised=form==='lotus' ? .68 : .88;
      const gold=g.createRadialGradient(-.38*rad,-.45*rad,0,0,0,rad);
      gold.addColorStop(0,'#fffecd');gold.addColorStop(.39,'#ffd557');
      gold.addColorStop(.72,'#f69f1d');gold.addColorStop(1,'#a83b25');
      ellipse(0,-.68*rad,rad,rad*raised,0,gold);
      for(let k=0;k<11;k++) {
        const a=seed+k*2.4, l=rad*sqrt(k/11);
        ellipse(l*cos(a),-.8*rad+l*sin(a)*raised,rad*.123,rad*.116,0,k%2?'#fff693':'#ffbf46');
      }
    }
    g.restore();
  }
  function root(p) {
    const {x,y,r,len,lean,seed}=p;
    const r0=randomSource(floor(seed*1200));
    shadow(x+len*.25,y+len*.04,len*.88,r*.43,.15);
    shadow(x,y,r*.93,r*.215,-.15);
    for(let k=0;k<9;k++) {
      const a=(r0()-.5)*2.63;
      const l=len*(.14+.29*r0())*(1+.25*abs(a));
      const wide=r*(.06+.26*r0()**2);
      leaf(x+r*(r0()-.5)*.37,y+r*r0()*.037,l,lean*.25+a,wide,k%3>0);
    }
    // Short sunlit grasses break up the outline at the foot of each stem.
    for(let k=0;k<78;k++) {
      const px=x+r*(r0()-.5)*2.24, py=y+r*r0()*.24;
      const l=r*(.07+.33*r0()**2);
      const bend=(r0()-.4)*l*1.3;
      g.fillStyle=['#b4cd34aa','#7ea11dcc','#e3eb69ac','#466516ae','#bed137b4'][k%5];
      g.beginPath();g.moveTo(px,py);
      g.quadraticCurveTo(px+bend*.48,py-l*.74,px+bend,py-l);
      g.lineTo(px+l*.14,py);g.fill();
    }
  }

  // Keep each flower attached to its own ridge when the scene is resized.
  function* flowers() {
    stalks.length=0;
    const rng=randomSource(7315);
    const order=[leftHill,rightHill,crest,leftBank,rightBank];
    function* group(line,specs) {
      for(const [f,d,r,len,lean,tilt,form,type,variant] of specs) {
        yield;
        const x=f*w,y=line(f)*h+d*unit;
        stalks.push({x,y,form,layer:order.indexOf(line),r:r*unit,len:len*unit,lean,tilt,
          seed:rng()*TAU,tile:makeBlossom(type,form,variant)});
      }
    }
    // Position, depth below crest, radius, stem length, stem and flower
    // angles, petal shape, dye and opening.
    yield* group(leftHill,[
      [.053,13,15,38,-.19,-.19,'star',6,1],
      [.073,11,20,51,.15,.21,'lotus',7,1],
      [.102,8,12,24,.36,.18,'star',8,2],
      [.165,7,12,29,.18,.10,'lotus',10,0]
    ]);
    yield* group(rightHill,[
      [.643,16,15,32,-.34,-.47,'star',8,1],
      [.668,15,20,45,-.18,-.24,'lotus',7,1],
      [.681,10,16,42,.23,.22,'star',6,1],
      [.705,27,11,31,.08,-.42,'star',8,2],
      [.730,17,17,47,-.38,-.31,'star',4,2],
      [.751,16,36,67,-.15,-.13,'lily',8,1],
      [.771,15,15,42,.52,.57,'bud',7,0],
      [.919,32,18,49,-.12,-.16,'poppy',10,1],
      [.937,27,11,32,.43,.45,'lily',8,2],
      [.72,98,15,40,.21,.35,'lotus',10,1],
      [.879,75,13,38,.32,.36,'lily',9,2],
      [.962,86,21,61,-.27,-.32,'star',6,2]
    ]);
    yield* group(crest,[
      [.08,58,19,49,.16,.17,'star',7,2],
      [.177,32,21,49,-.27,-.24,'lily',8,2],
      [.19,23,14,30,.27,.36,'poppy',10,1],
      [.274,26,16,48,-.35,-.46,'star',4,2],
      [.305,25,34,76,-.17,-.23,'poppy',10,1],
      [.32,27,17,46,.29,.31,'lotus',7,1],
      [.42,51,14,41,.28,.16,'star',7,2],
      [.476,28,25,53,.22,.21,'lily',9,1],
      [.511,20,15,32,.31,.38,'star',8,2],
      [.577,45,17,40,.16,.12,'lotus',7,1],
      [.603,40,16,41,.13,.17,'star',6,2],
      [.24,132,23,51,-.14,-.19,'lily',7,2],
      [.364,153,19,40,-.32,-.44,'star',8,2],
      [.40,140,16,45,.32,.46,'bud',7,0],
      [.574,135,26,67,-.28,-.34,'lotus',10,2],
      [.608,124,15,40,.32,.34,'star',8,2]
    ]);
    yield* group(leftBank,[
      [.028,70,40,76,.14,.11,'lotus',7,2],
      [.063,59,17,43,.28,.17,'star',8,1],
      [.127,42,27,71,-.25,-.28,'lily',6,1]
    ]);
    yield* group(rightBank,[
      [.879,97,39,79,-.24,-.21,'lily',6,2],
      [.902,86,23,50,.15,.22,'star',8,2],
      [.949,86,34,87,-.41,-.25,'bell',9,1],
      [.933,103,21,64,-.53,-.55,'bell',1,1],
      [.991,60,43,85,-.32,-.34,'lotus',7,1],
      [.938,152,22,69,-.12,-.12,'poppy',10,1]
    ]);
    stalks.sort((a,b)=>a.y-b.y);
    for(const p of stalks) {
      root(p);
      yield;
    }
  }

  // Lens defocus is applied to the nearest procedural plants only.
  function foreground() {
    const layer=document.createElement('canvas');
    const defocusScale=min(scale,.75);
    layer.width=Math.ceil(w*defocusScale);
    layer.height=Math.ceil(h*.48*defocusScale);
    g=layer.getContext('2d');
    g.scale(defocusScale,defocusScale);
    g.translate(0,-.59*h);
    haze(.52*w,1.13*h,w,.35*h,'#071f26f5');
    for(let i=0;i<w*1.7;i++) {
      const x=rand()*w, y=h*(.96+rand()*.27);
      const len=62+rand()**2*131;
      ellipse(x,y,len*(.024+rand()*.048),len*.7,rand()*1.82-.91,moss(rand()**3*.75));
    }
    for(let i=0;i<w/33;i++) {
      const x=rand()*w, y=(1.07+rand()*.24)*h;
      const len=rand()*211+103;
      plant({x,y,len,lean:rand()-.5,r:rand()**2*20+7,tilt:rand()-.5,aspect:rand()*.46+.21,
        tone:rand()<.8 ? 0:3,light:rand()*.44,seed:rand()*TAU},0);
    }
    for(const [f,height,r,tilt] of [[.047,.83,37,-.3],[.164,.758,65,.28],[.34,.913,49,.42],
          [.525,.975,32,-.25],[.67,.885,24,-.23],[.752,.832,42,-.16],[.928,.946,67,-.37]]) {
      const size=portrait ? .58 : 1;
      const x=f*w, y=h*height+(portrait ? 65:0);
      const z=r*size*1.23;
      const length=h*1.15-y;
      plant({x:x-tilt*length,y:y+length,len:length,lean:tilt,r:z,tilt,aspect:.42,
        tone:f===.525 ? 2:0,light:.36,seed:5*f},0);
      haze(x,y,z*1.6,z,'#ff847457',tilt);
    }
    near.width=layer.width;
    near.height=Math.ceil(.48*h*defocusScale);
    g=near.getContext('2d',{willReadFrequently:true});
    g.save();
    g.scale(defocusScale,defocusScale);
    g.translate(0,-h*.52);
    g.filter='blur('+Math.round((portrait ? 7.1 : 9.6)*defocusScale)+'px)';
    g.drawImage(layer,-15,h*.59,w+30,h*.48);
    g.filter='none';
    haze(.46*w,h*1.21,w*.74,h*.38,'#041427d2');
    g.restore();
    g=base;
  }

  // All distances here use the same 900-unit view height as the meadow.
  // React to the pointer locally, with a little lag as it brushes past.
  let brush=null, radius;
  function part(x,y,reach=radius) {
    if(!brush) return 0;
    const dx=(x-brush.x)/reach, dy=(y-brush.y)/reach;
    const falloff=1-dx*dx-dy*dy;
    if(falloff<=0) return 0;
    return brush.strength*dx/sqrt(dx*dx+.012)*falloff*falloff;
  }
  function flowerForce(p) {
    if(!brush) return 0;
    const x=p.x+p.len*sin(p.lean), y=p.y-p.len*cos(p.lean);
    const reach=radius+p.r*.8;
    // A flower directly under the pointer bends to the side it already leans.
    const side=p.lean<0 ? -1 : 1;
    const top=part(x+side*p.r*.4,y,reach);
    const stem=part(mix(p.x,x,.45),mix(p.y,y,.45),reach);
    return .39*top+.14*stem;
  }
  // Cache only the lower part of the scene. The hills and the out-of-focus
  // foreground live at different resolutions and bend by different amounts.
  let grass, foregroundGrass;
  function fieldLayer(ctx,start,span,reach) {
    const {width,height}=ctx.canvas;
    const sx=width/w,sy=height/span;
    const y0=max(0,floor((.4*h-start)*sy));
    const source=ctx.getImageData(0,y0,width,height-y0);
    const sizeX=Math.ceil((reach+3)*sx),sizeY=Math.ceil((reach+3)*sy);
    const patch=ctx.createImageData(sizeX*2,sizeY*2);
    return {ctx,source,patch,sx,sy,y0,start,reach,sizeX,sizeY,last:null};
  }

  // Sample the light between the bending tufts. The pull is strongest to
  // either side of the pointer and falls to zero at the edge of the brush.
  function bendField(layer) {
    const {ctx,source,patch,sx,sy,y0,start,reach,sizeX,sizeY,last}=layer;
    if(last) {
      ctx.putImageData(source,0,y0,last.x,last.y-y0,patch.width,patch.height);
      layer.last=null;
    }
    if(!brush || brush.y+reach<start+y0/sy) return;
    const cx=brush.x*sx,cy=(brush.y-start)*sy;
    const x0=Math.round(cx)-sizeX, top=Math.round(cy)-sizeY;
    const {width,height,data}=source;
    const left=max(0,-x0),right=min(patch.width,width-x0);
    const lo=max(0,y0-top),hi=min(patch.height,height+y0-top);
    const rx=reach*sx,ry=reach*sy;
    const front=layer===foregroundGrass;
    const spread=(front ? .17 : .14)*rx*brush.strength;
    const sink=(front ? .065 : .042)*ry*brush.strength;
    for(let v=lo;v<hi;v++) {
      const y=top+v-y0, dy=(top+v-cy)/ry;
      for(let u=left;u<right;u++) {
        const x=x0+u,dx=(x-cx)/rx;
        const weight=max(0,1-dx*dx-dy*dy)**2;
        const k=(v*patch.width+u)*4;
        if(weight===0) {
          const p=(y*width+x)*4;
          for(let c=0;c<4;c++) patch.data[k+c]=data[p+c];
          continue;
        }
        const px=max(0,min(width-1,x-spread*weight*dx/sqrt(dx*dx+.053)));
        const py=max(0,min(height-1,y-sink*weight));
        const a=min(width-2,floor(px)),b=min(height-2,floor(py));
        const i=(b*width+a)*4,j=i+width*4;
        for(let c=0;c<4;c++) {
          const above=mix(data[i+c],data[i+c+4],px-a);
          const below=mix(data[j+c],data[j+c+4],px-a);
          patch.data[k+c]=mix(above,below,py-b);
        }
      }
    }
    ctx.putImageData(patch,x0,top,left,lo,right-left,hi-lo);
    layer.last={x:x0,y:top};
  }

  function paintPatch() {
    const spots=[foregroundGrass.last,grass.last];
    bendField(foregroundGrass);
    bendField(grass);
    if(grass.last) drawTips();
    for(const [layer,copy,old] of [[foregroundGrass,nearView,spots[0]],[grass,view,spots[1]]]) {
      refreshPart(layer,copy,old);
      refreshPart(layer,copy,layer.last);
    }
  }
  function drawTips() {
    const {x,y}=grass.last;
    const {width,height}=grass.patch;
    g=base;
    g.save();
    g.resetTransform();
    g.beginPath();g.rect(x,y,width,height);g.clip();
    g.scale(scale,scale);
    tallGrass(x/scale,y/scale,(x+width)/scale,(y+height)/scale);
    g.restore();
  }

  function respond(pointer,dt,still) {
    const over=pointer && pointer.y>.31 && pointer.y<=1 && pointer.x>=0 && pointer.x<=1;
    const x=over ? pointer.x*w : 0, y=over ? pointer.y*h : 0;
    if(over && !brush) brush={x,y,strength:0};
    if(brush) {
      const goal=over ? 1 : 0;
      const targetX=over ? x : brush.x, targetY=over ? y : brush.y;
      const follow=still ? 1 : 1-exp(-30*dt);
      const changed=targetX!==brush.x || targetY!==brush.y || brush.strength!==goal;
      brush.x=mix(brush.x,targetX,follow);
      brush.y=mix(brush.y,targetY,follow);
      brush.strength=still ? goal : mix(brush.strength,goal,1-exp(-(over ? 24 : 12)*dt));
      if(abs(targetX-brush.x)<.4) brush.x=targetX;
      if(abs(targetY-brush.y)<.4) brush.y=targetY;
      if(abs(goal-brush.strength)<.01) brush.strength=goal;
      if(!over && !brush.strength) brush=null;
      if(changed) paintPatch();
    }
    // A flexible stem takes a little longer to spring back than a blade.
    const steps=max(1,Math.ceil(dt*90)),step=dt/steps;
    for(const group of [plants,stalks]) for(const p of group) {
      const target=flowerForce(p);
      if(still) {
        p.bend=target;
        p.velocity=0;
        continue;
      }
      const speed=19+3*sin(p.seed);
      for(let i=0;i<steps;i++) {
        p.velocity+=((target-p.bend)*speed*speed-1.25*speed*p.velocity)*step;
        p.bend+=p.velocity*step;
      }
    }
  }

  function* sheet(paint) {
    const c=document.createElement('canvas');
    c.width=hill.width;
    c.height=hill.height;
    g=c.getContext('2d');
    g.setTransform(scale,0,0,scale,0,0);
    yield* paint();
    g=base;
    return c;
  }
  // Give every sheet the finished light, shadows and roots wherever it is the
  // topmost one. What lies hidden under a nearer ridge keeps its plain grass.
  function split(sheets) {
    const mask=document.createElement('canvas');
    mask.width=hill.width;
    mask.height=hill.height;
    const m=mask.getContext('2d');
    sheets.forEach((c,i)=>{
      m.globalCompositeOperation='copy';
      m.drawImage(c,0,0);
      m.globalCompositeOperation='destination-out';
      for(let j=i+1;j<sheets.length;j++) m.drawImage(sheets[j],0,0);
      m.globalCompositeOperation='source-in';
      m.drawImage(hill,0,0);
      const k=c.getContext('2d');
      k.resetTransform();
      k.drawImage(mask,0,0);
    });
    // The long middle ridge parts into three mounds that overlap at the foot.
    const [farLeft,farRight,middle,nearLeft,nearRight]=sheets;
    pieces=[[farLeft,0],[farRight,1],[mound(middle,.28,.64),2],[mound(middle,-1,.30),5],
      [mound(middle,.62,2),6],[nearLeft,3],[nearRight,4]];
  }
  // Cut a hill between two points of the crest, with grass along its flanks.
  function mound(source,from,to) {
    const c=document.createElement('canvas');
    c.width=source.width;
    c.height=source.height;
    const k=c.getContext('2d'),rng=randomSource(floor(911+from*100));
    k.scale(scale,scale);
    const flank=(at,side,y)=>(at+side*.27*max(0,min(1,(y/h-.63)/.37))**.75)*w;
    k.beginPath();
    k.moveTo(flank(from,-1,0),0);
    for(let y=0;y<=h;y+=12) k.lineTo(flank(from,-1,y),y);
    for(let y=h;y>=0;y-=12) k.lineTo(flank(to,1,y),y);
    k.fill();
    for(const [at,side] of [[from,-1],[to,1]]) {
      if(at<0 || at>1) continue;
      for(let y=.60*h;y<h+20;y+=.55) {
        const x=flank(at,side,y)-side*rng()*7,q=7+rng()**2*24*(.5+y/h),lean=side*q*(rng()*.9-.12);
        k.beginPath();
        k.moveTo(x-1.8,y+3);
        k.quadraticCurveTo(x+lean*.3,y-q*.7,x+lean,y-q);
        k.quadraticCurveTo(x+lean*.4+1.5,y-q*.6,x+2.2,y+3);
        k.fill();
      }
    }
    k.globalCompositeOperation='source-in';
    k.resetTransform();
    k.drawImage(source,0,0);
    return c;
  }
  let pieces=[];
  // Which mound of the middle ridge does a plant stand on?
  const part3=p=>p.x<.29*w ? 5 : p.x>.63*w ? 6 : 2;
  // Move a context the way the given ridge has moved. False: it has left.
  function carry(ctx,layer,width,height) {
    const s=journey.shift(layer);
    if(!s) return true;
    if(s.gone) return false;
    ctx.translate((s.x+s.pivot)*width,(s.y+1)*height);
    ctx.rotate(s.tilt);
    ctx.translate(-s.pivot*width,-height);
    return true;
  }
  function drawLand(ctx,width,height) {
    if(journey.resting) {
      ctx.drawImage(view || hill,0,0,width,height);
      return;
    }
    pieces.forEach(([c,layer])=>{
      ctx.save();
      if(carry(ctx,layer,width,height)) ctx.drawImage(c,0,0,width,height);
      ctx.restore();
    });
  }

  function* steps(width,height,vertical) {
    hill.width=width;
    hill.height=height;
    portrait=vertical;
    h=900;
    w=width/height*h;
    unit=min(1,w/875);
    scale=height/h;
    g=base;
    g.setTransform(scale,0,0,scale,0,0);
    tips.length=0;
    brush=null;
    radius=portrait ? 63 : 87;
    rand=randomSource(820);
    // Each ridge is drawn on a sheet of its own, so that it can leave alone.
    const sheets=[
      yield* sheet(()=>grassland(leftHill,0,.29,132,.61)),
      yield* sheet(()=>grassland(rightHill,.46,1,227,.70)),
      yield* sheet(function*() {
        rand=randomSource(3971);
        yield* grassland(crest,0,1,440,1);
        wildflowers();
      }),
      yield* sheet(()=>grassland(leftBank,0,.26,303,1.14)),
      yield* sheet(()=>grassland(rightBank,.62,1,337,1.14))
    ];
    g.save();
    g.resetTransform();
    for(const c of sheets) g.drawImage(c,0,0);
    g.restore();
    grassLight();
    yield* flowers();
    for(const group of [plants,stalks]) for(const p of group) p.bend=p.velocity=0;
    yield;
    split(sheets);
    yield;
    grass=fieldLayer(g,0,h,radius);
    yield;
    foreground();
    yield;
    foregroundGrass=fieldLayer(near.getContext('2d',{willReadFrequently:true}),.52*h,.48*h,radius*1.3);
    view=mirror(hill);
    nearView=mirror(near);
  }
  function build(...size) {
    for(const _ of steps(...size));
  }
  // Both grass canvases are read back when they bend, so they live in main
  // memory. The scene is painted from copies that can stay on the GPU.
  let view=null,nearView=null;
  function mirror(source) {
    const c=document.createElement('canvas');
    c.width=source.width;
    c.height=source.height;
    c.getContext('2d').drawImage(source,0,0);
    return c;
  }
  function refreshPart(layer,copy,spot) {
    if(!spot || !copy) return;
    const {width,height}=layer.patch;
    copy.getContext('2d').putImageData(layer.ctx.getImageData(spot.x,spot.y,width,height),spot.x,spot.y);
  }
  function sway(ctx,t,impulses) {
    g=ctx;
    g.save();
    g.scale(g.canvas.width/w,g.canvas.height/h);
    for(const p of plants) {
      const drift=.122*sin(t*2+p.x*.018)+.061*sin(t*4+p.seed+.013*p.x);
      const kick=impulses(p.x/w,p.y/h);
      g.save();
      if(carry(g,part3(p),w,h)) plant(p,drift+kick+p.bend);
      g.restore();
    }
    for(const p of stalks) {
      const wind=.046*sin(2*t+p.x*.015)+.028*sin(4*t+p.seed);
      const gust=impulses(p.x/w,p.y/h);
      g.save();
      if(carry(g,p.layer===2 ? part3(p) : p.layer,w,h)) bloom(p,wind+.58*gust+p.bend);
      g.restore();
    }
    g.restore();
    g=base;
  }
  return {build, steps, sway, respond, drawLand, foreground:()=>nearView || near};
}
