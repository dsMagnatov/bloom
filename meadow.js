(() => {
  'use strict';
  const scene = document.querySelector('.meadow');
  let canvas = scene.querySelector('.blooms');
  const distant = scene.querySelector('.distant');
  const back = distant.getContext('2d');
  const water = scene.querySelector('.currents');
  const ctx = water.getContext('2d');
  const tall = matchMedia('(max-aspect-ratio: 9/10)');
  const { sin, cos, exp, PI, min, max, floor } = Math;
  const TAU = PI * 2;
  const fract = n => n - floor(n);
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(a,b,x) {
    const t = min(1, max(0,(x-a)/(b-a)));
    return t*t*(3-2*t);
  }
  function randomSource(seed) {
    return () => {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // Each set of dyes runs from the crown to the tip, followed by shadow and pollen.
  const varieties = [
    { count:7, width:.279, curl:1.63, sag:.83, cup:.275, length:.71,
      dye:['67cedb','9a1955','dc3765','f66c60','370937','ffaf42'] },
    { count:7, width:.292, curl:1.58, sag:.83, cup:.29, length:.71,
      dye:['9febea','461e6a','714698','b0659e','131445','ffaf3a'] },
    { count:7, width:.287, curl:1.55, sag:.79, cup:.28, length:.68,
      dye:['74e9f9','222685','1b52a0','557bbb','10113b','ffa853'] },
    { count:7, width:.258, curl:1.53, sag:.83, cup:.31, length:.74,
      dye:['81e9ef','69c5c8','a5dada','e4c6bc','317f95','fcd398'] },
    { count:7, width:.269, curl:1.54, sag:.79, cup:.26, length:.66,
      dye:['f8bb62','f07527','fa8e43','ffb988','b22840','ffac43'] },
    { count:7, width:.281, curl:1.51, sag:.80, cup:.27, length:.67,
      dye:['96dddb','79265c','b8529f','f5aca6','351745','ffc37b'] },
    { count:7, width:.262, curl:1.58, sag:.72, cup:.24, length:.66,
      dye:['ffc448','ffc240','fff0a0','fffef6','bb6841','ffac43'] },
    { count:7, width:.286, curl:1.5, sag:.70, cup:.27, length:.67,
      dye:['ffca49','f69583','ffb9d3','fff1f2','993866','ffd340'] },
    { count:7, width:.270, curl:1.57, sag:.72, cup:.28, length:.70,
      dye:['ffe988','f5af3b','fff3ea','fffefe','ac8399','ffe485'] },
    { count:7, width:.264, curl:1.58, sag:.78, cup:.25, length:.66,
      dye:['ffd168','6147b2','9c8afa','e9dfff','3d165a','ffbe58'] },
    { count:7, width:.284, curl:1.52, sag:.77, cup:.25, length:.72,
      dye:['ffd449','bc2551','ef429a','ffacde','6e1453','ffc045'] }
  ];
  for (const kind of varieties) {
    kind.colors = new Float32Array(kind.dye.flatMap(s => s.match(/../g).map(b => parseInt(b,16)/255)));
  }

  const rows = 29, cols = 15, stride = 10, grid = (rows+1)*(cols+1);
  const petals = max(...varieties.map(v=>v.count));
  const mesh = new Float32Array(grid*petals*stride);
  const indices = new Uint16Array(rows*cols*petals*6);
  let index = 0;
  for (let i=0; i<petals; i++) for (let j=0; j<rows; j++) for (let k=0; k<cols; k++) {
    const a = i*grid + j*(cols+1) + k, b = a+cols+1;
    indices.set([a, b, a+1, a+1, b, b+1], index);
    index += 6;
  }

  const petalSeed = (i,type) => 2.714*i + type*3.41 + .72;
  const ringAt = j => .5-.5*cos(PI*j/rows);

  // The bend travels from the base to the free end of a petal.
  function opening(p) {
    p = fract(p);
    return .155 + .59*smooth(.02,.62,p)*(1-smooth(.65,.96,p));
  }

  // Tangent angle along a rooted petal, from its base to its free edge.
  // Inverted cups and recurved lilies share the swimmers' mesh and lighting.
  const forms = {
    star:  {width:.78, tip:.44, angle:(s,i)=>-.12-.43*s+.19*i},
    lotus: {width:1.16,tip:.19, angle:(s,i)=>-.14-.98*s-.47*i},
    poppy: {width:1.30,tip:-.07,angle:(s,i)=>-.27-1.28*s-.14*i},
    lily:  {width:.91, tip:.19, angle:(s,i)=>-.82+1.64*s*s-.35*i},
    bud:   {width:1.13,tip:.01, angle:(s,i)=>-.72-1.47*s-.04*i},
    bell:  {width:1.10,tip:.12, angle:(s,i)=>.28+1.22*s-.1*i}
  };

  function sculpt(bloom, time) {
    const {type, beat, rotation, pitch, lean, form} = bloom;
    const kind = varieties[type];
    const cp = cos(pitch), sp = sin(pitch), cl = cos(lean), sl = sin(lean);
    for (let i=0; i<kind.count; i++) {
      const inner = i%2, seed = petalSeed(i,type);
      const phase = beat + .019*sin(seed);
      const length = 1 + .065*sin(3*seed) - inner*.044;
      const spread = kind.width * (1+.086*sin(5*seed));
      const base = rotation + i*TAU/kind.count + .050*sin(seed*3);
      const start = i*grid*stride;
      let r = 0, h = 0, prev = 0;
      for (let j=0; j<=rows; j++) {
        const t = ringAt(j);
        const s = (prev+t)*.5;
        const o = form ? .92 : opening(phase - .16*s);
        const kick = sin(TAU*(phase-.29*s)) * sin(PI*s);
        const closed = .17 + kind.curl*(1-exp(-3.45*s));
        const open = .035 + kind.sag*s + .10*sin(5.3*s+seed);
        const angle = (form ? form.angle(s,inner) : mix(closed,open,o)) + .11*kick + .085*sin(seed)*s
                    + .17*(1-s)**4
                    + .30*s**3*sin(time*4 + seed)
                    + (inner-.5)*.102*(1.3-s)
                    + .085*sin(time*4+seed+4*s)*s;
        const tangent = angle*smooth(0,.06,s);
        const sn = sin(tangent), cs = cos(tangent);
        const step = (t-prev)*length;
        r += step*cs;
        h += step*sn;
        prev = t;
        const a = base + .09*sin(seed + 3*t + 2*time)*t + .13*(1-t);
        const ca = cos(a), sa = sin(a);
        const shape = 1.77*t**kind.length*(1-t**3.5)**.58;
        const style = form ? form.width*(1.001-t)**form.tip : .78+.26*o;
        const width = min(spread*shape*style,r*.94);
        const twist = .16*sin(time*2 + seed + 3.3*t) + .075*cos(seed);
        const tip = t*t*t*t;
        const fluting = tip*t*width*4, flutter = seed+sin(time*3);
        for (let k=0; k<=cols; k++) {
          const u = k*2/cols-1;
          const side = u*width*(1-.07*u*u)*(1+.03*sin(12*t+seed+u));
          const ripple = .035*sin(7*u+seed+5*t) + .016*sin(13*u+7*t+seed+time)
                       + tip*.11*sin(6*u+seed+time*3);
          const cup = width*(kind.cup*u*u + twist*u + ripple);
          const flute = fluting*(.018*sin(5*u+seed)+.035*cos(2.9*u+flutter));
          const distance = r*1.055 - cup*sn + flute*cs;
          const x = distance*ca - side*sa;
          const y = h + cup*cs + flute*sn;
          const z = distance*sa + side*ca;
          const py = y*cp - z*sp;
          const ix = start + (j*(cols+1)+k)*stride;
          mesh[ix] = cl*x - sl*py;
          mesh[ix+1] = sl*x + cl*py;
          mesh[ix+2] = sp*y + cp*z;
          mesh[ix+6] = u;
          mesh[ix+7] = t;
          mesh[ix+8] = seed;
          mesh[ix+9] = inner;
        }
      }
      // Cross the two surface tangents, borrowing the nearest ring at the poles.
      for (let j=0; j<=rows; j++) for(let k=0; k<=cols; k++) {
        const ix = start + (j*(cols+1)+k)*stride;
        const l = ix - (j===0 ? 0 : (cols+1)*stride);
        const m = ix + (j===rows ? 0 : (cols+1)*stride);
        const mid = j===0 ? m : j===rows ? l : ix;
        const a = mid - (k===0 ? 0 : stride), b = mid + (k===cols ? 0 : stride);
        const tx = mesh[m]-mesh[l], ty = mesh[m+1]-mesh[l+1], tz = mesh[m+2]-mesh[l+2];
        const bx = mesh[b]-mesh[a], by = mesh[b+1]-mesh[a+1], bz = mesh[b+2]-mesh[a+2];
        const x = ty*bz - tz*by, y = tz*bx - tx*bz, z = tx*by - ty*bx;
        const scale = 1/Math.sqrt(x*x+y*y+z*z + 1e-24);
        mesh[ix+3] = x*scale;
        mesh[ix+4] = y*scale;
        mesh[ix+5] = z*scale;
      }
    }
  }

  // Barycentric anchors keep the flecks on the curved petals as they flex.
  function seedPollen(type) {
    const random = randomSource(type+73);
    const kind = varieties[type];
    const amount = ([95,83,65,33,36,62][type] || 40)*kind.count;
    const anchors = [];
    for(let i=0; i<amount; i++) {
      const petal = i%kind.count;
      const u = .5 + random()*(cols-1);
      const t = .12 + .84*(.52*random()+.48*random());
      const v = Math.acos(1-2*t)/PI*rows;
      const a = petal*grid + floor(v)*(cols+1)+floor(u);
      const lower = fract(u)+fract(v)<1;
      const b = (a+1)*stride, c = (a+cols+1)*stride;
      const brightness = random();
      anchors.push({
        a: (lower ? a : a+cols+2)*stride, b, c,
        wb:lower ? fract(u) : 1-fract(v), wc:lower ? fract(v) : 1-fract(u),
        size:(.004+.006*random()**2 + .017*brightness**7)*(type>=3 ? 1.24 : 1),
        phase:random()*TAU, tint:random(), strength:.33+.67*brightness, t
      });
    }
    return anchors;
  }
  const pollen = varieties.map((_,i)=>seedPollen(i));
  const motes = new Float32Array(7000*stride);
  function addPollen(bloom, time) {
    const {type, radius, lean} = bloom;
    let ix = 0;
    const dye = varieties[type].colors;
    for (const {a,b,c,wb,wc,size,phase,tint,strength,t} of pollen[type]) {
      const wa = 1-wb-wc;
      for(let j=0;j<3;j++) motes[ix+j] = wa*mesh[a+j]+wb*mesh[b+j]+wc*mesh[c+j];
      const exposure = .15+.85*smooth(-.08,.32,mesh[a+5]);
      motes[ix+3] = 1;
      motes[ix+4] = mix(dye[16],.98,tint);
      motes[ix+5] = mix(dye[17],.71,tint);
      motes[ix+6] = size;
      motes[ix+7] = strength*exposure*min(1,size*radius)*.96;
      motes[ix+8] = phase;
      motes[ix+9] = 2;
      ix+=stride;
    }

    // Turquoise buds and short, gold-tipped stamens catch the sunlight.
    const random = randomSource(63+type);
    const ca=cos(lean), sa=sin(lean);
    for(let i=0;i<25;i++) {
      const floret=bloom.form && bloom.form!==forms.bell;
      const length=(.025+random()*.050)*(floret ? 3.3 : 1);
      const z=random()*.068+(floret ? .07:0);
      const x=(random()-.5)*(floret ? .39 : .145);
      const phase=random()*TAU;
      const steps=max(2,Math.ceil(radius*length));
      for(let j=0;j<=steps;j++) {
        const t=j/steps, top=j===steps;
        const w=x*(.60+.55*t)+.007*t*sin(5*time+phase);
        const y=.018-length*t;
        motes[ix] = w*ca-y*sa;
        motes[ix+1] = w*sa+y*ca;
        motes[ix+2] = z;
        motes[ix+3] = top || floret ? 1 : .31+.18*t;
        motes[ix+4] = top ? .82 : .74+.19*t;
        motes[ix+5] = top ? .34 : .89;
        motes[ix+6] = floret ? (top ? .076 : .027) : (top ? .017 : .022);
        motes[ix+7] = top ? .98 : .83;
        motes[ix+8] = phase;
        motes[ix+9] = 3;
        ix+=stride;
      }
    }
    return ix;
  }

  // Dye and edge properties stay fixed in petal coordinates. Calculate
  // these once, so only the lighting depends on the moving mesh.
  const silk = varieties.map(({count, colors:d}, type) => {
    const data = new Float32Array(grid*count*stride);
    for(let i=0; i<count; i++) {
      const seed = petalSeed(i,type);
      for(let j=0; j<=rows; j++) {
        const t=ringAt(j);
        const tip=smooth(.59,1,t), root=smooth(.02,.12,t), body=smooth(.05,.78,t);
        for(let k=0; k<=cols; k++) {
          const u=k*2/cols-1, edge=u*u;
          const ix=(i*grid+j*(cols+1)+k)*stride;
          for(let c=0;c<3;c++) {
            const base=mix(d[c],d[3+c],root);
            data[ix+c]=mix(mix(base,d[6+c],body),d[9+c],tip);
          }
          const curve=sin(9*u + .7*sin(t*5+seed) + seed);
          data[ix+3]=.95+.028*curve+.053*sin(seed*6+u*4+t*3);
          data[ix+4]=.105*edge*edge+.47*edge**16+.28*tip**4;
          data[ix+5]=.17*smooth(.6,1,curve)*sin(PI*t);
          data[ix+6]=.25*curve;
          data[ix+7]=.94+.05*edge-.10*tip;
        }
      }
    }
    return data;
  });

  // Light from the surface and light transmitted through the folded tips.
  function illuminate(b,time) {
    const d=varieties[b.type].colors, base=silk[b.type];
    const intensity=.96 + .055*sin(time*6+b.x/canvas.width*11);
    for(let ix=0;ix<base.length;ix+=stride) {
      const nx=mesh[ix+3], ny=mesh[ix+4], nz=mesh[ix+5];
      const sun=-.52*nx-.82*ny+.25*nz;
      const lit=max(0,sun), front=smooth(-.15,.35,nz);
      const rim=1-Math.abs(nz);
      const glow=(base[ix+4]+.21*rim*rim*rim)*(.53+.38*front+.44*lit);
      const highlight=max(0,lit+base[ix+6]);
      const h2=highlight*highlight;
      const tint=.16*lit*lit+.22*h2*h2*highlight+base[ix+5]*lit;
      const shadow=.22*(1-front)+.13*mesh[ix+9]+.08*(1-sun);
      const lumen=intensity*base[ix+3]*(.91+.13*sun+.07*front);
      mesh[ix+3]=min(1,mix(base[ix],d[12],shadow)*lumen + glow + tint);
      mesh[ix+4]=min(1,mix(base[ix+1],d[13],shadow)*lumen + .66*glow + .62*tint);
      mesh[ix+5]=min(1,mix(base[ix+2],d[14],shadow)*lumen + .27*glow + .26*tint);
      mesh[ix+9]=base[ix+7];
    }
  }

  const vertexSource = `
    attribute vec3 position, color;
    attribute vec2 uv, id;
    uniform vec2 viewport;
    uniform vec4 flower;
    varying vec3 pigment;
    varying vec2 tex;
    varying vec2 detail;
    void main() {
      vec2 screen = (flower.xy + position.xy*flower.z)/viewport;
      gl_Position = vec4(screen*vec2(2.,-2.) + vec2(-1.,1.), flower.w-.1*position.z, 1.);
      if(id.y>1.5) gl_Position.z -= .001;
      gl_PointSize=max(1.,uv.x*flower.z);
      pigment=color;
      tex=uv;
      detail=id;
    }`;

  const fragmentSource = `
    precision highp float;
    uniform float time, opacity;
    uniform sampler2D silk;
    varying vec3 pigment;
    varying vec2 tex;
    varying vec2 detail;
    void main() {
      if(detail.y>1.5) {
        float d=length(gl_PointCoord*2.-1.);
        float light=.84+.16*sin(detail.x+9.*time);
        float a=tex.y*opacity*light*(1.-smoothstep(.15,1.,d));
        gl_FragColor=vec4(pigment*a,a);
        return;
      }
      float u=tex.x, s=tex.y;
      vec2 st=vec2(u*.27+detail.x, s+.31*detail.x);
      vec2 veins=texture2D(silk,vec2(st.x+.009*sin(s*6.+detail.x),st.y*.03)).rg;
      vec4 texture=texture2D(silk,st*.61);
      float thread=(veins.x-.5)*.105 + (veins.y-.5)*.055;
      vec3 c=pigment+thread+ (texture.r-.5)*.056;
      c+=vec3(1.,.63,.26)*(texture.a*.53+texture.b*.29);
      c+=vec3(1.,.60,.21)*smoothstep(.969,.998,abs(u))*.21;
      float a=detail.y*opacity;
      gl_FragColor=vec4(c*a,a);
    }`;

  // Bake a repeatable texture once, with separate channels for fine and coarse dust.
  function makeSilk() {
    const random = randomSource(438), size = 1024;
    const pixels = new Uint8Array(size*size*4);
    for (let i=0; i<pixels.length; i+=4) {
      pixels[i] = random()*256;
      pixels[i+1] = random()*256;
    }
    for(let i=0; i<23500; i++) {
      const x = 8 + (size-16)*random(), y = 8 + (size-16)*random();
      const fine = i>1200;
      const rad = fine ? .5 + random()*1.15 : 1.2 + random()**3 * 3.4;
      const value = fine ? 40 + 158*random() : 82+173*random();
      const range = Math.ceil(rad*1.5);
      for(let py=floor(y)-range; py<=y+range; py++) for(let px=floor(x)-range; px<=x+range; px++) {
        const d = ((x-px)**2+(y-py)**2)/(rad*rad);
        const ix = 4*(py*size+px) + (fine ? 3 : 2);
        pixels[ix] = min(255, pixels[ix]+value*exp(-d*1.4));
      }
    }
    return {size,pixels};
  }

  function renderer(gl) {
    const program = gl.createProgram();
    for(const [source,kind] of [[vertexSource,gl.VERTEX_SHADER],[fragmentSource,gl.FRAGMENT_SHADER]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,max(mesh.byteLength,motes.byteLength),gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    for(const [name, count, offset] of [['position',3,0],['color',3,3],['uv',2,6],['id',2,8]]) {
      const loc = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,count,gl.FLOAT,false,stride*4,offset*4);
    }

    const {size,pixels} = makeSilk();
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);

    const [view, clock, flower, opacity] = ['viewport','time','flower','opacity']
      .map(name=>gl.getUniformLocation(program,name));

    return (blooms,time,target) => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(view,canvas.width,canvas.height);
      gl.uniform1f(clock,time);
      blooms.forEach((b,i) => {
        const kind = varieties[b.type];
        sculpt(b,time);
        const length = addPollen(b,time);
        illuminate(b,time);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.subarray(0,grid*kind.count*stride));
        gl.uniform4f(flower,b.x,b.y,b.radius,.82-i*.205);
        gl.uniform1f(opacity,b.opacity);
        gl.drawElements(gl.TRIANGLES,rows*cols*6*kind.count,gl.UNSIGNED_SHORT,0);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,motes.subarray(0,length));
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        gl.drawArrays(gl.POINTS,0,length/stride);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      });
      // Reuse one WebGL context for both planes. Copy the distant pass
      // before clearing the depth buffer for the foreground.
      if(target) {
        target.globalCompositeOperation='copy';
        target.drawImage(canvas,0,0);
        target.globalCompositeOperation='source-over';
      }
    };
  }

  // On machines without hardware WebGL, light the same mesh at its vertices
  // and interpolate the colors into a reusable image and depth buffer.
  const grainRandom = randomSource(4817);
  const grain = Int8Array.from({length:65536}, () => (grainRandom()-.5)*16+grainRandom()**82*43);
  function softwareRenderer(ctx) {
    let image, pixels, depth;

    function project(b,layer) {
      const limit=grid*varieties[b.type].count*stride;
      for(let ix=0;ix<limit;ix+=stride) {
        mesh[ix]=b.x+mesh[ix]*b.radius;
        mesh[ix+1]=b.y+mesh[ix+1]*b.radius;
        mesh[ix+2]+=layer;
        mesh[ix+3]*=255;
        mesh[ix+4]*=255;
        mesh[ix+5]*=255;
        mesh[ix+9]*=b.opacity*255;
      }
    }

    function rasterize(count,w,h) {
      for(let i=0;i<count;i+=3) {
        const a=indices[i]*stride, b=indices[i+1]*stride, c=indices[i+2]*stride;
        const x=mesh[a], y=mesh[a+1], bx=mesh[b], by=mesh[b+1], cx=mesh[c], cy=mesh[c+1];
        const x0=max(0,Math.ceil(min(x,bx,cx))), x1=min(w-1,max(x,bx,cx));
        const y0=max(0,Math.ceil(min(y,by,cy))), y1=min(h-1,max(y,by,cy));
        if(x0>x1 || y0>y1) continue;
        const det=(bx-x)*(cy-y)-(cx-x)*(by-y);
        if(Math.abs(det)<1e-6) continue;
        const du=(cy-y)/det, dv=(y-by)/det;
        for(let py=y0;py<=y1;py++) {
          let u=(x0-x)*du+(py-y)*(x-cx)/det;
          let v=(x0-x)*dv+(py-y)*(bx-x)/det;
          let index=py*w+x0;
          for(let px=x0;px<=x1;px++,index++,u+=du,v+=dv) {
            const q=1-u-v;
            if(q<0 || u<0 || v<0) continue;
            const z=q*mesh[a+2]+u*mesh[b+2]+v*mesh[c+2];
            if(z<=depth[index]) continue;
            depth[index]=z;
            const g=grain[index&65535], off=index*4;
            pixels[off]=q*mesh[a+3]+u*mesh[b+3]+v*mesh[c+3]+g;
            pixels[off+1]=q*mesh[a+4]+u*mesh[b+4]+v*mesh[c+4]+g;
            pixels[off+2]=q*mesh[a+5]+u*mesh[b+5]+v*mesh[c+5]+g;
            pixels[off+3]=q*mesh[a+9]+u*mesh[b+9]+v*mesh[c+9];
          }
        }
      }
    }

    function scatter(b,layer,time,amount,w,h) {
      for(let i=0;i<amount;i+=stride) {
        const x=b.x+motes[i]*b.radius, y=b.y+motes[i+1]*b.radius;
        const r=max(.8,motes[i+6]*b.radius*.55);
        const alpha=motes[i+7]*(.84+.16*sin(time*9+motes[i+8]));
        for(let py=max(0,Math.ceil(y-r));py<=min(y+r,h-1);py++) {
          for(let px=max(0,Math.ceil(x-r));px<=min(x+r,w-1);px++) {
            const p=py*w+px;
            if(layer+motes[i+2]+.014<depth[p]) continue;
            const a=alpha*max(0,1-((x-px)**2+(y-py)**2)/(r*r));
            const f=pixels[4*p+3] ? a : 1;
            for(let k=0;k<3;k++) pixels[4*p+k]=mix(pixels[4*p+k],255*motes[i+3+k],f);
            pixels[4*p+3]=max(pixels[4*p+3],a*255*b.opacity);
          }
        }
      }
    }

    return (blooms,time,target) => {
      const {width:w,height:h}=ctx.canvas;
      if(!image || image.width!==w || image.height!==h) {
        image=ctx.createImageData(w,h);
        pixels=image.data;
        depth=new Float32Array(w*h);
      }
      pixels.fill(0);
      depth.fill(-2);
      blooms.forEach((b,i) => {
        sculpt(b,time);
        const length=addPollen(b,time);
        illuminate(b,time);
        project(b,i*3);
        rasterize(rows*cols*6*varieties[b.type].count,w,h);
        scatter(b,i*3,time,length,w,h);
      });
      (target || ctx).putImageData(image,0,0);
    };
  }

  // Every path is measured at the crown. The start positions preserve the
  // arrangement of the concept on first paint and with reduced motion.
  const loopSeconds = 22;
  const tracks = [
    // side of hill, variety, desktop [x,y,size], portrait [x,y,size], phase, beats, roll, pitch, spin, drift
    ['back', 3, [.598,.364,.052], [.493,.411,.074], .65, 8, -.08,-.08,1.3,  .053],
    ['back', 4, [.420,.198,.063], [.349,.229,.079], .58, 8,  .08, .08,1.6, -.046],
    ['back', 2, [.911,.326,.108], [.765,.450,.154], .61, 7, -.14, .05,1.2, -.072],
    ['back', 1, [.271,.796,.215], [.249,.787,.230], .15, 6,  .22, .11,1.0,  .062],
    ['front', 1, [.194,.293,.173], [.227,.338,.194], .60, 7,  .23, .13,1.9, -.053],
    ['front', 0, [.745,.110,.254], [.683,.154,.266], .56, 6, -.11, .12,1.10,-.067],
    ['back', 3, [.111,.568,.071], [.125,.588,.089], .23, 8, -.20, .11,1.52,-.049],
    ['front', 5, [.818,.741,.155], [.730,.748,.160], .83, 7,  .09, .09,1.25, .055],
    ['back', 2, [.578,1.022,.122], [.547,1.014,.145], .73, 7, -.19, .08,1.85,-.012]
  ];

  // Store a drop in scene coordinates, independent of canvas resolution.
  // A swimmer can be held across any number of animation loops.
  const routes = tracks.map(()=>({ held:false, lift:0, at:0, dx:0 }));
  let liftOrder = 0;

  // Both the renderer and the displaced water use this same swimming cycle.
  function pose(trackId,t,w,h) {
    const [side,type,wide,narrow,phase,pulses,roll,pitch,spin,drift]=tracks[trackId];
    const portrait = smooth(1.36,.61,w/h);
    const unit = min(w,h) * mix(1,1.14,smooth(1.8,2.5,w/h));
    const angle=TAU*t;
    const [x0,y0,r] = wide.map((v,k)=>mix(v,narrow[k],portrait));
    const beat = phase + pulses*t;
    // Fast stroke as the corolla closes, slow glide while it reopens.
    const thrust = p => .76*sin(TAU*(p-.95))/TAU;
    const travel = t + (thrust(beat)-thrust(phase))/pulses;
    // Account for the longest hanging petal, even during a full stroke.
    // The path wraps only after the whole swimmer has cleared the frame.
    const route=routes[trackId];
    // While the hills are away, two of the distant ones pass before the text.
    const passes=(trackId===0 || trackId===3) && journey.centre>=1;
    const front=side==='front' || route.lift>0 || passes;
    const extent = 1.36*unit*r/h+.01;
    const start = route.y ?? y0;
    const span = extent + (side==='front' ? 1.10 : max(.89,y0+.025,start+.025));
    const y = route.held ? start : fract((start+extent)/span-(travel-route.at))*span-extent;
    const reach = side==='front' ? 1 : mix(.83,1,smooth(.72,.35,y));
    const bend = [.013,-.026,-.051,.024,.055,-.014,.022,.021,.006][trackId];
    const sway = drift*sin(angle) + (1-cos(angle))*bend;
    const baseX = x0 + sway + .008*sin(3*angle);
    const x = route.held ? route.x : max(.01,min(.99,baseX+route.dx));
    const radius = unit*r*reach*(1+.05*sin(angle*2));
    return {
      trackId, baseX, travel, front, type, x:w*x, y:h*y, beat, radius,
      opacity: type>=3 ? .91 : 1,
      lean: roll*cos(angle) + .14*sin(angle*2) + .072*sin(beat*TAU),
      pitch: pitch + .12*sin(angle) - .045*cos(beat*TAU),
      rotation: spin + .55*sin(angle) + .10*sin(2*angle)
    };
  }
  function animate(elapsed) {
    const t=elapsed/loopSeconds;
    const visible=[];
    for(const [i,route] of routes.entries()) {
      const b=pose(i,t,canvas.width,canvas.height);
      if(b.y+1.27*b.radius<=0) {
        // Return to the original plane and horizontal path only off screen.
        if(!route.held) {
          route.lift=0;
          route.dx=0;
        }
      } else if(b.y-.30*b.radius<canvas.height) visible.push(b);
    }
    return visible.sort((a,b)=>routes[a.trackId].lift-routes[b.trackId].lift);
  }

  // Snapshot the actual position at the instant of each stroke. Bubbles
  // already released stay put even if the flower is picked up again.
  function locateStroke(event,w,h) {
    const b=pose(event.trackId,event.time,w,h);
    const x=b.x-.73*b.radius*sin(b.lean), y=b.y+.73*b.radius*cos(b.lean);
    const power=b.opacity*smooth(b.front ? 1.09 : .83, b.front ? .92 : .66, y/h)*smooth(-.04,.085,y/h);
    Object.assign(event,{front:b.front,x,y,power,tilt:b.lean,r:b.radius});
  }
  let emissions=[], previousPhase=0;
  function strokes(w,h) {
    const events=[];
    tracks.forEach((track,i)=>{
      const [,,,,phase,beats]=track;
      for(let k=0;k<beats;k++) {
        const time=fract((k+.828-phase)/beats);
        const type=track[1];
        const event={trackId:i,time,warm:type===0 || type===4 || type===5,seed:i*831+k*173+67};
        locateStroke(event,w,h);
        events.push(event);
      }
    });
    return events;
  }
  function updateStrokes(t) {
    for(const event of emissions) {
      if(fract(t-event.time)<fract(previousPhase-event.time))
        locateStroke(event,water.width,water.height);
    }
    previousPhase=t;
  }

  // Render each botanical variety once at high resolution. Stems can then
  // bend independently without tessellating hundreds of flowers every frame.
  const flowers = new Map();
  function makeBlossom(type,name,variant) {
    const key=type+'-'+name+'-'+variant;
    if(flowers.has(key)) return flowers.get(key);
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const form=forms[name];
    const upward=name!=='bell';
    let pitch=upward ? -.40-variant*.27 : .19+variant*.16;
    if(name==='bud') pitch=-.18;
    const bloom={type, form, pitch, rotation:1.23+.73*variant, lean:0, x:64, y:64,
                 radius:55, opacity:1.03, beat:.43+variant*.1};
    softwareRenderer(tile.getContext('2d'))([bloom],type*1.67+variant*.61);
    flowers.set(key,tile);
    return tile;
  }

  const hill=scene.querySelector('.hill');
  const garden=createGarden(hill,scene.querySelector('.near'),randomSource,makeBlossom);
  const currents=createCurrents(ctx,randomSource,garden);
  const lens=createLens(scene,garden);
  let swimmers=[], drag=null, hover=null, brushPoint=null;
  function drawScene(seconds) {
    const phase=TAU*seconds/loopSeconds;
    updateStrokes(seconds/loopSeconds);
    swimmers=animate(seconds);
    draw(swimmers.filter(b=>!b.front),phase,back);
    ctx.clearRect(0,0,water.width,water.height);
    currents.draw(phase,loopSeconds,back);
    draw(swimmers.filter(b=>b.front),phase);
    lens.render();
    if(hover && !drag) updateCursor();
  }

  // Only test the actual petal mesh for swimmers close to the pointer.
  // Use the same projection for the GPU and CPU versions of the scene.
  function onPetal(b,x,y,padding) {
    const u=(x-b.x)/b.radius, v=(y-b.y)/b.radius, gap=padding/b.radius;
    if(Math.abs(u)>1.2+gap || v<-.35-gap || v>1.27+gap) return false;
    sculpt(b,TAU*elapsed/loopSeconds);
    for(let i=0;i<indices.length;i+=3) {
      const a=indices[i]*stride, c=indices[i+1]*stride, d=indices[i+2]*stride;
      const ax=mesh[a]-u, ay=mesh[a+1]-v;
      if(ax*ax+ay*ay<=gap*gap) return true;
      const cx=mesh[c]-u, cy=mesh[c+1]-v, dx=mesh[d]-u, dy=mesh[d+1]-v;
      const s=ax*cy-ay*cx, t=cx*dy-cy*dx, r=dx*ay-dy*ax;
      if((s>0 && t>0 && r>0) || (s<0 && t<0 && r<0)) return true;
    }
    return false;
  }
  function point(e) {
    const rect=scene.getBoundingClientRect();
    return {...lens.toScene((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height),
      padding:(e.pointerType==='touch' ? 12 : 3)*canvas.width/rect.width};
  }
  function pick(p) {
    const x=p.x*canvas.width, y=p.y*canvas.height;
    for(const front of [true,false]) {
      for(let i=swimmers.length-1;i>=0;i--) {
        const b=swimmers[i];
        if(b.front!==front || !onPetal(b,x,y,p.padding)) continue;
        if(!front && p.y>.44 && journey.resting && hill.getContext('2d')
          .getImageData(p.x*hill.width,p.y*hill.height,1,1).data[3]>127) return null;
        return b;
      }
    }
    return null;
  }
  function updateCursor() {
    scene.style.cursor=drag ? 'grabbing' : hover && pick(hover) ? 'grab' : '';
  }
  function redrawIfPaused() {
    if(reduced.matches && !frame) {
      garden.respond(brushPoint,0,true);
      drawScene(elapsed);
    }
  }
  scene.addEventListener('pointerdown',e=>{
    if(e.target!==scene || drag || e.button!==0 || !e.isPrimary) return;
    const p=point(e), b=pick(p);
    brushPoint=p;
    if(e.pointerType!=='mouse') redrawIfPaused();
    if(!b) return;
    const route=routes[b.trackId];
    route.held=true;
    route.x=b.x/canvas.width;
    route.y=b.y/canvas.height;
    // Keep the point that was grabbed under the pointer, including the
    // edge of a petal. The crown continues its own breathing motion.
    drag={id:e.pointerId,trackId:b.trackId,offsetX:p.x-route.x,offsetY:p.y-route.y,
          minY:min(0,route.y),maxY:max(.97,route.y)};
    scene.setPointerCapture(e.pointerId);
    updateCursor();
    e.preventDefault();
  });
  // Preserve normal page scrolling on touches outside the flowers.
  scene.addEventListener('touchstart',e=>{
    if(drag && e.cancelable) e.preventDefault();
  },{passive:false});
  function move(p) {
    const route=routes[drag.trackId];
    const x=p.x-drag.offsetX, y=p.y-drag.offsetY;
    if(!drag.moved) {
      if(Math.hypot((x-route.x)*canvas.width,(y-route.y)*canvas.height)<1) return;
      drag.moved=true;
      route.lift=++liftOrder;
    }
    route.x=max(.01,min(.99,x));
    route.y=max(drag.minY,min(drag.maxY,y));
  }
  scene.addEventListener('pointermove',e=>{
    if(!drag && e.target!==scene) { clearPointer(); return; }
    if(!e.isPrimary || (drag && drag.id!==e.pointerId)) return;
    const p=point(e);
    brushPoint=p;
    hover=e.pointerType==='mouse' ? p : null;
    if(drag) move(p);
    else updateCursor();
    redrawIfPaused();
  });
  function release(e) {
    if(!drag) {
      if(e.type==='blur' || e.type==='pointercancel' || (e.type==='pointerup' && e.pointerType!=='mouse')) clearPointer();
      return;
    }
    if(e.pointerId!=null && e.pointerId!==drag.id) return;
    const {id,trackId}=drag;
    if(e.type==='pointerup') move(point(e));
    const route=routes[trackId];
    const b=pose(trackId,elapsed/loopSeconds,canvas.width,canvas.height);
    // Subtract the current drift and stroke progress, so the next frame
    // adds only the motion that happened after release.
    route.dx=route.x-b.baseX;
    route.at=b.travel;
    route.held=false;
    drag=null;
    if(scene.hasPointerCapture(id)) scene.releasePointerCapture(id);
    hover=e.type==='pointerup' && e.pointerType==='mouse' ? point(e) : null;
    brushPoint=hover;
    redrawIfPaused();
    updateCursor();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])
    scene.addEventListener(name,release);
  function clearPointer() {
    hover=brushPoint=null;
    updateCursor();
    redrawIfPaused();
  }
  scene.addEventListener('pointerleave',clearPointer);
  window.addEventListener('blur',release);

  // A native GPU handles the silk shader. A software GPU is slower than
  // rasterizing the lit mesh directly on the CPU.
  const gl = canvas.getContext('webgl', {alpha:true, antialias:true, failIfMajorPerformanceCaveat:true});
  const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
  const software = info && /SwiftShader|llvmpipe|Software Rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  let draw, pixelBudget = 2300000;
  if (gl && !software) {
    try { draw = renderer(gl); }
    catch (error) { console.warn(error); }
  }
  let drawOnCPU = !draw;
  if (drawOnCPU) {
    if (gl) {
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas = fresh;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    draw = softwareRenderer(canvas.getContext('2d'));
    pixelBudget = 900000;
  }

  let initialized = false, resizeTimer = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let elapsed = 0, last = null, frame = 0, inView = true;
  function tick(now) {
    // Fast displays do not need more than about sixty pictures a second.
    if(last!==null && now-last<12.5) {
      frame=requestAnimationFrame(tick);
      return;
    }
    const dt=last===null ? 0 : min(.1,max(0,now-last)/1000);
    // Where less motion is asked for, the flowers still drift, but slowly.
    elapsed=(elapsed+dt*(reduced.matches ? .45 : 1))%loopSeconds;
    last = now;
    journey.update(dt);
    garden.respond(journey.resting ? brushPoint : null,dt,reduced.matches);
    drawScene(elapsed);
    frame = requestAnimationFrame(tick);
  }
  // Only the very first landscape is built in slices, behind the preloader.
  let raising=null,built='';
  const breathe=()=>new Promise(done=>{
    const timer=setTimeout(done,60);
    requestAnimationFrame(()=>setTimeout(()=>{clearTimeout(timer);done();}));
  });
  async function openGarden(...size) {
    let from=performance.now(),count=0;
    for(const _ of garden.steps(...size)) {
      count++;
      if(performance.now()-from<14) continue;
      // The number of steps hardly depends on the window.
      loading.progress(min(1,count/210));
      await breathe();
      from=performance.now();
    }
    loading.progress(1);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = null;
    if(raising===true) return;
    const {clientWidth:w,clientHeight:h} = canvas;
    if (!w || !h || document.hidden || !inView) return;
    const scale = min(max(drawOnCPU ? 1 : 1.15,devicePixelRatio),2,Math.sqrt(pixelBudget/(w*h)));
    const width = Math.round(w*scale), height = Math.round(h*scale);
    if(!initialized || canvas.width!==width || canvas.height!==height) {
      initialized = true;
      distant.width = canvas.width = width;
      distant.height = canvas.height = height;
      const resolution = min(drawOnCPU ? 1 : 1.2,scale,Math.sqrt((drawOnCPU ? 700000 : 1500000)/(w*h)));
      water.width = Math.round(w*resolution);
      water.height = Math.round(h*resolution);
      const detail = min(max(1,devicePixelRatio),1.5,Math.sqrt(2000000/(w*h)));
      const size=[Math.round(w*detail),Math.round(h*detail),tall.matches];
      if(raising===null) {
        raising=true;
        openGarden(...size).then(()=>loading.ready).then(()=>{
          raising=false;
          refresh();
          loading.reveal();
        });
      } else if(raising===false && built!==size.join()) garden.build(...size);
      built=size.join();
      previousPhase=elapsed/loopSeconds;
      emissions=strokes(water.width,water.height);
      currents.build(water.width,water.height,tall.matches,emissions);
    }
    if(raising) return;
    lens.resize();
    tick(performance.now());
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    cancelAnimationFrame(frame);
    // Some older graphics chips never give the context back. Carry on without.
    setTimeout(()=>{
      if(!gl.isContextLost() || drawOnCPU) return;
      const fresh=canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas=fresh;
      draw=softwareRenderer(canvas.getContext('2d'));
      drawOnCPU=true;
      pixelBudget=900000;
      initialized=false;
      built='';
      refresh();
    },1500);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(drawOnCPU) return;
    draw = renderer(gl);
    refresh();
  });
  reduced.addEventListener('change',refresh);
  scene.addEventListener('journey',redrawIfPaused);
  document.addEventListener('visibilitychange',refresh);
  new IntersectionObserver(([entry])=>{
    if(inView===entry.isIntersecting) return;
    inView = entry.isIntersecting;
    refresh();
  }).observe(scene);
  // Keep the current composition visible while a browser toolbar or window
  // is changing size. Rebuild the terrain once at the final dimensions.
  new ResizeObserver(()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(refresh,110);
  }).observe(scene);
  refresh();
})();
