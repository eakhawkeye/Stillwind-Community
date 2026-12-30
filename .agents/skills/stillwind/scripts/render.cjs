'use strict'
// Export one loop from a trusted, standalone Stillwind build in an isolated browser.
const fs=require('node:fs'),path=require('node:path')
const {createRequire}=require('node:module')
const {pathToFileURL}=require('node:url')
const {parseArgs}=require('node:util')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const usage='Usage: node render.cjs scene.html output.mp4 [--fps 24] [--minute 480 | --tour]'

function browserEngine(){
 for(const source of [require,createRequire(path.resolve('package.json'))]){
  try{return source('playwright').chromium}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
 }
 throw Error('Install Playwright in the scene workspace and provide Chromium. See references/verification.md.')
}

async function openScene(browser,file,lighting){
 const context=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false,deviceScaleFactor:1})
 const page=await context.newPage(),url=pathToFileURL(file).href,errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await context.route('**/*',r=>r.request().url()===url?r.continue():r.abort())
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
 await page.waitForFunction(()=>window.ready||window.swError||window.swLayerError||document.querySelector('video')?.error,null,{timeout:90000})
 const info=await page.evaluate(()=>{
  if(window.swError||window.swLayerError)throw Error(String(window.swError||window.swLayerError))
  const frame=document.querySelector('[data-sw-frame]'),video=document.querySelector('video')
  if(!frame||!(video?window.swSeekFrame:window.swSeek))throw Error('Rebuild the wallpaper with the current Stillwind skill')
  if(video?.error)throw Error('Browser cannot decode this film')
  return {width:Number(frame.dataset.swWidth),height:Number(frame.dataset.swHeight),
   seconds:video?video.duration:window.swLoopSeconds,anime:!!video,lighting:typeof window.swRenderTime==='function'}
 })
 const {width,height,seconds,anime}=info
 if(![width,height].every(n=>Number.isInteger(n)&&n>=2&&n<=16384)||!Number.isFinite(seconds)||seconds<=0)
  throw Error('Invalid scene dimensions or loop duration')
 if(lighting&&!info.lighting)throw Error('A tour or minute requires a scene with custom daylight layers')
 await page.setViewportSize({width,height})
 const buffer=anime?undefined:await page.evaluate(()=>{
  const canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2')
  return {width:g.drawingBufferWidth,height:g.drawingBufferHeight,
   requestedPercent:Number(canvas.dataset.swDefaultScale??100),actualPercent:Number(canvas.dataset.swRenderScale??100)}
 })
 if(!lighting)await page.evaluate(()=>{
  // A long offline encode must never follow the computer's wall clock.
  const source=document.querySelector('select[aria-label="Time source"]')
  if(source){source.value='off';source.dispatchEvent(new Event('change'))}
  if(window.swTime)throw Error('Could not select Original for export')
 })
 if(anime&&info.lighting)await page.waitForFunction(()=>window.swLayerReady||window.swLayerError,null,{timeout:30000})
 async function capture(time,minute){
  const data=await page.evaluate(async({time,minute,anime})=>{
   if(window.swLayerError)throw Error(String(window.swLayerError))
   if(anime){
    await window.swSeekFrame(time,minute)
    if(window.swLayerError)throw Error(String(window.swLayerError))
    return null
   }
   if(minute!==undefined)window.swPreviewMinute(minute)
   window.swSeek(time)
   const canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2')
   const scale=Number(canvas.dataset.swRenderScale??100)
   if(![100,125,150,175,200].includes(scale)||g.isContextLost()||
      g.drawingBufferWidth!==Math.round(innerWidth*scale/100)||g.drawingBufferHeight!==Math.round(innerHeight*scale/100))
    throw Error('Unavailable full-size WebGL buffer')
   return canvas.toDataURL('image/png').split(',')[1]
  },{time,minute,anime})
  if(errors.length)throw Error(errors[0])
  return anime?page.screenshot({type:'png',scale:'css'}):Buffer.from(data,'base64')
 }
 return {...info,buffer,capture}
}

