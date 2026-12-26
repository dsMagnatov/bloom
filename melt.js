'use strict';

// Lettering that dissolves like ink in water. The text stays where it is; its
// edges curl into the current, thin out in depth and catch the light. One
// shader pass per picture, and only while something is actually dissolving.
function createMelter(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
  if(!gl) return null;
  const vertex='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}';
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D text,noise;
    uniform vec2 size;
    uniform float k,unit;
    void main(){
      vec2 at=uv*size/unit;
      vec4 broad=texture2D(noise,at*1.25+vec2(.03,-.05)*k);
      vec4 fine=texture2D(noise,at*3.7+vec2(-.06,.09)*k);
      // Every place has a moment of its own at which it lets go.
      float hold=broad.r*.66+fine.g*.34;
      float m=smoothstep(0.,1.,(k-(hold-.22)*.66)/.54)*smoothstep(0.,.03,k);
      vec2 flow=(broad.ba-.5)*1.5+(fine.ab-.5)*.75;
      float reach=.15*m*sqrt(m),on=smoothstep(0.,.16,m);
      // Walk through the thickness of the cloud, front to back. The deeper a
      // slice lies, the farther the current has carried it.
      vec4 cloud=vec4(0);
      float lit=0.,total=0.;
      vec2 lamp=vec2(-.45,-.8)*(.009+.034*m);
      // A different start for every pixel hides the gaps between the slices.
      float grain=fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      for(int i=0;i<8;i++){
        float z=(float(i)+mix(.5,grain,on))/8.,w=1.-.55*z;
        vec2 o=flow*reach*z*1.7+(fine.rg-.5)*reach*z*z*1.1;
        cloud+=texture2D(text,uv+o*unit/size)*w;
        lit+=texture2D(text,uv+(o+lamp*(.5+z))*unit/size).a*w;
        total+=w;
      }
      // As the ink spreads it gets thinner; keep enough of it to be seen.
      float gain=1.+2.4*m;
      cloud/=total;
      lit/=total;
      if(cloud.a<.002) discard;
      vec3 ink=cloud.rgb/cloud.a;
      // Less cloud towards the lamp: a bright side. More of it: a shaded one.
      float relief=clamp((cloud.a-lit)*gain*2.3,-1.,1.)*on;
      float thick=1.-exp(-cloud.a*gain*1.25);
      thick=mix(cloud.a,thick,on);
      ink=mix(ink,ink*vec3(.46,.40,.80),clamp(-relief+.22*on*thick,0.,.9));
      ink+=max(0.,relief)*vec3(.42,.40,.46);
      // Thin film colours where the cloud is about to break.
      float film=on*smoothstep(.0,.3,thick)*smoothstep(.95,.3,thick);
      ink+=film*mix(.10,.24,ink.g)*cos(6.283*(broad.g*1.6+m*.7+vec3(0.,.33,.67)));
      // Holes open first where the water is thinnest.
      float body=fine.r*.55+broad.g*.45;
      float late=smoothstep(.38,1.,m);
      float hole=mix(1.,smoothstep(late*1.15-.34,late*1.15+.04,body),smoothstep(0.,.2,late));
      float alpha=thick*hole*(1.-late*late);
      gl_FragColor=vec4(clamp(ink,0.,1.)*alpha,alpha);
    }`;
  // Four soft, seamless noise fields in one small picture.
  function clouds() {
    const n=128,data=new Uint8Array(n*n*4);
    let seed=7;
    const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let c=0;c<4;c++) {
      const sum=new Float32Array(n*n);
      for(let cells=4,power=1;cells<=32;cells*=2,power*=.5) {
        const grid=Float32Array.from({length:cells*cells},random);
        for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
          const u=x*cells/n,v=y*cells/n,i=u|0,j=v|0,f=u-i,d=v-j;
          const s=f*f*(3-2*f),t=d*d*(3-2*d),i1=(i+1)%cells,j1=(j+1)%cells;
          const a=grid[j*cells+i]*(1-s)+grid[j*cells+i1]*s;
          const b=grid[j1*cells+i]*(1-s)+grid[j1*cells+i1]*s;
          sum[y*n+x]+=power*(a*(1-t)+b*t);
        }
      }
      let low=Infinity,high=-Infinity;
      for(const v of sum) { low=Math.min(low,v); high=Math.max(high,v); }
      for(let i=0;i<sum.length;i++) data[i*4+c]=255*(sum[i]-low)/(high-low);
    }
    return {n,data};
  }
  let at=null,shown=null;
  function setup() {
    shown=null;
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
    }
    gl.bindAttribLocation(program,0,'p');
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    at={};
    for(const name of ['text','noise','size','k','unit']) at[name]=gl.getUniformLocation(program,name);
    const {n,data}=clouds();
    [[at.text,gl.CLAMP_TO_EDGE],[at.noise,gl.REPEAT]].forEach(([place,wrap],i)=>{
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
        [gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]]) gl.texParameteri(gl.TEXTURE_2D,name,value);
      gl.uniform1i(place,i);
      if(i) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    return true;
  }
  if(!setup()) return null;
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',setup);
  // source: a canvas with the text and an empty margin. unit: height of the
  // scene in pixels of that canvas. k: 0 is whole, 1 is gone.
  return function paint(source,unit,k) {
    if(gl.isContextLost()) return false;
    if(shown!==source) {
      shown=source;
      canvas.width=source.width;
      canvas.height=source.height;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    }
    gl.uniform2f(at.size,canvas.width,canvas.height);
    gl.uniform1f(at.unit,unit);
    gl.uniform1f(at.k,k);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return true;
  };
}

// The poster text of the second screen, copied word by word from the page.
function createPoster(columns) {
  const canvas=document.createElement('canvas');
  canvas.className='poster';
  canvas.setAttribute('aria-hidden','true');
  const paint=createMelter(canvas);
  if(!paint) return null;
  columns.before(canvas);
  let source=null,unit=1,last=-1;
  function measure(view) {
    last=-1;
    const box=columns.getBoundingClientRect(),home=columns.parentElement.getBoundingClientRect();
    if(!box.width) return;
    const pad=view*.12,w=box.width+2*pad,h=box.height+2*pad;
    const scale=Math.min(2,Math.max(1,devicePixelRatio),Math.sqrt(2400000/(w*h)));
    source=document.createElement('canvas');
    source.width=Math.ceil(w*scale);
    source.height=Math.ceil(h*scale);
    unit=view*scale;
    const pen=source.getContext('2d'),range=document.createRange();
    pen.scale(scale,scale);
    pen.translate(pad-box.left,pad-box.top);
    for(const el of columns.querySelectorAll('p,h2 span')) {
      const css=getComputedStyle(el),node=el.firstChild;
      if(!node || css.display==='none') continue;
      const size=parseFloat(css.fontSize);
      pen.font=css.fontStyle+' '+css.fontWeight+' '+size+'px '+css.fontFamily;
      if('letterSpacing' in pen) pen.letterSpacing=css.letterSpacing==='normal' ? '0px' : css.letterSpacing;
      pen.fillStyle=pen.strokeStyle=css.color;
      const m=pen.measureText('H');
      const up=m.fontBoundingBoxAscent ?? size*.95,down=m.fontBoundingBoxDescent ?? size*.3;
      for(const {0:word,index} of node.data.matchAll(/\S+/g)) {
        range.setStart(node,index);
        range.setEnd(node,index+word.length);
        const r=range.getBoundingClientRect();
        const said=css.textTransform==='uppercase' ? word.toUpperCase() : word;
        const y=r.top+(r.height-up-down)/2+up;
        pen.fillText(said,r.left,y);
        const line=parseFloat(css.webkitTextStrokeWidth);
        if(line) {
          pen.lineWidth=line;
          pen.strokeText(said,r.left,y);
        }
      }
    }
    Object.assign(canvas.style,{left:box.left-home.left-pad+'px',top:box.top-home.top-pad+'px',width:w+'px',height:h+'px'});
  }
  return {
    measure,
    show(k) {
      if(!source || k===last) return;
      if(paint(source,unit,k)) last=k;
    }
  };
}
