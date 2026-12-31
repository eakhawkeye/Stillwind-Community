'use strict'
// Launched by ExportJob.exe. The parent writes the request after assigning the job.
const fs=require('node:fs'),path=require('node:path')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const {tools}=require('./export-tools.cjs')
const {reviewedBuild}=require('./export-build.cjs')
const {openBrowser}=require('./export-browser.cjs')

async function openScene(page,lighting){
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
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
 if(![width,height].every(n=>Number.isInteger(n)&&n>=2&&n<=16384)||width*height>16*1024*1024||!Number.isFinite(seconds)||seconds<=0||seconds>300)
  throw Error('Invalid scene dimensions or loop duration')
 if(lighting&&!info.lighting)throw Error('A tour or minute requires a scene with custom daylight layers')
 await page.setViewportSize({width,height})
 const buffer=anime?undefined:await page.evaluate(()=>{
  const canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2')
  return {width:g.drawingBufferWidth,height:g.drawingBufferHeight,
   requestedPercent:Number(canvas.dataset.swDefaultScale??100),actualPercent:Number(canvas.dataset.swRenderScale??100)}
 })
 if(buffer&&buffer.width*buffer.height>32*1024*1024)throw Error('Supersampled frame exceeds the export pixel budget')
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

async function encode(scene,file,rate,minute,tour,c){
 const {width,height,seconds,capture}=scene
 const [a,b=1]=rate.split('/').map(Number),fps=a/b
 if(!Number.isFinite(fps)||fps<1||fps>240)throw Error("Invalid frame rate")
 const frames=Math.round(seconds*fps)
 if(frames>14400)throw Error("Maximum 14400 frames")
 if(frames<2||Math.abs(seconds*fps-frames)>.05)throw Error('Choose a frame rate giving a whole number of frames in the loop')
 const w=width+width%2,h=height+height%2
 // Resolve supersampled Classic frames before extending an odd logical edge.
 const filters=['scale='+width+':'+height+':flags=lanczos:out_color_matrix=bt709:out_range=tv','format=yuv444p']
 if(w!==width||h!==height)filters.push('pad='+w+':'+h+':0:0','fillborders=right='+width%2+':bottom='+height%2+':mode=smear')
 filters.push('setsar=1','format=yuv420p')
 const encoder=spawn(c.ffmpeg,['-nostdin','-n','-xerror','-v','error','-f','image2pipe','-framerate',rate,
  '-c:v','png','-i','pipe:0','-an','-vf',filters.join(','),'-c:v','libx264','-crf','16','-preset','medium','-threads','4','-fs','1073741824',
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
 const {streams}=JSON.parse(execFileSync(c.ffprobe,probe,{windowsHide:true,timeout:30000}))
 if(streams.length!==1||streams[0].codec_type!=='video'||streams[0].width!==w||streams[0].height!==h||Number(streams[0].nb_frames)!==frames)
  throw Error('Unexpected output dimensions, streams or frame count')
 return {width,height,buffer:scene.buffer,encodedWidth:w,encodedHeight:h,frames,rate,tour:!!tour,minute}
}

async function main(){
 const request=JSON.parse(fs.readFileSync(0,'utf8'))
 const c=tools(),dir=process.cwd(),env=process.env
 if(path.basename(path.dirname(dir))!=='StillwindExport'||!/^\w{32}$/.test(path.basename(dir)))
  throw Error('Run render.cjs from the trusted skill')
 const {file,manifest,out,fps,minute,tour}=request
 const html=await reviewedBuild({file,manifest,out,dir,env,workspace:c.workspace,toolDir:c.toolDir})
 // Even dependency initialization waits for a byte-for-byte match.
 const {chromium}=require(c.chromiumPath)
 let violation
 const session=await openBrowser({chromium,executablePath:c.browser,dir,html,env,onViolation:e=>{violation=e}})
 let output
 try{
  const scene=await openScene(session.page,tour||minute!==undefined)
  output=await encode(scene,path.join(dir,'loop.mp4'),fps,minute,tour,c)
 }finally{await session.close()}
 if(violation)throw violation
 console.log(JSON.stringify({...output,browser:session.evidence}))
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
