'use strict'
// node pack.cjs manifest.json wallpaper.html
const fs=require('node:fs'),path=require('node:path')
const [input,out]=process.argv.slice(2)
if(!input||!out||path.extname(out).toLowerCase()!=='.html')throw Error('Usage: node pack.cjs scene.json wallpaper.html')
if(fs.existsSync(out)||fs.existsSync(out.slice(0,-5)+'.assets'))throw Error('Use a fresh output name')
const local=require('./paths.cjs')(input),read=f=>fs.readFileSync(local(f))
const m=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,''))
if(typeof m.title!=='string'||!m.title.trim()||typeof m.id!=='string'||!/^[a-z0-9-]+$/.test(m.id))
 throw Error('Supply title and lowercase URL-safe id')
if(![m.textures,m.controls].every(o=>o&&typeof o==='object'&&!Array.isArray(o)))
 throw Error('Supply textures and controls as objects')
if(m.daylight!==undefined&&typeof m.daylight!=='boolean')throw Error('Use a boolean for daylight')
const audio=require('./audio.cjs')(m)
if(m.audioMask!==undefined||m.layers!==undefined)throw Error('For Classic, put masks in textures and sample them in paint()')
const keys=Object.keys(m.textures),controls=Object.keys(m.controls)
const params={...m.controls,drift:'Screen drift',tone:'Color variation',...audio.controls}
const {renderScale}=m
if(renderScale!==undefined){
 if(![100,125,150,175,200].includes(renderScale))throw Error('Use renderScale 100, 125, 150, 175 or 200')
 if([...keys,...controls].includes('swRenderScale'))throw Error('Reserve swRenderScale for the Render scale slider')
 params.swRenderScale='Render scale'
}
if(keys.length<2||keys.length>16||!controls.length)throw Error('Supply 2–16 textures and at least one control')
if(Object.keys(params).length>16)throw Error('Use at most 16 controls including drift, tone and audio')
for(const [key,label] of Object.entries(m.controls)){
 if(!/^[A-Za-z]\w{0,31}$/.test(key)||typeof label!=='string'||!label.trim()||label.length>64||/[\x00-\x1f\x7f-\x9f{]/.test(label))
  throw Error('Use property keys up to 32 characters and plain labels up to 64 characters')
}
const lighting=['swHour','swAltitude','swDaylight','swStrength']
const ids=[...keys,...controls,'size','swBuffer','t','frag','drift','tone','swLevel','swBass','swMids','swTreble',...lighting]
if(new Set(ids).size!==ids.length||ids.some(k=>!/^[A-Za-z_]\w*$/.test(k)||/^gl_|__/.test(k)))
 throw Error('Use unique GLSL identifiers distinct from built-in uniforms')
const seconds=m.seconds??24
if(!(seconds>0&&Number.isFinite(seconds)))throw Error('Invalid loop duration')
// Reject oversized assets before allocating their base64 copies. Check exact UTF-8 bytes below.
const limit=128*1024*1024
const tooLarge='Stillwind allows 128 MiB of HTML and assets. Compress PNGs or combine masks before rebuilding.'
const bytes=f=>fs.statSync(local(f)).size
if(keys.reduce((total,k)=>total+4*Math.ceil(bytes(m.textures[k])/3),bytes(m.shader))>limit)throw Error(tooLarge)
let width,height
const images=keys.map(k=>{
 const b=read(m.textures[k])
 if(b.length<33||b.toString('hex',0,16)!=='89504e470d0a1a0a0000000d49484452')throw Error('Expected PNG for '+k)
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20)
 if(![w,h].every(n=>n>=2&&n<=16384))throw Error('Use dimensions from 2 to 16384 for '+k)
 if(width&&(width!==w||height!==h))throw Error('Layer dimensions differ for '+k)
 // All layers have the same dimensions. Check the full decoded estimate
 // before allocating even the first base64 copy, including repeated masks.
 if(!width){
  const pixels=w*h*keys.length
  if(w*h>100000000)throw Error('Limit each texture to 100 million pixels. Reduce the source resolution.')
  if(pixels>256000000)throw Error('Limit combined textures to 256 million pixels. Combine masks or reduce resolution.')
  if(pixels>64000000)console.warn('One RGBA copy of these textures would use about '+Math.round(pixels*4/1048576)+
   ' MiB. Consider a lower-resolution version for constrained devices.')
 }
 width=w;height=h
 return 'data:image/png;base64,'+b.toString('base64')
})
if((m.width!==undefined||m.height!==undefined)&&(m.width!==width||m.height!==height))
 throw Error('Prepare all textures at the requested width and height before packing')
