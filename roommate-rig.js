/* Lightweight cut-out rigs for the existing original roommate illustrations.
 * Coordinates are in the original PNG viewBox; the source artwork is never modified.
 */
(() => {
  'use strict';
  const svgNS='http://www.w3.org/2000/svg';
  const rigs={
    claude:{
      size:[384,363],
      parts:[
        // Both forearms hold the book; the book and hands move as one joint.
        {name:'book-hands',motion:'read',pivot:[195,211],path:'M143 178 L187 160 L202 164 L210 180 L222 174 L240 175 Q263 182 271 205 L270 225 L261 247 Q239 266 216 260 L195 251 Q177 265 152 259 L131 251 L118 238 L126 218 L143 197 Z'}
      ],
      eyes:[
        {cover:'M143 119 Q147 108 160 108 Q174 110 176 123 Q172 135 160 136 Q148 137 143 128 Z',line:'M145 121 Q158 130 172 120',color:'#ffdcc5'},
        {cover:'M201 105 Q209 92 223 93 Q232 95 234 106 Q230 119 216 120 Q205 118 201 111 Z',line:'M203 107 Q216 114 230 102',color:'#ffe0cb'}
      ],
      mouth:{cover:'M180 131 Q193 128 205 132 L205 146 Q194 151 181 144 Z',line:'M185 137 Q194 145 201 134',color:'#ffe1cb'},
      blush:[[150,139,7,3],[224,124,7,3]],ink:'#854c39'
    },
    gpt:{
      size:[256,384],
      // GPT is a seated character. An intact texture is continuously
      // deformed below instead of cutting the legs off at the knees.
      parts:[],
      eyes:[
        {cover:'M99 139 Q104 129 115 128 Q125 132 125 143 Q121 153 110 153 Q101 149 99 143 Z',line:'M101 140 Q111 149 123 139',color:'#ffdfd8'},
        {cover:'M140 129 Q146 118 158 119 Q168 121 169 132 Q164 144 153 145 Q143 141 140 134 Z',line:'M142 130 Q153 138 166 126',color:'#ffdfd8'}
      ],
      mouth:{cover:'M124 148 Q137 144 147 150 L146 160 Q138 164 128 160 Z',line:'M128 153 Q136 160 143 151',color:'#ffe1dc'},
      blush:[[103,153,5,2.5],[161,144,6,2.4]],ink:'#86536a'
    },
    deepseek:{
      size:[270,384],
      parts:[
        {name:'left-hand',motion:'wave-left',pivot:[88,222],path:'M79 218 Q89 213 95 225 L91 242 L83 258 L79 272 L72 279 L65 274 L64 265 L72 253 L74 237 Z'},
        {name:'right-hand',motion:'wave-right',pivot:[178,222],path:'M166 217 Q177 214 184 226 L188 243 L194 255 L202 265 L198 278 L190 280 L182 270 L177 257 L169 243 Z'},
        {name:'left-foot',motion:'step-left',pivot:[111,328],path:'M96 324 L126 324 L126 338 Q126 353 109 352 Q97 352 98 341 Z'},
        {name:'right-foot',motion:'step-right',pivot:[145,329],path:'M132 325 L160 325 L161 340 Q163 350 149 352 Q136 353 132 343 Z'}
      ],
      eyes:[
        {cover:'M80 169 Q84 155 99 154 Q112 155 117 171 Q114 187 100 189 Q86 187 82 178 Z',line:'M82 171 Q98 181 114 170',color:'#ffe7de'},
        {cover:'M140 169 Q146 155 159 154 Q173 156 178 169 Q175 185 161 189 Q147 187 142 178 Z',line:'M142 171 Q158 181 175 169',color:'#ffe7de'}
      ],
      mouth:{cover:'M120 190 Q130 188 140 191 L140 201 L120 201 Z',line:'M123 195 Q130 201 137 194',color:'#ffe8df'},
      blush:[[88,190,6,2.6],[169,190,6,2.6]],ink:'#98685f'
    }
  };

  function node(tag,attrs={}){
    const el=document.createElementNS(svgNS,tag);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));
    return el;
  }
  // A smooth inverse displacement field animates the intact GPT artwork.
  // Every joint is anchored by fading its displacement to zero near the root.
  // There are no detached cutouts, missing pixels, or exposed mask seams.
  function mountGPTMesh(button,svg,artwork,source){
    const W=192,H=288;
    const canvas=document.createElement('canvas');
    canvas.className='gpt-continuous-art';
    canvas.width=W;canvas.height=H;
    canvas.style.cssText='display:block;width:100%;height:100%';
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return;
    ctx.drawImage(source,0,0,W,H);
    const original=ctx.getImageData(0,0,W,H);
    const frame=ctx.createImageData(W,H);
    const src=original.data,out=frame.data;
    // Premultiply before interpolation to preserve the transparent edges.
    const rgba=new Float32Array(src.length);
    for(let i=0;i<src.length;i+=4){
      const a=src[i+3]/255;
      rgba[i]=src[i]*a;rgba[i+1]=src[i+1]*a;rgba[i+2]=src[i+2]*a;rgba[i+3]=src[i+3];
    }
    const smooth=(a,b,x)=>{
      const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
      return t*t*(3-2*t);
    };
    const windowed=(x,lo,a,b,hi)=>smooth(lo,a,x)*(1-smooth(b,hi,x));
    const pixels=[];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const u=x*256/W,v=y*384/H;
      // Both legs share their upper roots with the continuous dress.
      const legRoot=smooth(273,333,v);
      const leftLeg=legRoot*windowed(u,75,102,116,132);
      const rightLeg=legRoot*windowed(u,116,133,145,164);
      const span=windowed(v,163,192,229,260);
      const leftWing=span*(1-smooth(16,84,u));
      const rightWing=span*smooth(176,244,u);
      const hands=windowed(u,75,105,151,182)*windowed(v,166,193,248,278);
      if(leftLeg+rightLeg+leftWing+rightWing+hands>.0005){
        pixels.push({x,y,i:(y*W+x)*4,l:leftLeg,r:rightLeg,wl:leftWing,wr:rightWing,h:hands});
      }
    }
    const foreign=node('foreignObject',{x:0,y:0,width:256,height:384,'aria-hidden':'true'});
    foreign.append(canvas);
    artwork.after(foreign);
    artwork.setAttribute('visibility','hidden');
    const actor=button.closest('.hero-roommate-node');
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const current=new Float32Array(7);
    let last=0,drawn=0,phase=0,neutral=true;
    function sample(x,y,i){
      if(x<0||y<0||x>W-1||y>H-1){
        out[i]=out[i+1]=out[i+2]=out[i+3]=0;return;
      }
      const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(x0+1,W-1),y1=Math.min(y0+1,H-1);
      const fx=x-x0,fy=y-y0;
      const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy;
      const a=(y0*W+x0)*4,b=(y0*W+x1)*4,c=(y1*W+x0)*4,d=(y1*W+x1)*4;
      const alpha=rgba[a+3]*w00+rgba[b+3]*w10+rgba[c+3]*w01+rgba[d+3]*w11;
      if(alpha<.25){out[i]=out[i+1]=out[i+2]=out[i+3]=0;return;}
      const k=255/alpha;
      for(let ch=0;ch<3;ch++)out[i+ch]=k*(rgba[a+ch]*w00+rgba[b+ch]*w10+rgba[c+ch]*w01+rgba[d+ch]*w11);
      out[i+3]=alpha;
    }
    function render(){
      out.set(src);
      for(const p of pixels){
        const dx=p.l*current[0]+p.r*current[1]+p.wl*current[4]-p.wr*current[4]+p.h*current[6];
        const dy=p.l*current[2]+p.r*current[3]+p.wl*current[5]+p.wr*current[5]+p.h*current[6]*.48;
        sample(p.x-dx,p.y-dy,p.i);
      }
      ctx.putImageData(frame,0,0);
    }
    function animate(now){
      if(!canvas.isConnected)return;
      requestAnimationFrame(animate);
      const dt=last?Math.min(70,now-last):0;last=now;
      if(preference.matches){
        if(!neutral){ctx.putImageData(original,0,0);current.fill(0);neutral=true;}
        return;
      }
      if(document.hidden||actor.hidden||actor.closest('.is-motion-paused'))return;
      phase+=dt/1000;
      if(now-drawn<1000/30)return;
      const elapsed=drawn?Math.min(65,now-drawn):33;drawn=now;
      const action=actor.dataset.action||'idle';
      const moving=action==='walk'||action==='run';
      const flying=action==='fly';
      const jumping=action==='jump';
      const greeting=actor.classList.contains('rig-reacting');
      // Seated legs keep a coordinated, small swing instead of trying to
      // reproduce an upright gait from artwork drawn in a sitting pose.
      const pace=action==='run'?1.65:action==='walk'?1:flying?1.1:.7;
      const swing=Math.sin(phase*Math.PI*2*pace);
      const flutter=Math.sin(phase*Math.PI*2*(flying?1.4:moving?1:.56));
      const leg=moving?3.2:flying?2.3:jumping?2:1.45;
      const goal=[
        leg*swing, -leg*swing*.72,
        (moving?3.3:1.7)*swing-(jumping?3:0),
        -(moving?2.8:1.35)*swing-(jumping?3:0),
        flutter*(flying?2.1:1.1),
        flutter*(flying?5.4:2.1),
        Math.sin(phase*Math.PI*2*(greeting?1.7:.65))*(greeting?3.2:1.1)
      ];
      const ease=1-Math.exp(-elapsed/95);
      for(let i=0;i<current.length;i++)current[i]+=(goal[i]-current[i])*ease;
      neutral=false;
      render();
    }
    requestAnimationFrame(animate);
  }
  function mount(button,id,rig){
    const fallback=button.querySelector('img');
    if(!fallback)return;
    const [w,h]=rig.size, prefix='yubai-rig-'+id;
    const svg=node('svg',{class:'hero-roommate-rig',viewBox:'0 0 '+w+' '+h,'aria-hidden':'true',focusable:'false',preserveAspectRatio:'xMidYMid meet'});
    const defs=node('defs');
    const image=node('image',{id:prefix+'-image',width:w,height:h});
    const mask=node('mask',{id:prefix+'-base-mask',maskUnits:'userSpaceOnUse',x:0,y:0,width:w,height:h});
    mask.setAttribute('mask-type','luminance');
    mask.append(node('rect',{width:w,height:h,fill:'white'}));
    defs.append(image,mask);
    for(const part of rig.parts){
      const clip=node('clipPath',{id:prefix+'-'+part.name,clipPathUnits:'userSpaceOnUse'});
      clip.append(node('path',{d:part.path}));
      mask.append(node('path',{d:part.path,fill:'black'}));
      defs.append(clip);
    }
    const artwork=node('use',{href:'#'+prefix+'-image',...(rig.parts.length?{mask:'url(#'+prefix+'-base-mask)'}:{})});
    svg.append(defs,artwork);
    for(const part of rig.parts){
      const group=node('g',{class:'rig-part','data-motion':part.motion,'data-part':part.name});
      group.style.setProperty('--pivot-x',part.pivot[0]+'px');
      group.style.setProperty('--pivot-y',part.pivot[1]+'px');
      group.append(node('use',{href:'#'+prefix+'-image','clip-path':'url(#'+prefix+'-'+part.name+')'}));
      svg.append(group);
    }
    const blink=node('g',{class:'rig-blink'});
    for(const eye of rig.eyes){
      blink.append(node('path',{d:eye.cover,fill:eye.color}),
        node('path',{d:eye.line,fill:'none',stroke:rig.ink,'stroke-width':3.2,'stroke-linecap':'round','stroke-linejoin':'round'}));
    }
    const smile=node('g',{class:'rig-smile'});
    smile.append(node('path',{d:rig.mouth.cover,fill:rig.mouth.color}),
      node('path',{d:rig.mouth.line,fill:'none',stroke:rig.ink,'stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round'}));
    const blush=node('g',{class:'rig-blush'});
    for(const [cx,cy,rx,ry] of rig.blush)blush.append(node('ellipse',{cx,cy,rx,ry,fill:'#f7a2a7'}));
    svg.append(blink,smile,blush);
    // Keep the original image as a fallback if the SVG cannot load.
    svg.setAttribute("hidden","");
    fallback.before(svg);
    let finished=false;
    function show(){
      if(finished)return;
      finished=true;
      fallback.hidden=true;
      svg.removeAttribute("hidden");
      button.classList.add('has-rig');
      if(id==='gpt'){
        const mesh=()=>{
          // If canvas is unavailable, leave the original intact artwork visible.
          try{mountGPTMesh(button,svg,artwork,fallback);}catch(error){console.warn('GPT mesh unavailable; using original art',error);}
        };
        if(fallback.complete&&fallback.naturalWidth)mesh();
        else fallback.addEventListener('load',mesh,{once:true});
      }
    }
    image.addEventListener('load',show,{once:true});
    image.addEventListener('error',()=>{
      finished=true;
      fallback.hidden=false;
      button.classList.remove('has-rig');
      svg.remove();
    },{once:true});
    image.setAttribute('href',fallback.getAttribute('src'));
    // The source PNG is already in the browser cache; do not wait on SVG load
    // on engines that omit a load event for cached SVG image elements.
    if(fallback.complete&&fallback.naturalWidth)requestAnimationFrame(show);
    else fallback.addEventListener('load',()=>requestAnimationFrame(show),{once:true});
  }

  const actors=new Map();
  document.querySelectorAll('#hero-roommates .hero-roommate-node').forEach(actor=>{
    const id=actor.dataset.roommate;
    if(!Object.hasOwn(rigs,id))return;
    actors.set(id,actor);
    mount(actor.querySelector('.hero-roommate-button'),id,rigs[id]);
  });
  const timers=new Map();
  window.addEventListener('yubai:roommate-line',({detail})=>{
    const actor=actors.get(detail?.id);
    if(!actor)return;
    clearTimeout(timers.get(actor));
    actor.classList.remove('rig-reacting');
    // Restart the short gesture even if the same character speaks twice.
    void actor.offsetWidth;
    actor.classList.add('rig-reacting');
    timers.set(actor,setTimeout(()=>actor.classList.remove('rig-reacting'),1500));
  });
})();
