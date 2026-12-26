'use strict';

// The white knot in the header turns around its own vertical axis. It is
// ray marched in a very small canvas, so it stays smooth at every angle.
(()=>{
  const canvas=document.querySelector('.knot');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const options={alpha:true,antialias:false,premultipliedAlpha:true};
  let slow=false;
  let gl=canvas.getContext('webgl',{...options,failIfMajorPerformanceCaveat:true});
  if(!gl) {
    slow=true;
    gl=canvas.getContext('webgl',options);
  }
  const vertex='attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}';
  const fragment=`
    precision highp float;
    uniform float size,turn;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
    float knot(vec3 p){
      float a=atan(p.y,p.x);
      vec2 q=vec2(length(p.xy)-.80,p.z);
      q=rot(a*1.5)*q;
      q.y=abs(q.y);
      return (length(q-vec2(0,.37))-.265)*.62;
    }
    float map(vec3 p){
      p.yz=rot(.34)*p.yz;
      p.xz=rot(turn)*p.xz;
      return knot(p);
    }
    vec3 normal(vec3 p){
      vec2 e=vec2(.004,-.004);
      return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
    }
    vec4 shade(vec2 uv){
      vec3 o=vec3(uv*1.52,3.),d=vec3(0,0,-1);
      float t=1.2;
      bool hit=false;
      for(int i=0;i<56;i++){
        float s=map(o+d*t);
        if(s<.003){hit=true;break;}
        t+=s;
        if(t>5.) break;
      }
      if(!hit) return vec4(0);
      vec3 p=o+d*t,n=normal(p),l=normalize(vec3(-.45,.85,.62));
      float ao=clamp(.35+map(p+n*.22)*4.6,0.,1.);
      float lit=dot(n,l)*.5+.5;
      vec3 c=mix(vec3(.74,.66,.84),vec3(1.),smoothstep(.10,.62,lit));
      c=mix(vec3(.66,.52,.75),c,.45+.55*ao);
      c+=vec3(.10,.03,.07)*smoothstep(.1,-.9,n.y);
      c+=.35*pow(max(0.,dot(reflect(d,n),l)),26.);
      c=mix(c,vec3(1.,.95,1.),.45*pow(1.-max(0.,n.z),3.));
      return vec4(min(c,1.),1);
    }
    void main(){
      vec4 sum=vec4(0);
      for(int y=0;y<2;y++) for(int x=0;x<2;x++)
        sum+=shade(((gl_FragCoord.xy+vec2(x,y)*.5-.25)/size)*2.-1.);
      gl_FragColor=sum*.25;
    }`;
  let turnAt,sizeAt,ready=false;
  function setup() {
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    ready=gl.getProgramParameter(program,gl.LINK_STATUS);
    if(!ready) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program,0,'p');
    gl.vertexAttribPointer(gl.getAttribLocation(program,'p'),2,gl.FLOAT,false,0,0);
    turnAt=gl.getUniformLocation(program,'turn');
    sizeAt=gl.getUniformLocation(program,'size');
    // The still picture underneath is only for browsers without WebGL.
    canvas.parentElement.classList.add('live');
  }

  // Pointer parallax: near layers travel farther than the lettering.
  const scene=document.querySelector('.meadow');
  const layers=[...document.querySelectorAll('[data-depth]')];
  let aimX=0,aimY=0,x=0,y=0,turn=.5,last=0,count=0;
  scene.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse') return;
    aimX=e.clientX/innerWidth-.5;
    aimY=e.clientY/innerHeight-.5;
  });
  scene.addEventListener('pointerleave',()=>{aimX=aimY=0;});

  function paint() {
    if(!ready || gl.isContextLost()) return;
    const size=Math.round(canvas.clientWidth*(slow ? 1 : Math.min(2,devicePixelRatio)));
    if(!size) return;
    if(canvas.width!==size) canvas.width=canvas.height=size;
    gl.viewport(0,0,size,size);
    gl.uniform1f(sizeAt,size);
    gl.uniform1f(turnAt,turn);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  let frame=0;
  function tick(now) {
    const dt=last ? Math.min(.1,(now-last)/1000) : 0;
    last=now;
    turn=(turn+dt*Math.PI*2/9)%(Math.PI*2);
    if(!slow || count++%3===0) paint();
    const k=1-Math.exp(-dt*4);
    if(Math.abs(aimX-x)+Math.abs(aimY-y)>.0005) {
      x+=(aimX-x)*k;
      y+=(aimY-y)*k;
      for(const el of layers) {
        const d=Number(el.dataset.depth);
        el.style.translate=(-x*d).toFixed(2)+'px '+(-y*d*.6).toFixed(2)+'px';
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last=0;
    if(document.hidden) return;
    if(reduced.matches) {
      for(const el of layers) el.style.translate='';
      paint();
    } else frame=requestAnimationFrame(tick);
  }
  if(gl) {
    setup();
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{setup();refresh();});
  }
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  addEventListener('resize',()=>{if(reduced.matches) paint();});
  refresh();
})();