const floats=[...controls,'drift','tone',...Object.keys(audio.controls),...(m.daylight?lighting:[])]
const glsl='#version 300 es\nprecision highp float;\nuniform highp sampler2D '+keys.join(',')+
 ';\nuniform vec2 size,swBuffer;\nuniform float t,'+floats.join(',')+';\nout vec4 frag;\n'+
 read(m.shader).toString('utf8').replace(/^\uFEFF/,'')+String.raw`
void main(){
 vec2 uv=gl_FragCoord.xy/swBuffer; uv.y=1.-uv.y;
 vec2 p=((uv-.5)*(1.-.008*drift)+.5+drift*vec2(.0026*sin(t)+.00055*sin(2.*t),.0029*cos(2.*t+.3)+.0006*sin(3.*t)))*size;
 vec3 c=paint(p);
 float light=.025*sin(2.*t+4.7*uv.x-uv.y)+.016*cos(t+1.7*uv.y);
 float hue=sin(t+3.7*uv.x+2.*uv.y);
 c+=tone*((c+.11)*light+vec3(.012,.002,-.014)*hue*(c+.14));
 frag=vec4(clamp(c,0.,1.),1.);
}`
function play({title,id,keys,params,images,width,height,glsl,seconds,daylight,audio,renderScale}){
 const el=k=>document.querySelector(k),canvas=el('canvas'),panel=el('aside')
 document.title=el('strong').textContent=title
 canvas.width=width;canvas.height=height
 canvas.dataset.swFrame='';canvas.dataset.swWidth=width;canvas.dataset.swHeight=height
 const g=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false})
 function fail(reason){window.swError=panel.textContent=String(reason);panel.hidden=false;throw Error(reason)}
 if(!g)fail('Enable WebGL 2 and hardware acceleration.')
 if(Math.max(width,height)>g.getParameter(g.MAX_TEXTURE_SIZE))fail('Image exceeds GPU texture size.')
 let prog=g.createProgram()
 function add(kind,text){
  const sh=g.createShader(kind);g.shaderSource(sh,text);g.compileShader(sh)
  if(!g.getShaderParameter(sh,g.COMPILE_STATUS))fail(g.getShaderInfoLog(sh))
  g.attachShader(prog,sh)
 }
 add(g.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
 add(g.FRAGMENT_SHADER,glsl);g.linkProgram(prog)
 if(!g.getProgramParameter(prog,g.LINK_STATUS))fail(g.getProgramInfoLog(prog))
 g.useProgram(prog)
 const loc=k=>g.getUniformLocation(prog,k),clock=loc('t'),sliders=Object.create(null),legacy='stillwind.'+id+'.'
 const prefix=window.swPreference?.(legacy)??legacy
 const scaleKey=renderScale===undefined?null:'swRenderScale'
 if(scaleKey)canvas.dataset.swDefaultScale=renderScale
 const initial=k=>k===scaleKey?renderScale:k==='drift'||k==='tone'?0:100
 const levels=Object.create(null),meter=audio?stillwindAudio(90):null
 const channels=audio==='level'?{swLevel:'level'}:audio==='bands'?{swBass:'bass',swMids:'mids',swTreble:'treble'}:{}
 const signals=Object.entries(channels).map(([k,name])=>[loc(k),name])
 g.uniform2f(loc('size'),width,height)
 const paced=window.swPreferredFPS?.(60)
 let elapsed=0,last=0,paused=false
 window.ready=false
 window.swLoopSeconds=seconds
 function draw(){
  if(!window.ready||g.isContextLost())return
  if(meter){
   const sample=paused?null:meter.sample(levels)
   for(const [u,name] of signals)g.uniform1f(u,sample?.[name]??0)
  }
  g.uniform1f(clock,elapsed*2*Math.PI/(seconds*1000))
  g.drawArrays(g.TRIANGLES,0,3);window.swRendered?.()
 }
 // Export one exact phase, independent of wall time. Read back in this same task.
 window.swSeek=value=>{
  if(!window.ready||!Number.isFinite(value))throw Error('Wait for ready, then seek in seconds')
  paused=true;meter?.reset()
  const phase=value%seconds
  elapsed=(phase<0?phase+seconds:phase)*1000
  draw()
 }
 if(daylight){
  const hour=loc('swHour'),altitude=loc('swAltitude'),day=loc('swDaylight'),strength=loc('swStrength')
  if(!strength||!(hour||altitude||day))fail('Use swStrength and a lighting uniform in paint()')
  window.swRenderTime=time=>{
   g.uniform1f(hour,time?.hour??12);g.uniform1f(altitude,time?.elevation??60)
   g.uniform1f(day,time?.daylight??1);g.uniform1f(strength,time?.strength??0)
   draw()
  }
 }
 // Only the drawing buffer changes. The host can constrain playback size.
 const viewport=g.getParameter(g.MAX_VIEWPORT_DIMS)
 const limit=Math.min(g.getParameter(g.MAX_TEXTURE_SIZE),g.getParameter(g.MAX_RENDERBUFFER_SIZE))
 function resize(){
  if(g.isContextLost())return
  const slider=scaleKey&&sliders[scaleKey]
  let scale=slider?Number(slider.value):100
  for(;;){
   const w=Math.round(width*scale/100),h=Math.round(height*scale/100)
   const [x,y]=window.swRenderSize?.(w,h)??[w,h]
   if(x<=Math.min(limit,viewport[0])&&y<=Math.min(limit,viewport[1])&&x>0&&y>0){
    if(canvas.width!==x)canvas.width=x
    if(canvas.height!==y)canvas.height=y
    if(g.drawingBufferWidth===x&&g.drawingBufferHeight===y){
     g.viewport(0,0,x,y);g.uniform2f(loc('swBuffer'),x,y)
     if(slider){
      canvas.dataset.swRenderScale=scale
      slider.value=scale
      slider.nextElementSibling.textContent=scale+'%'
     }
     draw();return
    }
   }
   if(scale<=100)fail('WebGL buffer unavailable at requested size')
   scale-=25
  }
 }
 addEventListener('stillwind:drift',()=>{g.uniform1f(loc('drift'),window.swUseSceneDrift===false?0:levels.drift);draw()})
 for(const [k,name] of Object.entries(params)){
  const l=document.createElement('label'),i=document.createElement('input'),v=document.createElement('output')
  l.textContent=name;l.append(i,v);el('section').append(l);sliders[k]=i
  const scaling=k===scaleKey
  Object.assign(i,{type:'range',min:scaling?100:0,max:scaling?200:Object.hasOwn(channels,k)?100:180,step:scaling?25:1,value:initial(k)})
  i.setAttribute('aria-label',name)
  try{i.value=localStorage.getItem(window.swPreference?.(legacy+k)??prefix+k)??initial(k)}catch{}
  const u=loc(k);if(!scaling&&u===null)fail('Unused control '+name)
  function update(){
   if(scaling){if(window.ready)resize();return}
   levels[k]=i.value/100
   if(k==='drift')window.swSceneDrift=levels.drift>0
   if(!Object.hasOwn(channels,k))g.uniform1f(u,k==='drift'&&window.swUseSceneDrift===false?0:levels[k])
   v.textContent=i.value+'%';draw()
  }
  i.oninput=()=>{update();try{localStorage.setItem(prefix+k,i.value)}catch{}}
  update()
 }
 window.swRegisterProperties?.(1,Object.entries(params).map(([key,label])=>({key,label,element:sliders[key],initial:initial(key)})))
 addEventListener('stillwind:resize',resize)
 onstorage=e=>{if(e.key?.startsWith(prefix)){const k=e.key.slice(prefix.length),i=sliders[k];if(i){i.value=e.newValue??initial(k);i.oninput()}}}
 onkeydown=e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  switch(e.key.toLowerCase()){
   case 'h':panel.hidden=!panel.hidden;break
   case ' ':e.preventDefault();paused=!paused;meter?.reset();last=performance.now();draw();break
   case 'r':for(const [k,i] of Object.entries(sliders)){i.value=initial(k);i.oninput()}break
   case 'f':if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{});break
  }}
 canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 function tick(now){
  if(paused||document.hidden)last=now
  else if(paced||now-last>=14||window.swFps>0&&window.swFps<=60){elapsed=(elapsed+Math.min(100,now-last))%(seconds*1000);last=now;draw()}
  requestAnimationFrame(tick)
 }
 Promise.all(images.map(async(src,j)=>{
  const im=new Image();im.src=src;await im.decode()
  if(im.naturalWidth!==width||im.naturalHeight!==height)fail('Decoded dimensions differ for '+keys[j])
  g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,g.createTexture())
  for(const p of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,p,g.CLAMP_TO_EDGE)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,im);g.uniform1i(loc(keys[j]),j)
 })).then(()=>{if(g.getError()!==g.NO_ERROR)fail('Texture upload failed');window.ready=true;resize();last=performance.now();requestAnimationFrame(tick)}).catch(fail)
}
const data=JSON.stringify({title:m.title,id:m.id,keys,params,images,width,height,glsl,seconds,renderScale,
 daylight:m.daylight,audio:m.audio}).replace(/</g,'\\u003c')
