'use strict';

// The chrome star above the text, turning around its vertical axis.
(()=>{
  const canvas=document.querySelector('.star');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
  if(!gl) return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const vertex='attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}';
  const fragment=`
    precision highp float;
    uniform float size,turn;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
    float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
    float spike(vec3 p,float l,float r){
      float t=clamp(p.y/l,0.,1.);
      return length(p-vec3(0,l*t,0))-r*pow(1.-t,1.9)-.006;
    }
    float map(vec3 p){
      p.xy=rot(.16)*p.xy;
      p.xz=rot(turn)*p.xz;
      vec3 q=abs(p);
      float d=melt(spike(q,1.38,.33),melt(spike(q.yxz,1.12,.31),spike(q.xzy,1.12,.31),.34),.34);
      return d*.72;
    }
    vec3 normal(vec3 p){
      vec2 e=vec2(.003,-.003);
      return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
    }
    // The studio in which all the other chrome was photographed.
    vec3 studio(vec3 r){
      float x=r.x,y=r.y,z=r.z;
      float h=y+.13*sin(4.2*x+1.7*z)+.09*sin(7.*x+3.*y)+.05*sin(5.*z-13.*y);
      float sky=.80+.32*smoothstep(.15,.95,h);
      float g=.07+.60*smoothstep(.08,.80,-h)+.25*smoothstep(.7,1.,-h);
      float l=mix(g,sky,smoothstep(-.05,.07,h));
      l*=1.-.80*smoothstep(.10,0.,abs(h-.40+.25*x))*smoothstep(.95,.3,z);
      l*=1.-.70*smoothstep(.09,0.,abs(x+.62+.2*sin(3.*y)))*smoothstep(.9,.4,z);
      l+=.75*smoothstep(.13,.03,abs(x-.55-.28*y))*smoothstep(-.75,-.2,h);
      l+=.55*smoothstep(.10,.02,abs(h+.52-.2*x));
      l*=1.-.62*smoothstep(.30,.95,z)*(.5+.5*sin(11.*x-8.*y));
      return l*mix(vec3(.86,.90,1.06),vec3(.96,.97,1.05),smoothstep(-.1,.1,h));
    }
    vec4 shade(vec2 uv){
      vec3 o=vec3(uv*1.46,3.),d=vec3(0,0,-1);
      float t=1.5;
      for(int i=0;i<72;i++){
        float s=map(o+d*t);
        if(s<.002){
          vec3 p=o+d*t,n=normal(p);
          float ao=clamp(.45+map(p+n*.2)*3.6,0.,1.);
          vec3 c=studio(normalize(reflect(d,n)+.42*p.yxz*vec3(1.,-1.,.4)))*mix(.55,1.,ao)+.25*pow(1.-max(0.,n.z),4.);
          return vec4(min(c,1.),1);
        }
        t+=s;
        if(t>4.6) break;
      }
      return vec4(0);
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
    const at=gl.getAttribLocation(program,'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
    turnAt=gl.getUniformLocation(program,'turn');
    sizeAt=gl.getUniformLocation(program,'size');
  }
  let turn=.35,last=0,cost=0;
  function paint() {
    if(!ready || gl.isContextLost() || canvas.style.visibility==='hidden') return;
    const size=Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio)*(cost>30 ? .6 : 1));
    if(!size) return;
    if(canvas.width!==size) canvas.width=canvas.height=size;
    gl.viewport(0,0,size,size);
    gl.uniform1f(sizeAt,size);
    gl.uniform1f(turnAt,turn);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function tick(now) {
    const dt=last ? now-last : 16;
    last=now;
    if(!reduced.matches) {
      if(dt<400) cost+=(dt-cost)*.04;
      turn=(turn+Math.min(100,dt)/1000*Math.PI*2/11)%(Math.PI*2);
      paint();
    }
    requestAnimationFrame(tick);
  }
  setup();
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',setup);
  document.querySelector('.meadow').addEventListener('journey',paint);
  requestAnimationFrame(tick);
})();
