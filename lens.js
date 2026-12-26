'use strict';

// Looks at the whole garden through a fisheye lens lying on the sea bed.
// All layers are flattened into one picture, then a shader bends it and adds
// moving water, caustic light, sun shafts and the growing chrome branches.
// Without WebGL (or on a device that cannot keep up) the flat picture itself
// is shown, with the same scroll story but without the bend.
const lensLook={
  bend:.204, zoom:.997, titleSize:.725, titleY:-.034,
  swell:1.07, swellSize:1.42, swellSpeed:1.2,
  net:.95, netSize:1, netSpeed:1, air:3.06,
  shafts:.78, shaftSpeed:3.77, shaftX:-2, shaftWidth:1.31,
  tint:1.01, water:'#80dbf2', rim:.55, split:1.415, light:1.02, colour:1
};

function createLens(scene,garden) {
  const {min,max,round,sqrt}=Math;
  const look=lensLook;
  const find=name=>scene.querySelector(name);
  let w=0,h=0,scale=1,quality=1;
  const canvas=document.createElement('canvas');
  canvas.className='lens';
  canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false});
  const flat=document.createElement('canvas');
  const g=flat.getContext('2d',{alpha:false});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  flat.className='lens';
  flat.setAttribute('aria-hidden','true');

  const vertex='attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x,-p.y);gl_Position=vec4(p,0,1);}';
  const shared=`
    precision highp float;
    varying vec2 q;
    uniform sampler2D garden,branches,times,swimmers,nearest;
    uniform float passing;
    uniform float grow,land;
    uniform float aspect,waveTime,netTime,shaftTime;
    uniform float bend,zoom,swell,swellSize,net,netSize,air,shafts,shaftX,shaftWidth,tint,rim,split,light,colour;
    uniform vec3 water;
    vec2 curve(vec2 p){return p*(1.-bend+bend*.5*dot(p,p))*zoom;}
    // Slow swell, with a finer shiver on top of it.
    vec2 swim(vec2 p){
      float t=waveTime;
      vec2 z=p*swellSize;
      vec2 wave=vec2(sin(z.y*5.2+t*.9)+.5*sin(z.y*11.+z.x*4.-t*1.4),
                     cos(z.x*4.6-t*.8)+.5*cos(z.x*9.-z.y*5.+t*1.2));
      return curve(p)+wave*.0036*swell;
    }
`;
  // The light of the water has no fine detail. It is worked out in a picture a
  // third as wide and as high, which costs a ninth of the time.
  const lightSource=shared+`    // Light gathered into a net by the waves on the surface.
    float caustic(vec2 uv,float t){
      vec2 p=mod(uv*6.28318,6.28318)-250.,i=p;
      float c=1.;
      for(int n=0;n<4;n++){
        float s=t*(1.-3.5/float(n+1));
        i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));
        c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005)));
      }
      c=1.17-pow(c/4.,1.4);
      return pow(abs(c),8.);
    }
    void main(){
      vec2 p=q,s=swim(p);
      float far=1./(.42+max(0.,s.y)*1.15);
      vec2 floorAt=vec2(s.x*aspect*far*.62,far*1.7);
      float web=land>0. ? caustic(floorAt*.8/netSize,netTime*.42+20.) : 0.;
      float haze=caustic(vec2(s.x*aspect,s.y)*.36/netSize+.2,netTime*.30+7.);
      // Sun shafts fan out from a point above the frame.
      vec2 d=vec2(p.x*aspect-shaftX,p.y+1.75);
      float a=d.x/d.y/shaftWidth;
      float shaft=.5+.5*sin(a*13.+shaftTime*.23+1.2*sin(a*5.-shaftTime*.17));
      shaft*=.55+.45*sin(a*29.-shaftTime*.31);
      gl_FragColor=vec4(web*.5,haze*.5,max(0.,shaft)*smoothstep(1.15,-1.,p.y),1);
    }`;
  const fragment=shared+`    uniform sampler2D glow;
    vec3 look(vec2 p){return texture2D(garden,p*.5+.5).rgb;}
    // Chrome appears where the growth front has already passed.
    vec4 branch(vec2 p){
      vec2 at=p*.5+.5;
      return texture2D(branches,at)*smoothstep(0.,.022,grow*1.03-texture2D(times,at).r);
    }
    void main(){
      vec2 p=q,s=swim(p);
      // Second pass: nothing but the flowers that swim in front of the text.
      float mine=1.;
      if(passing>.5) {
        mine=texture2D(nearest,s*.5+.5).a;
        if(mine<.01) {gl_FragColor=vec4(0);return;}
      }
      float r2=dot(p,p)*.5;
      // Colours separate towards the rim of the glass.
      vec2 fringe=p*r2*.01*split;
      vec3 c=vec3(look(s-fringe).r,look(s).g,look(s+fringe).b);

      float ground=smoothstep(.02,.40,s.y)*land;
      float depth=.5+.5*s.y;
      vec3 rays=texture2D(glow,vec2(p.x,-p.y)*.5+.5).rgb;
      float web=rays.x*2.,haze=rays.y*2.,shaft=rays.z;
      float luma=dot(c,vec3(.3,.59,.11));
      vec3 plain=c;
      c+=net*web*ground*(.10+.62*luma)*vec3(.92,1.,.80);
      c+=air*haze*(1.-ground)*.10*vec3(.85,1.,1.);

      // Water absorbs red first: the rim and the deep turn to teal.
      float murk=clamp((.16+.62*r2*r2+.14*depth)*tint,0.,1.);
      // White lettering and polished chrome keep their own colour.
      murk*=1.-.75*smoothstep(.80,.98,min(c.r,min(c.g,c.b)));
      c=mix(c,c*water+.14*water*water,murk);

      c+=shafts*shaft*.17*vec3(.86,1.,.98);

      // Light in the open water may glow, but never as white as the lettering.
      vec3 soft=.76+.13*(1.-exp(-max(c-.76,0.)/.13));
      vec3 held=mix(c,soft,step(.76,c));
      float ink=smoothstep(.86,.97,min(plain.r,min(plain.g,plain.b)));
      c=mix(c,held*vec3(.97,.97,1.05),(1.-ground)*(1.-ink));

      c*=1.-rim*smoothstep(.45,1.05,r2);
      c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,colour)*light;
      if(grow>0.) {
        vec3 bare=c;
        vec4 metal=branch(s);
        metal.r=mix(metal.r,branch(s-fringe).r,.8);
        metal.b=mix(metal.b,branch(s+fringe).b,.8);
        c*=1.-.26*branch(s+vec2(-.006,-.012)).a;
        float gleam=.80+.30*shaft+.22*haze;
        metal.rgb*=mix(vec3(1),vec3(.80,.93,1.04),.35+.4*r2)*gleam*(1.-.35*rim*smoothstep(.6,1.05,r2));
        // Keep the menu and the barcode readable on top of the metal.
        metal.rgb*=1.-.52*smoothstep(.74,.92,abs(p.y));
        c=c*(1.-metal.a)+metal.rgb;
        // The flowers swim in front of the branches.
        c=mix(c,bare,texture2D(swimmers,s*.5+.5).a);
      }
      gl_FragColor=vec4(c*mine,mine);
    }`;
  const numbers=Object.keys(look).filter(k=>!['titleSize','titleY','water','swellSpeed','netSpeed','shaftSpeed'].includes(k));
  const clock={waveTime:12,netTime:12,shaftTime:12};
  let before=0;

  // The branches come in two drawings, for wide and for tall windows.
  let branches=null,wanted='';
  function fetchBranches() {
    const name=w/h<1 ? 'branches-tall' : 'branches-wide';
    if(name===wanted) return;
    wanted=name;
    const load=src=>new Promise((done,fail)=>{
      const img=new Image();
      img.onload=()=>done(img);
      img.onerror=fail;
      img.src=src;
    });
    Promise.all([load(name+'.webp'),load(name+'-map.webp')]).then(([metal,times])=>{
      if(name!==wanted) return;
      branches={metal,times};
      plant();
      if(reduced.matches) lens.render();
    },()=>{wanted='';});
  }
  function plant() {
    if(!branches || !gl) return;
    [branches.metal,branches.times].forEach((img,i)=>{
      gl.activeTexture(gl.TEXTURE1+i);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,i===0);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.activeTexture(gl.TEXTURE0);
  }
  // Where the flowers are, at a third of the size: only their coverage is needed.
  const over=document.createElement('canvas'),overlay=over.getContext('2d');
  function markSwimmers() {
    over.width=max(1,round(flat.width/3));
    over.height=max(1,round(flat.height/3));
    for(const name of ['.distant','.blooms']) overlay.drawImage(find(name),0,0,over.width,over.height);
    gl.activeTexture(gl.TEXTURE3);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,over);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.activeTexture(gl.TEXTURE0);
  }
  // Some flowers pass in front of the text. The nearer half of them is painted
  // once more on a clear canvas that lies above it.
  const ahead=document.createElement('canvas'),front=ahead.getContext('2d');
  ahead.className='passing';
  ahead.setAttribute('aria-hidden','true');
  find('.story').append(ahead);
  const cut=document.createElement('canvas'),cutter=cut.getContext('2d');
  let passed=false;
  function passBy() {
    if(!journey.reading) {
      if(passed) ahead.width=ahead.height=1;
      passed=false;
      return;
    }
    passed=true;
    const {width,height}=lens.active ? canvas : flat;
    if(ahead.width!==width || ahead.height!==height) Object.assign(ahead,{width,height});
    else front.clearRect(0,0,width,height);
    if(!lens.active) {
      front.drawImage(find('.blooms'),0,0,width,height);
      return;
    }
    const w2=round(flat.width/2),h2=round(flat.height/2);
    if(cut.width!==w2 || cut.height!==h2) Object.assign(cut,{width:w2,height:h2});
    else cutter.clearRect(0,0,w2,h2);
    cutter.drawImage(find('.blooms'),0,0,w2,h2);
    gl.activeTexture(gl.TEXTURE5);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cut);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.activeTexture(gl.TEXTURE0);
    pour(bend,1);
    front.drawImage(canvas,0,0);
  }
  // The same growth without a shader: a small mask, refreshed as it changes.
  let mask=null,grown=null;
  function growFlat() {
    if(!branches || journey.grow<=0) return;
    if(!mask || mask.img!==branches.times) {
      const c=document.createElement('canvas');
      c.width=branches.times.width>>1;
      c.height=branches.times.height>>1;
      const k=c.getContext('2d',{willReadFrequently:true});
      k.drawImage(branches.times,0,0,c.width,c.height);
      const data=k.getImageData(0,0,c.width,c.height);
      const cut=document.createElement('canvas');
      cut.width=branches.metal.width;
      cut.height=branches.metal.height;
      mask={img:branches.times,c,k,data,times:data.data.filter((v,i)=>i%4===0),cut};
      grown=null;
    }
    if(grown!==journey.grow) {
      grown=journey.grow;
      const front=grown*263;
      for(let i=0;i<mask.times.length;i++) mask.data.data[i*4+3]=max(0,min(255,(front-mask.times[i])*46));
      mask.k.putImageData(mask.data,0,0);
      const k=mask.cut.getContext('2d');
      k.globalCompositeOperation='copy';
      k.drawImage(branches.metal,0,0);
      k.globalCompositeOperation='destination-in';
      k.drawImage(mask.c,0,0,mask.cut.width,mask.cut.height);
      // Keep the menu and the barcode readable on top of the metal.
      const H=mask.cut.height,dim=k.createLinearGradient(0,0,0,H);
      for(const [at,alpha] of [[0,.6],[.05,.6],[.14,0],[.86,0],[.95,.6],[1,.6]]) dim.addColorStop(at,'rgba(12,18,58,'+alpha+')');
      k.globalCompositeOperation='source-atop';
      k.fillStyle=dim;
      k.fillRect(0,0,mask.cut.width,H);
    }
    g.drawImage(mask.cut,0,0,w,h);
  }
  let bend=null,light=null,glow=null;
  function compile(source) {
    const program=gl.createProgram();
    for(const [kind,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,text);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
    }
    gl.bindAttribLocation(program,0,'p');
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
    const at={};
    for(const name of [...numbers,...Object.keys(clock),'aspect','water','grow','land','passing']) at[name]=gl.getUniformLocation(program,name);
    return {program,at};
  }
  function setup() {
    bend=compile(fragment);
    light=compile(lightSource);
    if(!bend || !light) return false;
    gl.useProgram(bend.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    ['garden','branches','times','swimmers','glow','nearest'].forEach((name,unit)=>{
      const texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(gl.getUniformLocation(bend.program,name),unit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D,name,value);
      if(name==='glow') glow={texture,buffer:gl.createFramebuffer(),width:0,height:0};
    });
    plant();
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  function pour({program,at},passing=0) {
    gl.useProgram(program);
    gl.uniform1f(at.passing,passing);
    for(const name in clock) gl.uniform1f(at[name],clock[name]);
    for(const name of numbers) gl.uniform1f(at[name],look[name]);
    gl.uniform1f(at.aspect,w/h);
    gl.uniform1f(at.grow,journey.grow);
    gl.uniform1f(at.land,journey.land);
    gl.uniform3fv(at.water,look.water.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255));
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function shine() {
    const width=round(canvas.width/3),height=round(canvas.height/3);
    if(glow.width!==width || glow.height!==height) {
      Object.assign(glow,{width,height});
      gl.activeTexture(gl.TEXTURE4);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,glow.buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,glow.texture,0);
    }
    // A texture may not be read while it is being drawn.
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,glow.buffer);
    gl.viewport(0,0,width,height);
    pour(light);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,glow.texture);
    gl.activeTexture(gl.TEXTURE0);
  }
  const bent=!!gl && setup();
  scene.querySelector('header').before(bent ? canvas : flat);

  // Layers that never change are drawn once per size.
  let sky,shade,still=[];
  function layer(x,y,width,height,paint) {
    const c=document.createElement('canvas');
    c.width=max(1,Math.ceil(width*scale));
    c.height=max(1,Math.ceil(height*scale));
    const k=c.getContext('2d');
    k.scale(scale,scale);
    k.translate(-x,-y);
    paint(k);
    return {c,x,y,width:c.width/scale,height:c.height/scale};
  }
  // Position inside the scene, without the parallax offset.
  function box(el) {
    const a=el.getBoundingClientRect(),b=scene.getBoundingClientRect();
    const [dx,dy]=el.closest('[data-depth]')?.parallax || [0,0];
    return {x:a.left-b.left-dx,y:a.top-b.top-dy,width:a.width,height:a.height};
  }
  function lettering(el,fade) {
    const span=el.firstElementChild,b=box(span),css=getComputedStyle(span);
    const size=parseFloat(css.fontSize),pad=size*.5;
    const image=layer(b.x-pad,b.y-pad,b.width+2*pad,b.height+2*pad,k=>{
      k.font=css.fontStyle+' 400 '+size+'px '+css.fontFamily;
      if('letterSpacing' in k && css.letterSpacing!=='normal') k.letterSpacing=css.letterSpacing;
      k.fillStyle=k.strokeStyle='#fff';
      const m=k.measureText(span.textContent);
      const up=m.fontBoundingBoxAscent ?? size*.95,down=m.fontBoundingBoxDescent ?? size*.3;
      const range=document.createRange();
      range.selectNodeContents(span);
      const x=b.x+range.getBoundingClientRect().left-span.getBoundingClientRect().left;
      const y=b.y+parseFloat(css.paddingTop)+(parseFloat(css.lineHeight)-up-down)/2+up;
      k.fillText(span.textContent,x,y);
      if(!fade) return;
      k.lineWidth=size*.007;
      k.strokeText(span.textContent,x,y);
      const ramp=k.createLinearGradient(0,b.y,0,b.y+b.height);
      ramp.addColorStop(.38,'#000');
      ramp.addColorStop(.70,'#0000');
      k.globalCompositeOperation='destination-in';
      k.fillStyle=ramp;
      k.fillRect(b.x-pad,b.y-pad,b.width+2*pad,b.height+2*pad);
    });
    return {...image,el};
  }
  function sculpture(el,insetX,insetY,dx,dy,blur,color) {
    if(!el.complete || !el.naturalWidth) return null;
    // The lens crops the sides, so pull the sculptures in from the edge.
    const b=box(el),pad=blur*2+12;
    b.x+=insetX*w;
    b.y+=insetY*h;
    return {...layer(b.x-pad,b.y-pad,b.width+2*pad,b.height+2*pad,k=>{
      k.shadowColor=color;
      k.shadowBlur=blur*2*scale;
      k.shadowOffsetX=dx*scale;
      k.shadowOffsetY=dy*scale;
      k.imageSmoothingQuality='high';
      k.drawImage(el,b.x,b.y,b.width,b.height);
    }),el};
  }
  function prepare() {
    if(!w) return;
    sky=layer(0,0,w,h,k=>{
      const ramp=k.createLinearGradient(0,0,0,h);
      for(const [at,color] of [[0,'#7fa3d8'],[.18,'#a5b2e2'],[.38,'#cfb8e4'],[.64,'#e6a7d1'],[.88,'#e986b8']])
        ramp.addColorStop(at,color);
      k.fillStyle=ramp;
      k.fillRect(0,0,w,h);
      k.fillStyle='#fff';
      const star=[50,0,58,32,66,41,100,50,66,58,58,67,50,100,42,67,33,58,0,50,33,41,42,32];
      for(const el of scene.querySelectorAll('.stars i')) {
        const b=box(el);
        k.beginPath();
        for(let i=0;i<star.length;i+=2) k.lineTo(b.x+b.width*star[i]/100,b.y+b.height*star[i+1]/100);
        k.fill();
      }
    });
    shade=g.createLinearGradient(0,0,0,h);
    for(const [at,color] of [[.66,'#0c162900'],[.88,'#0c162970'],[1,'#0c1629a6']]) shade.addColorStop(at,color);
    still=[lettering(find('.caps'),false),lettering(find('.script'),true),
      sculpture(find('.thorn'),.012,0,8,12,11,'#0b132a80'),sculpture(find('.wire'),-.015,.012,-4,10,8,'#6d3f7c4d')];
  }
  function resize() {
    w=scene.clientWidth;
    h=scene.clientHeight;
    if(!w || !h) return;
    // The centre is magnified, so one-to-one pixels would look soft there.
    scale=min(max(1.25,devicePixelRatio),2,sqrt(2600000/(w*h)))*quality;
    flat.width=round(w*scale);
    flat.height=round(h*scale);
    const crisp=min(max(1,devicePixelRatio),2,sqrt(2600000/(w*h)))*quality;
    canvas.width=round(w*crisp);
    canvas.height=round(h*crisp);
    prepare();
    fetchBranches();
  }
  // The lens enlarges the middle; k shrinks the lettering to fit again.
  function put(item,k=1,shift=0) {
    if(!item) return;
    const [dx,dy]=item.el.parallax || [0,0];
    const x=w*.5+(item.x-w*.5)*k,y=h*(.42+shift)+(item.y-h*.42)*k;
    g.drawImage(item.c,x+dx,y+dy,item.width*k,item.height*k);
  }
  // Both lines of the headline dissolve in place, see melt.js.
  const melters=[0,1].map(()=>{
    const c=document.createElement('canvas');
    return {c,paint:createMelter(c)};
  });
  function melt(item,k,shift,t,line) {
    if(t>=1 || !item) return;
    if(t<=0) return put(item,k,shift);
    const {c,paint}=melters[line];
    if(paint && paint(item.c,h*scale/k,t)) return put({...item,c},k,shift);
    g.save();
    g.globalAlpha=(1-t)**1.6;
    put(item,k,shift);
    g.restore();
  }
  function leaving(item,x,y) {
    const t=journey.ornaments;
    if(t>=1) return;
    g.save();
    g.translate(x*t*w,y*t*h);
    put(item);
    g.restore();
  }

  // Lower the resolution, and finally switch the lens off, if frames are slow.
  let last=0,slow=0,count=0;
  function pace(now) {
    const dt=now-last;
    last=now;
    if(reduced.matches || dt>400 || dt<=0) return;
    slow+=dt;
    if(++count<50) return;
    const mean=slow/count;
    slow=count=0;
    // Below about forty pictures a second, sharpness goes first.
    if(mean<25) return;
    if(quality>.56) {
      quality*=.82;
      resize();
    } else if(mean>45) close();
  }
  function close() {
    lens.active=false;
    canvas.replaceWith(flat);
    quality=1;
    resize();
  }
  const lens={
    active:bent,
    // Which point of the garden is seen at this point of the screen?
    toScene(x,y) {
      if(!lens.active) return {x,y};
      const u=2*x-1,v=2*y-1,k=(1-look.bend+look.bend/2*(u*u+v*v))*look.zoom;
      return {x:.5+u*k/2,y:.5+v*k/2};
    },
    resize,
    render() {
      if(!w || (lens.active && gl.isContextLost())) return;
      const now=performance.now();
      g.setTransform(scale,0,0,scale,0,0);
      g.drawImage(sky.c,0,0,sky.width,sky.height);
      const fit=look.titleSize*(w/h<.9 ? 1.08 : 1);
      melt(still[0],fit,look.titleY,journey.title,0);
      melt(still[1],fit,look.titleY,journey.title,1);
      const full=name=>{
        const c=find(name);
        if(c.width && c.height) g.drawImage(c,0,0,w,h);
      };
      if(!lens.active) growFlat();
      full('.distant');
      garden.drawLand(g,w,h);
      full('.currents');
      full('.blooms');
      const near=garden.foreground(),sunk=journey.near;
      if(near.width && near.height && sunk<1) g.drawImage(near,0,h*(.52+.52*sunk),w,h*.48);
      g.globalAlpha=1-.75*sunk;
      g.fillStyle=shade;
      g.fillRect(0,h*.66,w,h*.34);
      g.globalAlpha=1;
      leaving(still[2],-.34,.42);
      leaving(still[3],.32,-.42);
      if(!lens.active) {
        passBy();
        scene.classList.add('lensed');
        return;
      }
      if(journey.grow>0) markSwimmers();
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,flat);
      const dt=reduced.matches || !before ? 0 : min(.1,(now-before)/1000);
      before=now;
      clock.waveTime+=dt*look.swellSpeed;
      clock.netTime+=dt*look.netSpeed;
      clock.shaftTime+=dt*look.shaftSpeed;
      shine();
      gl.viewport(0,0,canvas.width,canvas.height);
      passBy();
      pour(bend);
      scene.classList.add('lensed');
      pace(now);
    }
  };
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    scene.classList.remove('lensed');
  });
  canvas.addEventListener('webglcontextrestored',setup);
  // Lettering and sculptures may arrive after the first frame.
  const refresh=()=>{
    prepare();
    if(reduced.matches) lens.render();
  };
  document.fonts.ready.then(refresh);
  for(const img of scene.querySelectorAll('.chrome')) if(!img.complete) img.addEventListener('load',refresh);
  return lens;
}