const body=audio.script+'\n('+play.toString()+')('+data+')'
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><title>Stillwind</title>
${audio.meta}
<style>body{margin:0;overflow:hidden;background:#070c15}canvas{position:fixed;inset:0;width:100%;height:100%;object-fit:contain}
aside{position:fixed;bottom:4%;left:3%;background:#0e1624ef;border:1px solid #9bdbc055;border-radius:14px;color:#edfaff;padding:18px;max-height:85vh;overflow:auto;max-width:90vw;box-sizing:border-box;font:14px system-ui}
label{display:grid;grid-template-columns:1fr minmax(65px,130px) 42px;align-items:center;gap:10px;margin:10px 0}
output,small{color:#91e7cb}input{accent-color:#91e7cb;width:100%}</style>
<canvas></canvas><aside hidden><strong></strong><section></section><small>H Controls · Space Pause · R Reset · F Fullscreen</small></aside>
<script>`+body+'</script><script>'+fs.readFileSync(path.join(__dirname,'../assets/time.js'),'utf8')+'</script></html>'
if(Buffer.byteLength(page)>limit)throw Error(tooLarge)
fs.mkdirSync(path.dirname(out),{recursive:true})
fs.writeFileSync(out,page,{flag:'wx'})
console.log(width,height,keys.length,'textures',Object.keys(params).length,'controls')
