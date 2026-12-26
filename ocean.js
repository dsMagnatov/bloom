'use strict';

function createCurrents(ctx, randomSource, garden) {
  const {sin,cos,PI,min,max,floor,abs,exp,sqrt}=Math;
  const TAU=2*PI, fract=x=>x-floor(x);
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp=x=>max(0,min(1,x));
  function smooth(a,b,x) {
    const q=clamp((x-a)/(b-a));
    return q*q*(3-2*q);
  }
  let w,h,unit,vertical;
  // All disturbances run on the same circular clock as the blooms.
  let strokes=[], vents=[];
  const rings=[];
  function emitters(events) {
    strokes=events;
    for(const e of strokes) {
      const rng=randomSource(e.seed);
      const count=floor(6+e.r/unit*52);
      e.drops=Array.from({length:count},(_,i)=>({
        angle:(i%2)*PI+(rng()-.5)*2.4,
        delay:rng()*.17, drag:.24+.81*rng(), diameter:.45+.91*rng()**2,
        rise:.56+.78*rng(), seed:TAU*rng()
      }));
    }
    const rng=randomSource(5496);
    const mouths=vertical ? [[.14,.71],[.35,.94],[.68,.81],[.91,.76]] :
      [[.073,.72],[.226,.82],[.345,.66],[.52,.895],[.711,.695],[.858,.835],[.951,.741]];
    vents=[];
    for(const [x,y] of mouths) {
      const count=(vertical ? 5 : 6)+floor(rng()*4);
      const base=rng();
      for(let n=0;n<count;n++) {
        const size=.17+.83*rng()**1.68;
        vents.push({
          x:x+.022*(rng()-.5), y:y+.026*rng(),
          rate: n%5===0 ? 3:2,
          delay:base+n/count+.061*rng(), bend:.047*(rng()-.42),
          phase:TAU*rng(), size, depth:.56+.34*rng()
        });
      }
    }
  }

  function pressure(t,seconds) {
    rings.length=0;
    for(const event of strokes) {
      const age=fract(t/TAU-event.time)*seconds;
      if(age>3.5 || event.power<=.03) continue;
      const {r,x,y,tilt,power}=event;
      const u=age/1.87;
      const start=smooth(0,.17,age);
      const pulse=power*start*smooth(1,.13,u);
      const spread=1-exp(-u*2.36);
      const size=r*(.52+1.08*spread);
      const cy=y+r*(.16+.44*spread);
      rings.push({event,age,u,pulse,size,cx:x-.46*r*sin(tilt)*spread,cy});
    }
  }

  // Displacement on either side of the travelling torus, including the
  // downwash in its centre. The same field carries bubbles and bends the flower stems.
  let pushX=0, pushY=0;
  function force(x,y) {
    pushX=0; pushY=0;
    for(const {cx,cy,pulse,size,event} of rings) {
      if(pulse<=0) continue;
      const r=event.r, dx=x-cx, dy=y-cy;
      if(abs(dx)>size+r || abs(dy)>r) continue;
      const px=dx/r, py=dy/r;
      const front=sqrt(px*px+py*py*4)-size/r;
      // Feather the limits of the current so that a bubble crossing
      // the edge of a pulse has no discontinuity in position or velocity.
      const strength=pulse*smooth(1,.34,abs(px)-size/r)*smooth(1,.74,abs(py));
      const kick=exp(-front*front*4.8)*strength;
      pushX+=r*(.19*px*kick+.055*strength*px*exp(-py*py*6));
      pushY+=r*(.36*py*kick+.22*strength*exp(-2*px*px-5*py*py));
    }
  }
  function flow(f,y) {
    force(f*w,y*h);
    return pushX/unit*6;
  }

  function bubble(ctx,x,y,r,alpha,phase) {
    if(alpha<.015 || y<0 || x<-r || x>w+r) return;
    if(r<1.67) {
      ctx.globalAlpha=alpha*.96;
      ctx.fillStyle='#fffbe9';
      ctx.beginPath();
      ctx.arc(x,y,max(.45,r*.81),0,TAU);
      ctx.fill();
      return;
    }
    ctx.save();
    ctx.translate(x,y);
    const wobble=.032*sin(phase);
    ctx.scale(r*(1+wobble),r*(.98-wobble));
    ctx.globalAlpha=alpha;
    const glass=ctx.createRadialGradient(-.1,-.08,0,0,0,1);
    glass.addColorStop(0,'#fff6fa0e');
    glass.addColorStop(.57,'#ef8cb41b');
    glass.addColorStop(.81,'#a664bb44');
    glass.addColorStop(.90,'#e7bdf692');
    glass.addColorStop(1,'#fffddaef');
    ctx.strokeStyle='#91599b65';
    ctx.lineWidth=.13;
    ctx.beginPath();
    ctx.arc(0,0,1,0,TAU);
    ctx.stroke();
    ctx.fillStyle=glass;
    ctx.beginPath();
    ctx.arc(0,0,1,0,TAU);
    ctx.fill();
    ctx.lineCap='round';
    ctx.lineWidth=.10+.31/r;
    ctx.strokeStyle='#ffffffdf';
    ctx.beginPath();
    ctx.arc(0,0,.86,3.56,4.88);
    ctx.stroke();
    ctx.strokeStyle='#c8faf7f5';
    ctx.beginPath();
    ctx.arc(0,0,.79,.51,1.92);
    ctx.stroke();
    ctx.fillStyle='#fff9d8';
    ctx.beginPath();
    ctx.ellipse(-.44,-.51,.245,.126,-.61,0,TAU);
    ctx.fill();
    ctx.restore();
  }

  function streams(t) {
    for(const p of vents) {
      const progress=fract(p.delay+p.rate*t/TAU);
      const phase=t*(p.rate*4)+p.phase;
      const start=smooth(0,.065,progress);
      const x=w*(p.x+p.bend*progress+(.004+.024*progress)*sin(phase*.5)
        +.004*sin(phase*1.5+p.phase));
      const y=h*(p.y-progress*(p.y-.025)-.009*sin(phase));
      force(x,y);
      const radius=(vertical ? 1.27:1)*unit*(.0018+.011*p.size**1.55)
        *(.86+.34*progress)*(.53+.47*start);
      bubble(ctx,x+pushX,y+pushY,radius,start*smooth(1,.85,progress)*p.depth,phase);
    }
    ctx.globalAlpha=1;
  }

  function wake(ctx,t,front) {
    for(const {event:e,age,u,pulse,size,cx,cy} of rings) {
      if(e.front!==front) continue;
      const {x,y,tilt,r,power}=e;
      if(pulse>0) {
        ctx.save();
        ctx.translate(cx,cy);
        ctx.rotate(.76*tilt+.07*sin(t*2+e.seed));
        const fade=pulse*(.32+.63*smooth(.042,.204,r/unit));
        // The water reflects in short arcs. The two fronts leave the bell
        // together, then separate and dissipate at slightly different speeds.
        for(let j=0;j<2;j++) {
          const rx=size*(1-.19*j);
          const ry=rx*(.183+.068*exp(-3*u));
          const offset=r*.086*j;
          const roll=sin(e.seed)*.4+.18*age;
          ctx.lineCap='round';
          for(let n=0;n<2;n++) {
            const a=n*PI-.1+roll, b=a+2.48+.44*cos(e.seed+n);
            const hue=e.warm && n===0?'#fff0be':'#fff3ff';
            ctx.beginPath();
            for(let i=0;i<=26;i++) {
              const s=mix(a,b,i/26);
              const flow=.025*sin(6*s+age*3+e.seed)+.026*cos(3*s+e.seed+age);
              const u=rx*cos(s)*(1+flow), v=ry*sin(s)+offset+rx*flow*.34;
              if(i===0) ctx.moveTo(u,v);
              else ctx.lineTo(u,v);
            }
            ctx.strokeStyle=hue;
            ctx.lineWidth=max(.95,r*.041);
            ctx.globalAlpha=.065*fade/(1+j);
            ctx.stroke();
            const iridescence=ctx.createLinearGradient(-rx,0,rx,0);
            iridescence.addColorStop(0,hue+'13');
            iridescence.addColorStop(.20,hue+'d9');
            iridescence.addColorStop(.49,hue+'35');
            iridescence.addColorStop(.71,hue+'ef');
            iridescence.addColorStop(1,hue+'0a');
            ctx.strokeStyle=iridescence;
            ctx.lineWidth=max(.77,r*.009);
            ctx.globalAlpha=.67*fade/(1+j);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      for(const drop of e.drops) {
        const dt=age-drop.delay;
        if(dt<=0) continue;
        const fade=power*smooth(0,.22,dt)*smooth(3.17,1.16,dt)*smooth(0,.087,r/unit);
        if(fade<.015) continue;
        const impulse=1-exp(-dt*2.8);
        const spread=.49+drop.drag*.81*impulse;
        const dx=cos(drop.angle)*spread;
        const dy=.14+sin(drop.angle)*spread*.24+.54*impulse*drop.drag
          -.30*dt*dt*drop.rise/(.82+dt);
        const bx=x+r*(dx*cos(tilt)-dy*sin(tilt)+.052*sin(dt*5+drop.seed));
        const by=y+r*(dy*cos(tilt)+dx*sin(tilt));
        const radius=(.5+r*.021)*drop.diameter;
        bubble(ctx,bx,by,radius,fade*(.79+.16*sin(drop.seed+dt)),drop.seed+dt*6);
      }
    }
    ctx.globalAlpha=1;
  }

  function build(width,height,isTall,events) {
    w=width; h=height; unit=min(w,h); vertical=isTall;
    emitters(events);
  }
  function draw(t,seconds,back) {
    pressure(t,seconds);
    // A distant swimmer's bubbles emerge from behind the same grass.
    back.save();
    back.scale(back.canvas.width/w,back.canvas.height/h);
    wake(back,t,false);
    back.restore();
    garden.sway(ctx,t,flow);
    wake(ctx,t,true);
    streams(t);
  }
  return {build, draw};
}