async function encode(scene,file,rate,minute,tour){
 const {width,height,seconds,capture}=scene
 const [a,b=1]=rate.split('/').map(Number),fps=a/b
 if(!Number.isFinite(fps)||fps<1||fps>240)throw Error(usage)
 const frames=Math.round(seconds*fps)
 if(frames<2||Math.abs(seconds*fps-frames)>.05)throw Error('Choose a frame rate giving a whole number of frames in the loop')
 const w=width+width%2,h=height+height%2
 // Resolve supersampled Classic frames before extending an odd logical edge.
 const filters=['scale='+width+':'+height+':flags=lanczos:out_color_matrix=bt709:out_range=tv','format=yuv444p']
 if(w!==width||h!==height)filters.push('pad='+w+':'+h+':0:0','fillborders=right='+width%2+':bottom='+height%2+':mode=smear')
 filters.push('setsar=1','format=yuv420p')
 const encoder=spawn('ffmpeg',['-nostdin','-n','-xerror','-v','error','-f','image2pipe','-framerate',rate,
  '-c:v','png','-i','pipe:0','-an','-vf',filters.join(','),'-c:v','libx264','-crf','16','-preset','medium',
  '-colorspace','bt709','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 let error
 encoder.stdin.on('error',e=>{error=e})
 const done=once(encoder,'close').catch(e=>{error=e})
 try{
  for(let i=0;i<frames;i++){
   const image=await capture(i/fps,tour?1440*i/frames:minute)
   if(error||encoder.stdin.destroyed)throw error||Error('FFmpeg stopped')
   await new Promise((resolve,reject)=>encoder.stdin.write(image,e=>e?reject(e):resolve()))
  }
 }finally{encoder.stdin.end();await done}
 const [code]=await done||[]
 if(code!==0||error)throw error||Error('FFmpeg export failed')
 const probe=['-v','error','-show_entries','stream=codec_type,width,height,nb_frames','-of','json',file]
 const {streams}=JSON.parse(execFileSync('ffprobe',probe,{windowsHide:true}))
 if(streams.length!==1||streams[0].codec_type!=='video'||streams[0].width!==w||streams[0].height!==h||Number(streams[0].nb_frames)!==frames)
  throw Error('Unexpected output dimensions, streams or frame count')
 console.log({width,height,buffer:scene.buffer,encodedWidth:w,encodedHeight:h,frames,rate,tour:!!tour,minute})
}

async function main(){
 const {positionals,values}=parseArgs({allowPositionals:true,options:{
  fps:{type:'string',default:'24'},minute:{type:'string'},tour:{type:'boolean'}
 }})
 if(positionals.length!==2||!(/\.html$/i.test(positionals[0])&&/\.mp4$/i.test(positionals[1]))||
  !/^[1-9]\d{0,6}(\/[1-9]\d{0,6})?$/.test(values.fps))throw Error(usage)
 const [file,out]=positionals.map(p=>path.resolve(p))
 const minute=values.minute===undefined?undefined:Number(values.minute)
 if(minute!==undefined&&(values.tour||!/^\d{1,4}$/.test(values.minute)||minute>1439))throw Error(usage)
 if(!fs.statSync(file).isFile()||fs.existsSync(out))throw Error('Use a local HTML file and a fresh MP4 name')
 const engine=browserEngine()
 const browser=await engine.launch({headless:true,executablePath:process.env.STILLWIND_BROWSER||undefined})
 try{
  const scene=await openScene(browser,file,values.tour||minute!==undefined)
  const dir=fs.mkdtempSync(path.join(path.dirname(out),'.stillwind-')),temp=path.join(dir,'loop.mp4')
  try{
   await encode(scene,temp,values.fps,minute,values.tour)
   fs.copyFileSync(temp,out,fs.constants.COPYFILE_EXCL)
  }finally{
   if(fs.existsSync(temp))fs.unlinkSync(temp)
   fs.rmdirSync(dir)
  }
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
