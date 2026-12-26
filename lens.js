'use strict';

// Looks at the whole garden through a fisheye lens lying on the sea bed.
// All layers are flattened into one picture, then a shader bends it and adds
// moving water, caustic light and sun shafts. Without WebGL (or on a device
// that cannot keep up) the ordinary flat page stays visible.
const lensLook={
  bend:.204, zoom:.997, titleSize:.725, titleY:-.034,
  swell:1.07, swellSize:1.42, swellSpeed:1.2,
  net:.95, netSize:1, netSpeed:1, air:3.06,
  shafts:.78, shaftSpeed:3.77, shaftX:-2, shaftWidth:1.31,
  tint:1.01, water:'#80dbf2', rim:.55, split:1.415, light:1.02, colour:1
};

function createLens(scene) {
  const {min,max,round,sqrt}=Math;
  const look=lensLook;
  const canvas=document.createElement('canvas');
  canvas.className='lens';
  canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false});
  const flat=document.createElement('canvas');
  const g=flat.getContext('2d',{alpha:false});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const off={
    active:false,
    toScene:(x,y)=>({x,y}),
    resize() {},
    render() {}
  };
  if(!gl || !g) return off;

  const vertex='attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x,-p.y);gl_Position=vec4(p,0,1);}';
  const fragment=`
    precision highp float;
    varying vec2 q;
    uniform sampler2D garden;
    uniform float aspect,waveTime,netTime,shaftTime;
    uniform float bend,zoom,swell,swellSize,net,netSize,air,shafts,shaftX,shaftWidth,tint,rim,split,light,colour;
    uniform vec3 water;
    vec2 curve(vec2 p){return p*(1.-bend+bend*.5*dot(p,p))*zoom;}
    vec3 look(vec2 p){return texture2D(garden,p*.5+.5).rgb;}
    // Light gathered into a net by the waves on the surface.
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
      vec2 p=q;
      float t=waveTime;
      vec2 z=p*swellSize;
      // Slow swell, with a finer shiver on top of it.
      vec2 wave=vec2(sin(z.y*5.2+t*.9)+.5*sin(z.y*11.+z.x*4.-t*1.4),
                      cos(z.x*4.6-t*.8)+.5*cos(z.x*9.-z.y*5.+t*1.2));
      vec2 s=curve(p)+wave*.0036*swell;
      float r2=dot(p,p)*.5;
      // Colours separate towards the rim of the glass.
      vec2 fringe=p*r2*.01*split;
      vec3 c=vec3(look(s-fringe).r,look(s).g,look(s+fringe).b);

      float ground=smoothstep(.02,.40,s.y);
      float depth=.5+.5*s.y;
      float far=1./(.42+max(0.,s.y)*1.15);
      vec2 floorAt=vec2(s.x*aspect*far*.62,far*1.7);
      float web=caustic(floorAt*.8/netSize,netTime*.42+20.);
      float haze=caustic(vec2(s.x*aspect,s.y)*.36/netSize+.2,netTime*.30+7.);
      float luma=dot(c,vec3(.3,.59,.11));
      vec3 plain=c;
      c+=net*web*ground*(.10+.62*luma)*vec3(.92,1.,.80);
      c+=air*haze*(1.-ground)*.10*vec3(.85,1.,1.);

      // Water absorbs red first: the rim and the deep turn to teal.
      float murk=clamp((.16+.62*r2*r2+.14*depth)*tint,0.,1.);
      // White lettering and polished chrome keep their own colour.
      murk*=1.-.75*smoothstep(.80,.98,min(c.r,min(c.g,c.b)));
      c=mix(c,c*water+.14*water*water,murk);

      // Sun shafts fan out from a point above the frame.
      vec2 d=vec2(p.x*aspect-shaftX,p.y+1.75);
      float a=d.x/d.y/shaftWidth;
      float shaft=.5+.5*sin(a*13.+shaftTime*.23+1.2*sin(a*5.-shaftTime*.17));
      shaft*=.55+.45*sin(a*29.-shaftTime*.31);
      shaft=max(0.,shaft)*smoothstep(1.15,-1.,p.y);
      c+=shafts*shaft*.17*vec3(.86,1.,.98);

      // Light in the open water may glow, but never as white as the lettering.
      vec3 soft=.76+.13*(1.-exp(-max(c-.76,0.)/.13));
      vec3 held=mix(c,soft,step(.76,c));
      float ink=smoothstep(.86,.97,min(plain.r,min(plain.g,plain.b)));
      c=mix(c,held*vec3(.97,.97,1.05),(1.-ground)*(1.-ink));

      c*=1.-rim*smoothstep(.45,1.05,r2);
      c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,colour)*light;
      gl_FragColor=vec4(c,1);
    }`;
  const numbers=Object.keys(look).filter(k=>!['titleSize','titleY','water','swellSpeed','netSpeed','shaftSpeed'].includes(k));
  const at={},clock={waveTime:12,netTime:12,shaftTime:12};
  let before=0;
  function setup() {
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const corner=gl.getAttribLocation(program,'p');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D,name,value);
    for(const name of [...numbers,...Object.keys(clock),'aspect','water']) at[name]=gl.getUniformLocation(program,name);
    return true;
  }
  if(!setup()) return off;
  scene.querySelector('header').before(canvas);

  // Layers that never change are drawn once per size.
  let w=0,h=0,scale=1,quality=1,sky,shade,still=[];
  const find=name=>scene.querySelector(name);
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
      sculpture(find('.thorn'),.02,-.02,8,12,11,'#0b132a80'),sculpture(find('.wire'),-.015,.012,-4,10,8,'#6d3f7c4d')];
  }
  function resize() {
    w=scene.clientWidth;
    h=scene.clientHeight;
    if(!w || !h) return;
    // The centre is magnified, so one-to-one pixels would look soft there.
    scale=min(max(1.5,devicePixelRatio),2,sqrt(3400000/(w*h)))*quality;
    flat.width=round(w*scale);
    flat.height=round(h*scale);
    const crisp=min(max(1,devicePixelRatio),2,sqrt(3400000/(w*h)))*quality;
    canvas.width=round(w*crisp);
    canvas.height=round(h*crisp);
    prepare();
  }
  // The lens enlarges the middle; k shrinks the lettering to fit again.
  function put(item,k=1,shift=0) {
    if(!item) return;
    const [dx,dy]=item.el.parallax || [0,0];
    const x=w*.5+(item.x-w*.5)*k,y=h*(.42+shift)+(item.y-h*.42)*k;
    g.drawImage(item.c,x+dx,y+dy,item.width*k,item.height*k);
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
    if(mean<42) return;
    if(quality>.6) {
      quality*=.72;
      resize();
    } else close();
  }
  function close() {
    lens.active=false;
    scene.classList.remove('lensed');
  }
  const lens={
    active:true,
    // Which point of the garden is seen at this point of the screen?
    toScene(x,y) {
      if(!lens.active) return {x,y};
      const u=2*x-1,v=2*y-1,k=(1-look.bend+look.bend/2*(u*u+v*v))*look.zoom;
      return {x:.5+u*k/2,y:.5+v*k/2};
    },
    resize,
    render() {
      if(!lens.active || !w || gl.isContextLost()) return;
      const now=performance.now();
      g.setTransform(scale,0,0,scale,0,0);
      g.drawImage(sky.c,0,0,sky.width,sky.height);
      const fit=look.titleSize*(w/h<.9 ? 1.08 : 1);
      put(still[0],fit,look.titleY);
      put(still[1],fit,look.titleY);
      for(const name of ['.distant','.hill','.currents','.blooms']) {
        const c=find(name);
        if(c.width && c.height) g.drawImage(c,0,0,w,h);
      }
      const near=find('.near');
      if(near.width && near.height) g.drawImage(near,0,h*.52,w,h*.48);
      g.fillStyle=shade;
      g.fillRect(0,h*.66,w,h*.34);
      put(still[2]);
      put(still[3]);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,flat);
      const dt=reduced.matches || !before ? 0 : min(.1,(now-before)/1000);
      before=now;
      clock.waveTime+=dt*look.swellSpeed;
      clock.netTime+=dt*look.netSpeed;
      clock.shaftTime+=dt*look.shaftSpeed;
      for(const name in clock) gl.uniform1f(at[name],clock[name]);
      for(const name of numbers) gl.uniform1f(at[name],look[name]);
      gl.uniform1f(at.aspect,w/h);
      gl.uniform3fv(at.water,look.water.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255));
      gl.drawArrays(gl.TRIANGLES,0,3);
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
