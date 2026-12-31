'use strict'
// node tests/combined-lighting-audio.cjs with Playwright and FFmpeg. No audio device is used.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const scripts=path.resolve(__dirname,'../.agents/skills/stillwind/scripts')
const {tools,environment}=require(path.join(scripts,'export-tools.cjs'))
const {openBrowser}=require(path.join(scripts,'export-browser.cjs'))
const {reviewedBuild}=require(path.join(scripts,'export-build.cjs'))
const audio=require(path.join(scripts,'audio.cjs'))

function build(dir,config,env){
 const run=(command,args)=>execFileSync(command,args,{cwd:config.toolDir,env,windowsHide:true,timeout:30000})
 const file=name=>path.join(dir,name)
 const classic=file('classic.json'),anime=file('anime.json')
 const scene={title:'Combined test',id:'combined'}
 const source=['-nostdin','-v','error','-f','lavfi','-i','color=white:s=96x54:r=8:d=1']
 run(config.ffmpeg,[...source,'-frames:v','1',file('plate.png')])
 run(config.ffmpeg,[...source,'-an','-c:v','libx264','-pix_fmt','yuv420p',file('film.mp4')])
 fs.writeFileSync(file('classic.glsl'),`
vec3 paint(vec2 p){
 vec2 uv=p/size;
 vec3 base=texture(plate,uv).rgb*gain*mix(.5,.2*swDaylight,swStrength);
 return base+texture(mask,uv).rgb*.25*swLevel;
}`)
 fs.writeFileSync(classic,JSON.stringify({...scene,daylight:true,audio:'level',renderScale:150,
  textures:{plate:'plate.png',mask:'plate.png'},controls:{gain:'Gain'},shader:'classic.glsl'}))
 run(process.execPath,[path.join(scripts,'pack.cjs'),classic,file('classic.html')])
 fs.writeFileSync(file('light.glsl'),'vec3 paint(vec2 uv,vec3 src){return src*(.2+.5*daylight);}')
 fs.writeFileSync(anime,JSON.stringify({...scene,video:'film.mp4',passthrough:true,
  layers:{shader:'light.glsl'},audio:'bands',audioMask:'plate.png'}))
 run(process.execPath,[path.join(scripts,'anime.cjs'),anime,file('anime')])
 return ['classic','anime'].map(name=>({file:file(name+'.html'),manifest:file(name+'.json'),out:file(name+'-view.mp4')}))
}

async function check(page,file){
 const anime=path.basename(file)==='anime.html'
 await page.waitForFunction(layered=>window.swError||window.swLayerError||
  window.ready&&(!layered||window.swLayerReady),anime)
 assert.equal(await page.evaluate(()=>window.swError||window.swLayerError||''),'')
 assert.equal(await page.locator('meta[name="stillwind-audio"]').count(),1)
 assert.equal(await page.locator('meta[name="stillwind-spectrum"]').count(),anime?1:0)
 // Read the controls used by the actual draw loop, with a deterministic event clock.
 const states=await page.evaluate(layered=>{
  const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
  const program=gl.getParameter(gl.CURRENT_PROGRAM)
  const level=gl.getUniformLocation(program,'swLevel')
  let now=1000
  performance.now=()=>now
  function light(hour){
   window.swSetTime({source:'Manual',hour,minute:hour*60,daylight:hour===12?1:0,
    phase:hour===12?'Day':'Night',strength:1,brightness:1,elevation:0})
  }
  function pulse(value=1){
   const detail=layered?{bands:Array.from({length:32},(_,i)=>[4,17,28].includes(i)?value:0)}:{level:value}
   dispatchEvent(new CustomEvent(layered?'stillwind-spectrum':'stillwind-level',{detail}))
  }
  const results=[]
  function record(){
   dispatchEvent(new Event('stillwind:drift'))
   const active=layered?Array.from(document.querySelectorAll('.sound div'),e=>Number(e.style.opacity)>0):
    [gl.getUniform(program,level)>0]
   results.push([window.swTime.hour,...active])
  }
  light(0);record()
  pulse();record()
  light(12);pulse(NaN);record()
  pulse(0);record()
  pulse();now+=301;record()
  pulse();dispatchEvent(new Event('pagehide'));record()
  pulse();Object.defineProperty(document,'hidden',{value:true,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
  pulse();delete document.hidden;record()
  pulse();record()
  return results
 },anime)
 const frame=(hour,on)=>anime?[hour,false,on,on,on]:[hour,on]
 const quiet=frame(12,false),active=frame(12,true)
 assert.deepEqual(states,[frame(0,false),frame(0,true),active,quiet,quiet,quiet,quiet,active],path.basename(file))
}

async function main(){
 assert.throws(()=>audio({daylight:true,audio:'unknown'}),/audio/)
 assert.throws(()=>audio({layers:{},audioMask:'mask.png'}),/requires an audio mode/)
 assert.equal(audio({daylight:true}).meta,'')
 const config=tools()
 const dir=fs.mkdtempSync(path.join(config.workspace,'stillwind-combined-'))
 const scratch=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'stillwind-browser-'))
 try{
  const env=environment(config,scratch)
  process.env.TMP=process.env.TEMP=process.env.TMPDIR=scratch
  for(const fixture of build(dir,config,env)){
   const html=await reviewedBuild({...config,...fixture,dir:scratch,env})
   const {chromium}=require(config.chromiumPath)
   const browser=await openBrowser({chromium,executablePath:config.browser,dir:scratch,html,env})
   try{
    assert.ok(browser.evidence.sandbox)
    await check(browser.page,fixture.file)
   }finally{await browser.close()}
  }
  console.log('Combined Classic and Anime lighting, audio, clock changes, expiry and resets passed')
 }finally{
  for(const folder of [scratch,dir])fs.rmSync(folder,{recursive:true,force:true,maxRetries:5})
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
